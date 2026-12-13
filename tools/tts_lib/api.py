"""Raw REST calls to the Gemini API (Interactions API for TTS, generateContent for the transcription check)."""
from __future__ import annotations

import base64
import json
import socket
import urllib.error
import urllib.request

from .env import redact

BASE = "https://generativelanguage.googleapis.com/v1beta"


class ApiError(RuntimeError):
    def __init__(self, status: int, body: str, headers: dict, sent: bool = True):
        super().__init__(f"HTTP {status}: {body[:400]}")
        self.status = status
        self.body = body
        self.headers = headers
        # False only when we know the request never reached the server.
        self.sent = sent


def _post(path: str, body: dict, key: str, timeout: float = 120.0) -> tuple[dict, dict]:
    req = urllib.request.Request(
        f"{BASE}/{path}", data=json.dumps(body).encode(), method="POST",
        headers={"x-goog-api-key": key, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.load(r), dict(r.headers)
    except urllib.error.HTTPError as e:
        raise ApiError(e.code, redact(e.read().decode("utf-8", "replace"), key), dict(e.headers)) from None
    except urllib.error.URLError as e:
        # DNS / connection refused: nothing was sent. A timeout after connect may have been processed.
        sent = isinstance(e.reason, (socket.timeout, TimeoutError))
        raise ApiError(0, redact(str(e.reason), key), {}, sent=sent) from None
    except (socket.timeout, TimeoutError) as e:
        raise ApiError(0, f"timeout: {e}", {}, sent=True) from None


def tts_body(model: str, voice: str, text: str, style: str, extra_gen: dict | None = None) -> dict:
    content: dict = {"type": "text", "text": text}
    if style:
        content["annotations"] = [{"type": "speech_metadata", "style": style}]
    gen = {"speech_config": [{"voice": voice}]}
    if extra_gen:
        gen.update(extra_gen)
    return {
        "model": model,
        "input": [{"type": "user_input", "content": [content]}],
        "response_format": {"type": "audio"},
        "generation_config": gen,
    }


def find_usage(resp: dict) -> dict | None:
    """Locate a usage block wherever the Interactions API puts it."""
    for k in ("usage", "usage_metadata", "usageMetadata"):
        if isinstance(resp.get(k), dict):
            return resp[k]
    return None


def usage_tokens(usage: dict | None) -> tuple[int | None, int | None]:
    if not usage:
        return None, None
    def pick(*names):
        for n in names:
            if isinstance(usage.get(n), (int, float)):
                return int(usage[n])
        return None
    inp = pick("total_input_tokens", "input_tokens", "promptTokenCount", "prompt_token_count")
    out = pick("total_output_tokens", "output_tokens", "candidatesTokenCount", "candidates_token_count")
    thought = pick("total_thought_tokens", "thoughtsTokenCount", "thoughts_token_count") or 0
    if out is not None:
        out += thought
    return inp, out


def extract_audio(resp: dict) -> tuple[bytes, str]:
    last = None
    for step in resp.get("steps", []) or []:
        if step.get("type") != "model_output":
            continue
        for c in step.get("content", []) or []:
            if c.get("type") == "audio" and c.get("data"):
                last = c
    if last is None:
        # Some responses expose a top-level outputs list instead.
        for c in resp.get("outputs", []) or []:
            if c.get("type") == "audio" and c.get("data"):
                last = c
    if last is None:
        raise ValueError("no audio in response")
    return base64.b64decode(last["data"]), last.get("mime_type", last.get("mimeType", ""))


def tts(model: str, voice: str, text: str, style: str, key: str, extra_gen: dict | None = None):
    resp, headers = _post("interactions", tts_body(model, voice, text, style, extra_gen), key)
    return resp, headers


def describe_response(resp: dict) -> dict:
    """Shape of a response with the audio payload removed, for debugging."""
    def strip(o):
        if isinstance(o, dict):
            return {k: ("<%d b64 chars>" % len(v) if k == "data" and isinstance(v, str) else strip(v))
                    for k, v in o.items()}
        if isinstance(o, list):
            return [strip(x) for x in o]
        return o
    return strip(resp)


def transcribe(model: str, wav_bytes: bytes, key: str, prompt: str) -> tuple[dict, dict]:
    body = {
        "contents": [{"role": "user", "parts": [
            {"inline_data": {"mime_type": "audio/wav", "data": base64.b64encode(wav_bytes).decode()}},
            {"text": prompt}]}],
        "generationConfig": {"temperature": 0, "maxOutputTokens": 200,
                             "responseMimeType": "application/json",
                             "thinkingConfig": {"thinkingBudget": 0}},
    }
    return _post(f"models/{model}:generateContent", body, key, timeout=60)
