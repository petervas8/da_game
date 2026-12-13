#!/usr/bin/env python3
"""Generate Action Arcade voice clips with Gemini TTS. See tools/README_voice.md.

Spends real money. Every request goes through the spend guard in tools/tts_lib/ledger.py:
the worst-case cost is reserved before sending, the real cost settled after, and nothing is sent
if spent + reserved would pass the cap (default and maximum 4.00 USD, estimated at paid prices).

Stdlib + numpy + ffmpeg only. The API key is read from .env and never printed.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import pathlib
import random
import re
import subprocess
import sys
import tempfile
import time

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))

from tts_lib import api, audio, pricing, text as textlib  # noqa: E402
from tts_lib.env import REPO, load_key, redact  # noqa: E402
from tts_lib.ledger import HARD_CAP_USD, BudgetExceeded, Ledger  # noqa: E402

LINES_JSON = REPO / "art_src" / "voice" / "lines.json"
EXTRA_AUDITIONS = REPO / "art_src" / "voice" / "audition_extra.json"
LOCK = REPO / "tools" / ".tts_spend.json.lock"  # git-ignored
DEFAULT_MODEL = "gemini-3.8-flash-lite-tts"
TRANSCRIBE_MODEL = "gemini-3.5-flash-lite"
GENERATOR = "Google Gemini TTS (AI-generated voice)"
MAX_QC_RETRIES = 2
NONVERBAL_EVENTS = {"laugh", "grunt", "battlecry", "surprise", "cheer"}


class Paths:
    """All output locations, relocatable with --out-root for offline tests."""

    def __init__(self, root: pathlib.Path):
        self.root = root
        self.ledger = root / "art_src" / "voice" / "spend_ledger.json"
        self.raw = root / "art_src" / "voice" / "raw"
        self.samples = root / "art_src" / "voice" / "samples"
        self.qc = root / "art_src" / "voice" / "qc_report.json"
        self.public = root / "public" / "assets" / "audio" / "voice"
        self.manifest = self.public / "manifest.json"
        self.provenance = root / "art_src" / "manifest.d" / "voice.json"


# ---------------------------------------------------------------- jobs


def load_lines() -> dict:
    return json.loads(LINES_JSON.read_text())


def style_for(speaker: dict, line: dict) -> str:
    style = speaker.get("style", "").strip()
    if line.get("style"):
        style = f"{style.rstrip('.')}. {line['style'].strip()}"
    return style


def tts_text(line: dict) -> str:
    return line.get("tts_text") or line["text"]


def make_job(sid: str, speaker: dict, line: dict, voice: str, model: str, kind: str = "line",
             out_wav: pathlib.Path | None = None, out_ogg: pathlib.Path | None = None) -> dict:
    return {"speaker": sid, "line": line["id"], "event": line.get("event"), "text": line["text"],
            "tts_text": tts_text(line), "style": style_for(speaker, line), "voice": voice, "model": model,
            "post": speaker.get("post") or {}, "kind": kind, "out_wav": out_wav, "out_ogg": out_ogg}


def sample_line(speaker: dict) -> dict:
    """One short, ordinary spoken line per speaker for auditions: no tags, 3-6 words, prefer select/intro."""
    pref = ["select", "intro", "taunt", "victory", "ko", "three", "ready", "go"]
    cands = [ln for ln in speaker["lines"] if "<" not in ln["text"] and not ln.get("style")
             and 3 <= len(textlib.spoken_words(ln["text"])) <= 6]
    if not cands:
        cands = [ln for ln in speaker["lines"] if "<" not in ln["text"]] or speaker["lines"]
    cands.sort(key=lambda ln: (pref.index(ln["event"]) if ln["event"] in pref else 99, len(ln["text"])))
    return cands[0]


def extra_voices(sid: str) -> list[str]:
    if not EXTRA_AUDITIONS.exists():
        return []
    return [v["voice"] for v in json.loads(EXTRA_AUDITIONS.read_text()).get(sid, [])]


def select_jobs(data: dict, args, paths: Paths) -> list[dict]:
    speakers = data["speakers"]
    sids = args.speaker or list(speakers)
    for s in sids:
        if s not in speakers:
            raise SystemExit(f"unknown speaker {s!r}")
    jobs: list[dict] = []
    if args.samples:
        for sid in sids:
            sp = speakers[sid]
            ln = sample_line(sp)
            voices = list(sp["voiceCandidates"]) + (extra_voices(sid) if args.with_extras else [])
            for v in voices:
                base = paths.samples / sid / f"{v}__{ln['id']}"
                jobs.append(make_job(sid, sp, ln, v, args.model, "sample", base.with_suffix(".wav"),
                                     base.with_suffix(".ogg")))
    elif args.nonverbal_test:
        for sid in sids:
            sp = speakers[sid]
            voice = sp.get("voice") or sp["voiceCandidates"][0]
            for ln in sp["lines"]:
                if ln["event"] in ("laugh", "grunt", "battlecry") and ln["id"].endswith("_1"):
                    base = paths.samples / "_nonverbal" / f"{sid}__{voice}__{ln['id']}"
                    jobs.append(make_job(sid, sp, ln, voice, args.model, "nonverbal_test",
                                         base.with_suffix(".wav"), base.with_suffix(".ogg")))
    elif args.compare_models:
        for sid in sids:
            sp = speakers[sid]
            ln = sample_line(sp)
            voice = sp.get("voice") or sp["voiceCandidates"][0]
            for m in ("gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"):
                base = paths.samples / "_model_compare" / f"{sid}__{voice}__{m}__{ln['id']}"
                jobs.append(make_job(sid, sp, ln, voice, m, "model_compare", base.with_suffix(".wav"),
                                     base.with_suffix(".ogg")))
    else:
        for sid in sids:
            sp = speakers[sid]
            voice = sp.get("voice")
            if not voice:
                if not args.allow_uncast:
                    raise SystemExit(f"speaker {sid} has no cast 'voice' in lines.json. Run --samples and cast "
                                     f"first, or pass --allow-uncast to use the first candidate.")
                voice = sp["voiceCandidates"][0]
            for ln in sp["lines"]:
                if args.lines and ln["id"] not in args.lines:
                    continue
                jobs.append(make_job(sid, sp, ln, voice, args.model, "line",
                                     paths.raw / sid / f"{ln['id']}.wav",
                                     paths.public / sid / f"{ln['id']}.ogg"))
    if not args.force:
        jobs = [j for j in jobs if not j["out_ogg"].exists()]
    if args.limit:
        jobs = jobs[: args.limit]
    return jobs


def estimate(job: dict) -> float:
    secs = pricing.expected_seconds(job["tts_text"]) + 0.6  # model adds some padding
    return pricing.cost(job["model"], pricing.estimate_input_tokens(job["tts_text"], job["style"]),
                        int(secs * pricing.AUDIO_TOKENS_PER_SECOND))


# ---------------------------------------------------------------- rate limiting


class RateLimiter:
    """Starts at `rpm`, halves on 429, creeps back up after a run of successes. Never above max_rpm."""

    def __init__(self, rpm: float, max_rpm: float = 10.0, min_rpm: float = 1.0):
        self.rpm, self.max_rpm, self.min_rpm = rpm, max_rpm, min_rpm
        self.last = 0.0
        self.ok_streak = 0

    def wait(self):
        gap = 60.0 / self.rpm
        now = time.monotonic()
        if self.last and now - self.last < gap:
            time.sleep(gap - (now - self.last))
        self.last = time.monotonic()

    def success(self):
        self.ok_streak += 1
        if self.ok_streak >= 15 and self.rpm < self.max_rpm:
            self.rpm = min(self.max_rpm, self.rpm * 1.25)
            self.ok_streak = 0

    def throttled(self):
        self.ok_streak = 0
        self.rpm = max(self.min_rpm, self.rpm / 2)


def retry_delay(err: api.ApiError, attempt: int) -> float:
    """Server hint (Retry-After header or RetryInfo in the body) or exponential backoff with jitter."""
    ra = {k.lower(): v for k, v in err.headers.items()}.get("retry-after")
    if ra:
        try:
            return float(ra) + 1
        except ValueError:
            pass
    m = re.search(r'"retryDelay"\s*:\s*"([\d.]+)s"', err.body)
    if m:
        return float(m.group(1)) + 1
    return min(120.0, 5.0 * 2 ** attempt) * (0.8 + 0.4 * random.random())


# ---------------------------------------------------------------- the paid call


class Client:
    def __init__(self, ledger: Ledger, rpm: float, mock: bool):
        self.ledger = ledger
        self.limiter = RateLimiter(rpm)
        self.mock = mock
        self.key = None if mock else load_key()
        self.seed_supported: bool | None = None  # unknown until tried

    def _send(self, job: dict, seed: int | None):
        if self.mock:
            return mock_tts(job)
        extra = {"seed": seed} if seed is not None and self.seed_supported is not False else None
        try:
            resp, headers = api.tts(job["model"], job["voice"], job["tts_text"], job["style"], self.key, extra)
            if extra:
                self.seed_supported = True
            return resp, headers
        except api.ApiError as e:
            if extra and e.status == 400 and "seed" in e.body.lower():
                self.seed_supported = False
                print("    note: API rejected generation_config.seed; retries will resend the same request")
                raise _Resend() from None
            raise

    def tts(self, job: dict, seed: int | None = None) -> tuple[bytes, dict]:
        """One billed TTS call with reservation, retries on 429/5xx and settlement. Returns (wav, cost info)."""
        for attempt in range(6):
            worst = pricing.worst_case_tts(job["model"], job["tts_text"], job["style"])
            rid = self.ledger.reserve(worst, model=job["model"], kind=job["kind"], speaker=job["speaker"],
                                      line=job["line"], voice=job["voice"])
            self.limiter.wait()
            try:
                resp, _ = self._send(job, seed)
            except _Resend:
                self.ledger.release(rid, "rejected field, resending")
                continue
            except api.ApiError as e:
                if e.status == 402:
                    self.ledger.release(rid, "HTTP 402 prepaid credit depleted")
                    raise SystemExit("STOP: HTTP 402 - the project's prepaid credit is depleted. Add credit in "
                                     "AI Studio (https://aistudio.google.com/spend) and re-run. Nothing was billed.")
                if e.status in (429, 500, 502, 503, 504) or e.status == 0:
                    if e.status == 0 and e.sent:
                        # A timeout after sending may still be billed: count an estimate, not zero.
                        est = estimate(job) * 2
                        self.ledger.settle(rid, est, 0, 0, "timeout_estimated")
                    else:
                        self.ledger.release(rid, f"HTTP {e.status} (not billed)")
                    if e.status == 429:
                        self.limiter.throttled()
                    d = retry_delay(e, attempt)
                    print(f"    HTTP {e.status}, retry in {d:.0f}s (rate now {self.limiter.rpm:.1f}/min)")
                    time.sleep(d)
                    continue
                self.ledger.release(rid, f"HTTP {e.status} (client error, not billed)")
                raise
            try:
                wav, _mime = api.extract_audio(resp)
            except ValueError:
                wav = b""
            inp, out = api.usage_tokens(api.find_usage(resp))
            secs = max(0, len(wav) - 44) / (audio.SR * 2)
            src = "usage"
            if out is None:
                out, src = int(secs * pricing.AUDIO_TOKENS_PER_SECOND) + 1, "estimated_25_tok_per_s"
            if inp is None:
                inp = pricing.estimate_input_tokens(job["tts_text"], job["style"])
                src += "+input_estimated"
            usd = pricing.cost(job["model"], inp, out)
            total = self.ledger.settle(rid, usd, inp, out, src)
            self.limiter.success()
            if not wav:
                raise _NoAudio(total)
            return wav, {"usd": usd, "input_tokens": inp, "output_tokens": out, "usage_source": src,
                         "total": total}
        raise RuntimeError("gave up after repeated 429/5xx")

    def transcribe(self, wav: bytes, meta: dict) -> dict:
        """Cheap text-model check: what was said, and who it sounds like. Counted in the same ledger."""
        prompt = ("Transcribe exactly what is spoken in this short clip, including non-word sounds written like "
                  "(laughs). Then describe the voice. Reply as JSON with keys: transcript (string), "
                  "gender (female/male/unclear), age (child/young adult/adult/elderly), tone (max 6 words), "
                  "vocalisation (true if a laugh, grunt, gasp, shout or similar non-word sound is audible).")
        secs = max(0, len(wav) - 44) / (audio.SR * 2)
        worst = pricing.cost(TRANSCRIBE_MODEL, int(secs * 40) + 400, 200)
        rid = self.ledger.reserve(worst, model=TRANSCRIBE_MODEL, kind="transcribe", **meta)
        self.limiter.wait()
        try:
            resp, _ = api.transcribe(TRANSCRIBE_MODEL, wav, self.key, prompt)
        except api.ApiError as e:
            self.ledger.release(rid, f"HTTP {e.status}")
            if e.status == 402:
                raise SystemExit("STOP: HTTP 402 - prepaid credit depleted.")
            return {"error": f"HTTP {e.status}"}
        um = resp.get("usageMetadata", {})
        inp = int(um.get("promptTokenCount", int(secs * 32) + 120))
        out = int(um.get("candidatesTokenCount", 60)) + int(um.get("thoughtsTokenCount", 0))
        total = self.ledger.settle(rid, pricing.cost(TRANSCRIBE_MODEL, inp, out), inp, out,
                                   "usage" if um else "estimated")
        try:
            txt = resp["candidates"][0]["content"]["parts"][0]["text"]
            res = json.loads(txt)
        except (KeyError, IndexError, json.JSONDecodeError):
            res = {"error": "unparseable"}
        res["_total_usd"] = total
        return res


class _Resend(Exception):
    pass


class _NoAudio(Exception):
    def __init__(self, total):
        super().__init__("response had no audio")
        self.total = total


def mock_tts(job: dict):
    """Offline stand-in: ffmpeg's flite voice, shaped like an API response. Costs nothing."""
    import base64
    say = textlib.TAG_RE.sub(" ", job["tts_text"]).replace("'", "").replace(":", " ")
    with tempfile.TemporaryDirectory() as td:
        out = pathlib.Path(td) / "m.wav"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"flite=text='{say}':voice=kal",
                        "-af", "adelay=300,apad=pad_dur=0.4", "-ar", "24000", "-ac", "1", "-c:a", "pcm_s16le",
                        str(out)], check=True)
        data = out.read_bytes()
    secs = (len(data) - 44) / 48000
    resp = {"steps": [{"type": "model_output", "content": [{"type": "audio", "mime_type": "audio/wav",
                                                            "data": base64.b64encode(data).decode()}]}],
            "usage": {"total_input_tokens": pricing.estimate_input_tokens(job["tts_text"], job["style"]),
                      "total_output_tokens": int(secs * 25)}}
    return resp, {}


