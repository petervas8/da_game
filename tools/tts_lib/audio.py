"""Audio post-processing (ffmpeg) and automatic QC (numpy) for voice clips.

Order (VOICE_BIBLE.md section 7): trim silence -> per-speaker post -> loudness normalise -> fades -> encode.
Effects are deliberately light: the words must stay clear.
"""
from __future__ import annotations

import io
import json
import re
import shutil
import subprocess
import tempfile
import wave
from dataclasses import dataclass, field
import pathlib

import numpy as np

SR = 24000
TARGET_LUFS = -16.0
TRUE_PEAK = -1.5
FADE_IN_S = 0.02
FADE_OUT_S = 0.035
OUT_SR = 48000

# ---- WAV helpers ------------------------------------------------------


def wav_to_array(data: bytes) -> tuple[np.ndarray, int]:
    """Decode a 16-bit PCM WAV (or raw L16 at 24 kHz when the header is missing) to float32 mono."""
    if data[:4] == b"RIFF":
        with wave.open(io.BytesIO(data)) as w:
            sr, ch, sw = w.getframerate(), w.getnchannels(), w.getsampwidth()
            frames = w.readframes(w.getnframes())
        if sw != 2:
            raise ValueError(f"unexpected sample width {sw}")
        x = np.frombuffer(frames, dtype="<i2").astype(np.float32) / 32768.0
        if ch > 1:
            x = x.reshape(-1, ch).mean(axis=1)
        return x, sr
    x = np.frombuffer(data[: len(data) // 2 * 2], dtype="<i2").astype(np.float32) / 32768.0
    return x, SR


def array_to_wav(x: np.ndarray, sr: int) -> bytes:
    pcm = (np.clip(x, -1.0, 1.0) * 32767.0).astype("<i2").tobytes()
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm)
    return buf.getvalue()


def decode_file(path: pathlib.Path, sr: int = SR) -> np.ndarray:
    """Decode any audio file with ffmpeg to float32 mono at `sr`."""
    out = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
        check=True, capture_output=True).stdout
    return np.frombuffer(out, dtype="<i2").astype(np.float32) / 32768.0


# ---- trimming ---------------------------------------------------------


def _frame_db(x: np.ndarray, sr: int, win_s: float = 0.01) -> np.ndarray:
    n = max(1, int(sr * win_s))
    k = len(x) // n
    if k == 0:
        return np.array([-120.0])
    f = x[: k * n].reshape(k, n)
    rms = np.sqrt(np.mean(f * f, axis=1) + 1e-12)
    return 20 * np.log10(rms)


def trim_silence(x: np.ndarray, sr: int, pad_s: float = 0.04) -> np.ndarray:
    """Cut leading/trailing silence, relative to the clip's own loudest part, keeping a short pad
    so breath-ins and final consonants survive."""
    db = _frame_db(x, sr)
    thr = max(db.max() - 42.0, -55.0)
    idx = np.nonzero(db > thr)[0]
    if len(idx) == 0:
        return x
    n = int(sr * 0.01)
    start = max(0, idx[0] * n - int(sr * pad_s))
    end = min(len(x), (idx[-1] + 1) * n + int(sr * pad_s))
    return x[start:end]


# ---- per-speaker post -------------------------------------------------

EFFECTS = ("none", "robot", "radio", "small", "monster", "whisper")


