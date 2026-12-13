"""Paid-tier prices (USD per 1M tokens), verified on https://aistudio.google.com/docs/pricing on 2026-12-12.

Every call is counted at these paid prices even if the key is on the free tier.
The 2026 TTS prices double on 2027-01-01, so the guard switches by date.
"""
from __future__ import annotations

import datetime as _dt

AUDIO_TOKENS_PER_SECOND = 25
# Output limit from GET /v1beta/models for both 3.8 TTS models: a true worst case for one call.
TTS_OUTPUT_TOKEN_LIMIT = 16384

_PRICES_2026 = {
    # model: (input per 1M, output per 1M)
    "gemini-3.8-flash-tts": (0.50, 9.00),
    "gemini-3.8-flash-lite-tts": (0.50, 6.00),
    # Text model used only for the transcription spot-check. Audio input $0.30, output (incl. thinking) $2.50.
    "gemini-3.5-flash-lite": (0.30, 2.50),
}
_PRICES_2027 = {
    "gemini-3.8-flash-tts": (1.00, 18.00),
    "gemini-3.8-flash-lite-tts": (1.00, 12.00),
    "gemini-3.5-flash-lite": (0.30, 2.50),
}


def prices(model: str, today: _dt.date | None = None) -> tuple[float, float]:
    today = today or _dt.date.today()
    table = _PRICES_2026 if today < _dt.date(2027, 1, 1) else _PRICES_2027
    if model not in table:
        raise KeyError(f"No price for model {model!r}; add it to tools/tts_lib/pricing.py before use.")
    return table[model]


def cost(model: str, input_tokens: int, output_tokens: int, today: _dt.date | None = None) -> float:
    pin, pout = prices(model, today)
    return input_tokens * pin / 1e6 + output_tokens * pout / 1e6


def estimate_input_tokens(text: str, style: str) -> int:
    # ~4 chars per token plus a fixed overhead for the request wrapper. Deliberately generous.
    return 20 + (len(text) + len(style)) // 3


def worst_case_tts(model: str, text: str, style: str) -> float:
    return cost(model, estimate_input_tokens(text, style) * 2, TTS_OUTPUT_TOKEN_LIMIT)


def expected_seconds(text: str) -> float:
    """Rough speaking time for a short game line (used for cost estimates and QC)."""
    import re

    spoken = re.sub(r"<[^>]+>", " ", text)
    words = len(spoken.split())
    tags = len(re.findall(r"<[^>]+>", text))
    pauses = text.count("...") + text.count("--")
    return 0.45 + words * 0.36 + tags * 0.6 + pauses * 0.35