# ---------------------------------------------------------------- one job


def run_job(client: Client, job: dict, qc_entries: dict, codec: str, do_transcribe: bool) -> bool:
    expected = pricing.expected_seconds(job["tts_text"])
    attempts = []
    best = None
    for n in range(1 + MAX_QC_RETRIES):
        seed = None if n == 0 else random.randint(1, 2**31 - 1)
        try:
            wav, cost = client.tts(job, seed)
        except _NoAudio as e:
            attempts.append({"attempt": n + 1, "ok": False, "reasons": ["no audio in response"]})
            print(f"    attempt {n + 1}: no audio  [total {e.total:.4f} USD]")
            continue
        qc = audio.qc_raw(wav, job["tts_text"], expected)
        attempts.append({"attempt": n + 1, "ok": qc.ok, "reasons": qc.reasons, "seed": seed,
                         "usd": round(cost["usd"], 6), **qc.metrics})
        flag = "ok" if qc.ok else "QC FAIL: " + "; ".join(qc.reasons)
        print(f"    attempt {n + 1}: {qc.metrics['trimmed_s']:.2f}s f0={qc.metrics['f0_hz']} {flag}  "
              f"[+{cost['usd']:.5f}, total {cost['total']:.4f} USD]")
        if best is None or (qc.ok and not best[1].ok) or (
                not best[1].ok and len(qc.reasons) < len(best[1].reasons)):
            best = (wav, qc)
        if qc.ok:
            break
    key = f"{job['speaker']}/{job['line']}" + ("" if job["kind"] == "line" else f"@{job['voice']}:{job['model']}")
    entry = {"speaker": job["speaker"], "line": job["line"], "kind": job["kind"], "voice": job["voice"],
             "model": job["model"], "text": job["text"], "tts_text": job["tts_text"], "attempts": attempts,
             "flagged": best is None or not best[1].ok}
    if best is None:
        qc_entries[key] = entry
        return False
    wav, qc = best
    job["out_wav"].parent.mkdir(parents=True, exist_ok=True)
    job["out_wav"].write_bytes(wav)
    info = audio.process(wav, job["out_ogg"], job["post"], codec)
    entry.update(qc.metrics)
    entry["ms"] = audio.ogg_duration_ms(job["out_ogg"])
    entry["post_chain"] = info["chain"]
    st = float(job["post"].get("pitchSemitones", 0) or 0)
    entry["f0_after_post_hz"] = round(qc.metrics["f0_hz"] * 2 ** (st / 12), 1) if qc.metrics["f0_hz"] else None
    entry["reasons"] = qc.reasons
    if do_transcribe and not client.mock:
        tr = client.transcribe(wav, {"speaker": job["speaker"], "line": job["line"], "voice": job["voice"]})
        entry["transcription"] = tr
        if "transcript" in tr:
            entry["wer"] = round(textlib.word_error_rate(job["tts_text"], tr["transcript"]), 2)
        print(f"    heard: {tr.get('transcript')!r} | {tr.get('gender')}, {tr.get('age')}, {tr.get('tone')} "
              f"| vocal={tr.get('vocalisation')} wer={entry.get('wer')}")
    qc_entries[key] = entry
    return not entry["flagged"]