def effect_chain(effect: str) -> str:
    """ffmpeg filter fragments, input and output mono at the working rate. All tuned to stay subtle."""
    if effect in ("none", "", None):
        return ""
    if effect == "robot":
        # Light ring modulation (30% depth) gives a synthetic buzz; a short comb echo adds metal.
        return ("aeval='val(0)*(0.7+0.3*sin(2*PI*55*t))':c=same,"
                "aecho=0.9:0.5:7:0.35,highpass=f=110")
    if effect == "radio":
        # Police-radio band-pass with a touch of soft saturation.
        return ("highpass=f=300,lowpass=f=3400,equalizer=f=1800:t=o:w=1.2:g=3,"
                "asoftclip=type=tanh:threshold=0.7,volume=0.9")
    if effect == "small":
        # Thinner body, a little extra presence: reads 'tiny' without a cartoon chipmunk.
        return "highpass=f=170,equalizer=f=300:t=o:w=1.2:g=-4,equalizer=f=4000:t=o:w=1:g=2"
    if effect == "monster":
        # Low shelf + a quiet octave-down layer under the dry voice.
        return ("asplit=2[dry][low];[low]rubberband=pitch=0.5:formant=shifted,volume=0.22[lo];"
                "[dry][lo]amix=inputs=2:normalize=0,bass=g=3:f=140")
    if effect == "whisper":
        return "highpass=f=260,treble=g=3:f=5000,equalizer=f=900:t=o:w=1:g=-3"
    raise ValueError(f"unknown effect {effect!r}; choose from {EFFECTS}")


def post_chain(post: dict | None) -> str:
    post = post or {}
    parts = []
    st = float(post.get("pitchSemitones", 0) or 0)
    tempo = float(post.get("tempo", 1.0) or 1.0)
    effect = post.get("effect", "none") or "none"
    if abs(st) > 1e-6 or abs(tempo - 1.0) > 1e-6:
        formant = post.get("formant") or ("shifted" if effect in ("small", "monster") else "preserved")
        parts.append(f"rubberband=pitch={2 ** (st / 12):.6f}:tempo={tempo:.4f}:formant={formant}:pitchq=quality")
    fx = effect_chain(effect)
    if fx:
        parts.append(fx)
    return ",".join(parts)


def _run(cmd: list[str]) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, check=True, capture_output=True, text=True)


def loudness_stats(path: pathlib.Path, chain: str = "") -> dict:
    """First loudnorm pass: measured integrated loudness, true peak, LRA, threshold."""
    af = (chain + "," if chain else "") + f"loudnorm=I={TARGET_LUFS}:TP={TRUE_PEAK}:LRA=11:print_format=json"
    p = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", af, "-f", "null", "-"],
                       capture_output=True, text=True)
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", p.stderr, re.S)
    if not m:
        raise RuntimeError("loudnorm measurement failed: " + p.stderr[-400:])
    return json.loads(m.group(0))


def process(raw_wav: bytes, out_ogg: pathlib.Path, post: dict | None, codec: str = "libopus") -> dict:
    """Raw API audio -> shipped .ogg. Returns processing facts for the QC report."""
    x, sr = wav_to_array(raw_wav)
    trimmed = trim_silence(x, sr)
    chain = post_chain(post)
    out_ogg.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as td:
        tin = pathlib.Path(td) / "in.wav"
        tin.write_bytes(array_to_wav(trimmed, sr))
        # Pad short clips so the 400 ms loudness gate has something to measure; the pad is silence
        # and is cut again by the final trim below.
        pre = (chain + "," if chain else "") + "apad=pad_dur=0.6"
        st = loudness_stats(tin, pre)
        # Gain to the target from the measured loudness, then a true-peak limiter at 4x oversampling.
        # (loudnorm's linear mode silently falls back or under-shoots on short, peaky speech.)
        gain = TARGET_LUFS - float(st["input_i"])
        lim = 10 ** ((TRUE_PEAK - 0.6) / 20)  # margin for Opus overshoot
        mid = pathlib.Path(td) / "mid.wav"
        _run(["ffmpeg", "-v", "error", "-y", "-i", str(tin), "-af",
              f"{pre},volume={gain:.2f}dB,aresample={OUT_SR * 4},"
              f"alimiter=limit={lim:.4f}:attack=2:release=40:level=disabled,aresample={OUT_SR}",
              "-ar", str(OUT_SR), "-ac", "1", "-c:a", "pcm_s16le", str(mid)])
        y = decode_file(mid, OUT_SR)
        y = trim_silence(y, OUT_SR, pad_s=0.03)
        # Belt and braces true-peak guard: loudnorm falls back to dynamic mode on some short clips.
        peak = float(np.max(np.abs(y))) if len(y) else 0.0
        ceiling = 10 ** ((TRUE_PEAK - 0.3) / 20)
        if peak > ceiling:
            y = y * (ceiling / peak)
        nf_in, nf_out = int(OUT_SR * FADE_IN_S), int(OUT_SR * FADE_OUT_S)
        if len(y) > nf_in + nf_out:
            y[:nf_in] *= np.linspace(0, 1, nf_in, dtype=np.float32)
            y[-nf_out:] *= np.linspace(1, 0, nf_out, dtype=np.float32)
        fin = pathlib.Path(td) / "fin.wav"
        fin.write_bytes(array_to_wav(y, OUT_SR))
        enc = (["-c:a", "libopus", "-b:a", "40k", "-vbr", "on", "-application", "audio"]
               if codec == "libopus" else ["-c:a", "libvorbis", "-q:a", "4"])
        _run(["ffmpeg", "-v", "error", "-y", "-i", str(fin), "-ac", "1", *enc, str(out_ogg)])
    return {"trimmed_s": round(len(trimmed) / sr, 3), "input_lufs": float(st["input_i"]),
            "chain": chain, "codec": codec}