# ---------------------------------------------------------------- manifests


def write_manifests(paths: Paths, data: dict) -> tuple[int, int]:
    """Rebuild both manifests from the clips that exist on disk (so a partial run is always consistent)."""
    manifest: dict = {}
    prov = []
    qc = json.loads(paths.qc.read_text()) if paths.qc.exists() else {"clips": {}}
    today = dt.date.today().isoformat()
    n = 0
    for sid, sp in data["speakers"].items():
        for ln in sp["lines"]:
            ogg = paths.public / sid / f"{ln['id']}.ogg"
            if not ogg.exists():
                continue
            n += 1
            e = qc["clips"].get(f"{sid}/{ln['id']}", {})
            ms = e.get("ms") or audio.ogg_duration_ms(ogg)
            manifest.setdefault(sid, {})[ln["id"]] = {"file": f"{ln['id']}.ogg", "ms": ms}
            prov.append({
                "path": str(ogg.relative_to(paths.root)), "kind": "voice", "speaker": sid, "line": ln["id"],
                "text": ln["text"], "tts_text": tts_text(ln) if ln.get("tts_text") else None,
                "model": e.get("model"), "voice": e.get("voice") or sp.get("voice"), "style": style_for(sp, ln),
                "post": sp.get("post"), "generator": GENERATOR,
                "source_raw": str((paths.raw / sid / f"{ln['id']}.wav").relative_to(paths.root)),
                "tool": "tools/tts_generate.py", "license": "Project-owned, AI-generated voice (see VOICE_BIBLE.md 9)",
                "created": e.get("created", today),
            })
    paths.manifest.parent.mkdir(parents=True, exist_ok=True)
    paths.manifest.write_text(json.dumps(manifest, indent=1, sort_keys=True) + "\n")
    paths.provenance.parent.mkdir(parents=True, exist_ok=True)
    paths.provenance.write_text(json.dumps(prov, indent=2) + "\n")
    flagged = sum(1 for e in qc["clips"].values() if e.get("kind") == "line" and e.get("flagged"))
    return n, flagged


def save_qc(paths: Paths, entries: dict):
    old = json.loads(paths.qc.read_text()) if paths.qc.exists() else {"clips": {}}
    for k, v in entries.items():
        v.setdefault("created", dt.date.today().isoformat())
        old["clips"][k] = v
    old["limits"] = audio.QcLimits().__dict__
    old["note"] = ("Automatic checks only (duration, silence, clipping, level, pitch, optional machine "
                   "transcription). No human has listened to these clips.")
    old["flagged"] = sorted(k for k, v in old["clips"].items() if v.get("flagged"))
    paths.qc.parent.mkdir(parents=True, exist_ok=True)
    paths.qc.write_text(json.dumps(old, indent=1) + "\n")


# ---------------------------------------------------------------- self-test


def self_test() -> int:
    import contextlib
    import io
    failures = []

    def check(name, cond):
        print(("PASS " if cond else "FAIL ") + name)
        if not cond:
            failures.append(name)

    with tempfile.TemporaryDirectory() as td:
        td = pathlib.Path(td)
        # Cap cannot be raised above the hard cap.
        try:
            Ledger(td / "l.json", td / "l.lock", cap_usd=4.01)
            check("cap above 4.00 refused", False)
        except ValueError:
            check("cap above 4.00 refused", True)
        L = Ledger(td / "l.json", td / "l.lock", cap_usd=1.0)
        r1 = L.reserve(0.6, model="m")
        check("reservation counted", L.totals() == (0.0, 0.6))
        try:
            L.reserve(0.5, model="m")
            check("reserve past cap refused (reserved counts)", False)
        except BudgetExceeded:
            check("reserve past cap refused (reserved counts)", True)
        total = L.settle(r1, 0.01, 10, 20, "usage")
        check("settle replaces reservation with real cost", abs(total - 0.01) < 1e-9 and L.totals()[1] == 0)
        r2 = L.reserve(0.98, model="m")
        check("reserve up to exactly the cap allowed", bool(r2))
        L.release(r2, "test")
        check("release costs nothing", abs(L.totals()[0] - 0.01) < 1e-9)
        r3 = L.reserve(0.3, model="m")
        # Simulate a crash: a new Ledger sees the orphan and counts it at worst case.
        L2 = Ledger(td / "l.json", td / "l.lock", cap_usd=1.0)
        n = L2.recover_orphans()
        check("orphaned reservation counted as spent", n == 1 and abs(L2.totals()[0] - 0.31) < 1e-9)
        try:
            L2.settle(r3, 0.0, 0, 0, "x")
            check("settling a recovered reservation fails", False)
        except KeyError:
            check("settling a recovered reservation fails", True)
        data = json.loads((td / "l.json").read_text())
        check("ledger file is valid JSON with totals", abs(data["spent_usd"] - 0.31) < 1e-9 and "by_model" in data)
        check("ledger holds no key-like strings", "AIza" not in (td / "l.json").read_text())
        # Pricing sanity.
        check("flash-lite price: 1M out = 6 USD (2026)",
              abs(pricing.cost("gemini-3.8-flash-lite-tts", 0, 10**6, dt.date(2026, 12, 12)) - 6.0) < 1e-9)
        check("prices double in 2027",
              abs(pricing.cost("gemini-3.8-flash-tts", 0, 10**6, dt.date(2027, 1, 2)) - 18.0) < 1e-9)
        check("worst case covers the model output limit",
              pricing.worst_case_tts("gemini-3.8-flash-tts", "Hi", "") >= 16384 * 9 / 1e6)
        # Rate limiter adapts.
        rl = RateLimiter(6)
        rl.throttled()
        check("429 halves the rate", rl.rpm == 3)
        for _ in range(15):
            rl.success()
        check("success streak speeds back up", rl.rpm > 3)
        e = api.ApiError(429, '{"error":{"details":[{"retryDelay":"17s"}]}}', {})
        check("retryDelay hint respected", retry_delay(e, 0) == 18)
        # Text helpers.
        check("subtitle strips tags", textlib.subtitle("Heh. <chuckle> Figures.") == "Heh. Figures.")
        check("non-verbal caption", textlib.subtitle("<laugh>") == "(laughs)")
        check("WER exact", textlib.word_error_rate("<shout> WU-HOOOO!", "Wu-hoo!") == 0.0)
        # QC on a synthetic tone and on silence.
        sr = audio.SR
        t = __import__("numpy").arange(int(sr * 1.2)) / sr
        np = __import__("numpy")
        tone = (0.3 * np.sin(2 * np.pi * 150 * t)).astype(np.float32)
        q = audio.qc_raw(audio.array_to_wav(tone, sr), "Fine. I'm up.", 1.2)
        check("pitch of 150 Hz tone", q.metrics["f0_hz"] and abs(q.metrics["f0_hz"] - 150) < 3)
        q = audio.qc_raw(audio.array_to_wav(np.zeros(sr, np.float32) + 1e-4, sr), "Fine.", 0.8)
        check("silence flagged", not q.ok)
        clip = np.clip(tone * 10, -1, 1)
        q = audio.qc_raw(audio.array_to_wav(clip, sr), "Fine. I'm up.", 1.2)
        check("clipping flagged", any("clipped" in r for r in q.reasons))
        long = np.tile(tone, 5)
        q = audio.qc_raw(audio.array_to_wav(long, sr), "Fine.", 0.8)
        check("too-long clip flagged", not q.ok)
    print(f"\n{len(failures)} failure(s)")
    return 1 if failures else 0