def best_codec() -> str:
    p = subprocess.run(["ffmpeg", "-hide_banner", "-encoders"], capture_output=True, text=True)
    return "libopus" if " libopus " in p.stdout else "libvorbis"


def have_ffmpeg() -> bool:
    return shutil.which("ffmpeg") is not None


# ---- QC ----------------------------------------------------------------


def median_pitch(x: np.ndarray, sr: int, fmin: float = 60.0, fmax: float = 500.0) -> tuple[float | None, float]:
    """Median F0 over voiced frames with the YIN difference function (fewer octave errors than plain
    autocorrelation). Returns (Hz or None, voiced ratio)."""
    tau_min, tau_max = int(sr / fmax), int(sr / fmin)
    n = 2 * tau_max  # integration window
    hop = int(sr * 0.01)
    if len(x) < n + tau_max:
        return None, 0.0
    db = _frame_db(x, sr)
    gate = db.max() - 30.0
    f0s, frames = [], 0
    for start in range(0, len(x) - n - tau_max, hop):
        frames += 1
        seg = x[start:start + n + tau_max].astype(np.float64)
        w = seg[:n]
        if 20 * np.log10(np.sqrt(np.mean(w * w)) + 1e-12) < gate:
            continue
        # d(tau) = sum_j (x_j - x_{j+tau})^2 over the window, via cumulative energy + FFT cross-correlation.
        energy = np.concatenate([[0.0], np.cumsum(seg * seg)])
        e0 = energy[n]
        etau = energy[np.arange(tau_max + 1) + n] - energy[np.arange(tau_max + 1)]
        size = 1 << int(np.ceil(np.log2(len(seg) + n)))
        xc = np.fft.irfft(np.fft.rfft(seg, size) * np.conj(np.fft.rfft(w, size)), size)[: tau_max + 1]
        d = e0 + etau - 2 * xc
        d[0] = 0.0
        cum = np.cumsum(d[1:])
        cmnd = np.ones_like(d)
        cmnd[1:] = d[1:] * np.arange(1, tau_max + 1) / np.maximum(cum, 1e-12)
        cand = np.nonzero(cmnd[tau_min:] < 0.15)[0]
        if len(cand) == 0:
            continue
        t = tau_min + cand[0]
        while t + 1 <= tau_max and cmnd[t + 1] < cmnd[t]:
            t += 1
        lag = float(t)
        if 1 <= t < tau_max:
            a, b, c = cmnd[t - 1], cmnd[t], cmnd[t + 1]
            den = a - 2 * b + c
            if den != 0:
                lag += 0.5 * (a - c) / den
        f0s.append(sr / lag)
    if not f0s:
        return None, 0.0
    f0 = np.array(f0s)
    med = np.median(f0)
    f0 = f0[(f0 > med / 1.7) & (f0 < med * 1.7)]
    return float(np.median(f0)), len(f0s) / max(frames, 1)