# ---------------------------------------------------------------- main


def audition_table(paths: Paths, data: dict) -> str:
    """Markdown table of every audition clip in qc_report.json: pitch, speaking rate, machine transcription.
    Flags heroes whose cast voice + pitch would collide with another hero."""
    qc = json.loads(paths.qc.read_text()) if paths.qc.exists() else {"clips": {}}
    meta = {}
    meta_file = paths.root / "art_src" / "voice" / "voice_meta.json"
    if meta_file.exists():
        meta = {v["name"]: v for v in json.loads(meta_file.read_text())}
    rows = ["| speaker | voice | API gender/pitch | f0 raw Hz | f0 after post | syll/s | QC | heard (gender, age, tone) | WER |",
            "|---|---|---|---|---|---|---|---|---|"]
    for k, e in sorted(qc["clips"].items()):
        if e.get("kind") != "sample":
            continue
        m = meta.get(e["voice"], {})
        tr = e.get("transcription") or {}
        heard = f"{tr.get('transcript', '')!s} ({tr.get('gender', '?')}, {tr.get('age', '?')}, {tr.get('tone', '')})" \
            if tr else "-"
        rows.append(f"| {e['speaker']} | {e['voice']} | {m.get('gender', '?')}/{m.get('pitch', '?')} | "
                    f"{e.get('f0_hz')} | {e.get('f0_after_post_hz')} | {e.get('syll_per_s')} | "
                    f"{'ok' if not e.get('flagged') else 'FLAG'} | {heard} | {e.get('wer', '-')} |")
    # Collision check on the current cast.
    cast_rows = []
    for sid, sp in data["speakers"].items():
        v = sp.get("voice")
        if not v:
            continue
        e = qc["clips"].get(f"{sid}/{sample_line(sp)['id']}@{v}:{DEFAULT_MODEL}") or {}
        cast_rows.append((sid, v, e.get("f0_after_post_hz"), (sp.get("post") or {}).get("effect", "none")))
    warn = []
    for i, a in enumerate(cast_rows):
        for b in cast_rows[i + 1:]:
            if a[1] == b[1] and a[3] == b[3] and a[2] and b[2] and abs(a[2] - b[2]) / max(a[2], b[2]) < 0.08:
                warn.append(f"- {a[0]} and {b[0]} share {a[1]}, same effect, pitch within 8% ({a[2]} vs {b[2]} Hz)")
    out = "\n".join(rows) + "\n\n" + ("Collisions:\n" + "\n".join(warn) if warn else "No cast collisions found.") + "\n"
    return out


def cast(pairs: list[str]) -> None:
    """Set speakers' 'voice' in lines.json. Touches only that field; text and ids stay as they are."""
    original = LINES_JSON.read_text()
    data = json.loads(original)
    for pair in pairs:
        sid, _, voice = pair.partition("=")
        if sid not in data["speakers"] or not voice:
            raise SystemExit(f"bad --cast entry {pair!r} (use speaker=Voice)")
        sp = data["speakers"][sid]
        # Keep 'voice' right after 'voiceCandidates' so the file stays easy to read.
        rebuilt = {}
        for k, v in sp.items():
            if k == "voice":
                continue
            rebuilt[k] = v
            if k == "voiceCandidates":
                rebuilt["voice"] = voice
        data["speakers"][sid] = rebuilt
        print(f"cast {sid} -> {voice}")
    tmp = LINES_JSON.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(data, indent=2, ensure_ascii=True) + "\n")
    os.replace(tmp, LINES_JSON)


def parse_args(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--speaker", nargs="*", help="only these speaker ids")
    p.add_argument("--lines", nargs="*", help="only these line ids (with --speaker)")
    p.add_argument("--limit", type=int, help="at most N requests' worth of clips")
    p.add_argument("--force", action="store_true", help="regenerate even if the final file exists")
    p.add_argument("--dry-run", action="store_true", help="print the plan and estimated cost; send nothing")
    p.add_argument("--samples", action="store_true", help="audition: one line per voice candidate per speaker")
    p.add_argument("--with-extras", action="store_true", help="with --samples: also art_src/voice/audition_extra.json")
    p.add_argument("--compare-models", action="store_true", help="same line+voice on lite and standard model")
    p.add_argument("--nonverbal-test", action="store_true", help="laugh_1/grunt_1/battlecry_1 with the cast voice")
    p.add_argument("--transcribe", action="store_true", help=f"check each new clip with {TRANSCRIBE_MODEL}")
    p.add_argument("--allow-uncast", action="store_true", help="full run may use the first candidate voice")
    p.add_argument("--model", default=DEFAULT_MODEL, choices=["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"])
    p.add_argument("--cap", type=float, default=HARD_CAP_USD, help="spend cap in USD (max 4.00)")
    p.add_argument("--rpm", type=float, default=6.0, help="starting requests per minute")
    p.add_argument("--cast", nargs="+", metavar="SPEAKER=VOICE",
                   help="write the chosen voice into lines.json (field 'voice'); no API call")
    p.add_argument("--audition-table", action="store_true",
                   help="print a markdown table of audition clips from qc_report.json; no API call")
    p.add_argument("--reprocess", action="store_true",
                   help="rebuild .ogg files from the kept raw WAVs (after changing post); no API call")
    p.add_argument("--report", action="store_true", help="only rebuild manifests and print ledger totals")
    p.add_argument("--self-test", action="store_true", help="offline tests of the guard, pricing and QC")
    p.add_argument("--mock", action="store_true", help="offline: flite instead of the API (needs --out-root)")
    p.add_argument("--out-root", type=pathlib.Path, help="write all outputs under this folder (testing)")
    return p.parse_args(argv)


def main(argv=None) -> int:
    args = parse_args(argv)
    if args.self_test:
        return self_test()
    if args.cap > HARD_CAP_USD:
        raise SystemExit(f"--cap cannot be above {HARD_CAP_USD:.2f} USD")
    if args.mock and not args.out_root:
        raise SystemExit("--mock needs --out-root so test files never mix with real ones")
    paths = Paths(args.out_root.resolve() if args.out_root else REPO)
    lock = LOCK if not args.out_root else paths.root / ".tts_spend.lock"
    ledger = Ledger(paths.ledger, lock, cap_usd=args.cap)
    data = load_lines()

    if args.cast:
        cast(args.cast)
        return 0
    if args.audition_table:
        print(audition_table(paths, data))
        return 0
    if args.report:
        n, flagged = write_manifests(paths, data)
        spent, reserved = ledger.totals()
        print(f"clips on disk: {n}, flagged: {flagged}; ledger spent {spent:.4f} USD, reserved {reserved:.4f}")
        return 0

    if args.reprocess:
        args.force, args.allow_uncast = True, True
        codec = audio.best_codec()
        entries = {}
        qc = json.loads(paths.qc.read_text()) if paths.qc.exists() else {"clips": {}}
        n = 0
        for job in select_jobs(data, args, paths):
            if not job["out_wav"].exists():
                continue
            info = audio.process(job["out_wav"].read_bytes(), job["out_ogg"], job["post"], codec)
            key = f"{job['speaker']}/{job['line']}" + ("" if job["kind"] == "line" else f"@{job['voice']}:{job['model']}")
            e = qc["clips"].get(key)
            if e:
                e["ms"] = audio.ogg_duration_ms(job["out_ogg"])
                e["post_chain"] = info["chain"]
                st = float(job["post"].get("pitchSemitones", 0) or 0)
                if e.get("f0_hz"):
                    e["f0_after_post_hz"] = round(e["f0_hz"] * 2 ** (st / 12), 1)
                entries[key] = e
            n += 1
        save_qc(paths, entries)
        write_manifests(paths, data)
        print(f"reprocessed {n} clip(s) from raw WAVs; no API calls")
        return 0
    orphans = ledger.recover_orphans()
    if orphans:
        print(f"note: {orphans} reservation(s) from an interrupted run were counted as spent at worst case")
    jobs = select_jobs(data, args, paths)
    spent, _ = ledger.totals()
    est = sum(estimate(j) for j in jobs)
    est_tr = len(jobs) * pricing.cost(TRANSCRIBE_MODEL, 300, 80) if args.transcribe else 0.0
    print(f"{len(jobs)} request(s) planned. Estimated cost {est:.4f} USD (+{est_tr:.4f} transcription), "
          f"with QC retries up to ~{(est * 1.3 + est_tr):.4f}. Spent so far {spent:.4f} of cap {args.cap:.2f} USD.")
    if args.dry_run:
        for j in jobs[:40]:
            print(f"  {j['speaker']}/{j['line']} [{j['voice']}, {j['model']}] {j['tts_text']!r} | style: {j['style'][:60]}")
        if len(jobs) > 40:
            print(f"  ... and {len(jobs) - 40} more")
        return 0
    if spent + est * 1.3 + est_tr > args.cap:
        raise SystemExit("Estimated cost would pass the cap. Narrow the run with --speaker/--limit.")
    if not audio.have_ffmpeg():
        raise SystemExit("ffmpeg not found")
    codec = audio.best_codec()
    client = Client(ledger, args.rpm, args.mock)
    entries: dict = {}
    ok = bad = 0
    try:
        for i, job in enumerate(jobs, 1):
            print(f"[{i}/{len(jobs)}] {job['speaker']}/{job['line']} voice={job['voice']} model={job['model']}")
            try:
                if run_job(client, job, entries, codec, args.transcribe):
                    ok += 1
                else:
                    bad += 1
            except BudgetExceeded as e:
                print(f"BUDGET STOP: {e}")
                break
            except api.ApiError as e:
                print(f"    failed: {redact(str(e), client.key)}")
                bad += 1
            if i % 10 == 0:
                save_qc(paths, entries)
                entries = {}
                write_manifests(paths, data)
    finally:
        save_qc(paths, entries)
        n, flagged = write_manifests(paths, data)
        spent, reserved = ledger.totals()
        print(f"\nDone: {ok} passed QC, {bad} flagged/failed this run. Clips on disk: {n} (flagged in report: "
              f"{flagged}). Ledger: spent {spent:.4f} USD (estimated, paid prices), reserved {reserved:.4f}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