def syllables(text: str) -> int:
    spoken = re.sub(r"<[^>]+>", " ", text).lower()
    words = re.findall(r"[a-z']+", spoken)
    total = 0
    for w in words:
        groups = re.findall(r"[aeiouy]+", w)
        c = len(groups)
        if w.endswith("e") and c > 1 and not w.endswith(("le", "ee")):
            c -= 1
        total += max(1, c)
    # Spelled letters ("K. O.") and digits count as one syllable each.
    total += len(re.findall(r"\b[A-Z]\.", text))
    return max(total, 1)


@dataclass
class QcLimits:
    min_s: float = 0.25
    max_s: float = 6.0
    # A clip longer than this many times the expected length (plus slack) probably read extra words.
    max_ratio: float = 2.6
    slack_s: float = 1.0
    min_ratio: float = 0.30
    silent_dbfs: float = -45.0
    rms_min_dbfs: float = -38.0
    rms_max_dbfs: float = -4.0
    clip_fraction: float = 0.002


@dataclass
class QcResult:
    ok: bool
    reasons: list[str] = field(default_factory=list)
    metrics: dict = field(default_factory=dict)


def qc_raw(raw_wav: bytes, text: str, expected_s: float, limits: QcLimits | None = None) -> QcResult:
    """Checks on the untouched API audio (after silence trim): duration, silence, clipping, level, pitch."""
    lim = limits or QcLimits()
    x, sr = wav_to_array(raw_wav)
    reasons = []
    full_peak = float(np.max(np.abs(x))) if len(x) else 0.0
    clipped = float(np.mean(np.abs(x) >= 0.999)) if len(x) else 0.0
    t = trim_silence(x, sr)
    dur = len(t) / sr
    rms_db = 20 * np.log10(np.sqrt(np.mean(t * t)) + 1e-12) if len(t) else -120.0
    f0, voiced = median_pitch(t, sr)
    syl = syllables(text)
    rate = syl / dur if dur > 0 else 0.0
    if dur < lim.min_s:
        reasons.append(f"too short ({dur:.2f}s)")
    if dur > lim.max_s:
        reasons.append(f"too long ({dur:.2f}s)")
    if dur > expected_s * lim.max_ratio + lim.slack_s:
        reasons.append(f"much longer than expected ({dur:.2f}s vs ~{expected_s:.2f}s): extra words read?")
    if dur < expected_s * lim.min_ratio:
        reasons.append(f"much shorter than expected ({dur:.2f}s vs ~{expected_s:.2f}s): words missing?")
    if rms_db < lim.silent_dbfs:
        reasons.append(f"near silent (RMS {rms_db:.1f} dBFS)")
    elif rms_db < lim.rms_min_dbfs:
        reasons.append(f"very quiet (RMS {rms_db:.1f} dBFS)")
    if rms_db > lim.rms_max_dbfs:
        reasons.append(f"very loud (RMS {rms_db:.1f} dBFS)")
    if clipped > lim.clip_fraction:
        reasons.append(f"clipped ({clipped * 100:.2f}% samples at full scale)")
    metrics = {"raw_s": round(len(x) / sr, 3), "trimmed_s": round(dur, 3), "expected_s": round(expected_s, 2),
               "rms_dbfs": round(float(rms_db), 1), "peak": round(full_peak, 3), "clipped_frac": round(clipped, 5),
               "f0_hz": round(f0, 1) if f0 else None, "voiced_ratio": round(voiced, 2),
               "syllables": syl, "syll_per_s": round(rate, 2)}
    return QcResult(ok=not reasons, reasons=reasons, metrics=metrics)


def ogg_duration_ms(path: pathlib.Path) -> int:
    p = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of",
                        "default=nw=1:nk=1", str(path)], capture_output=True, text=True, check=True)
    return int(round(float(p.stdout.strip()) * 1000))
