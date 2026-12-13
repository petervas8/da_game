"""Loads the API key from the git-ignored .env. The key is never printed or written anywhere else."""
from __future__ import annotations

import os
import pathlib

REPO = pathlib.Path(__file__).resolve().parents[2]


def load_key() -> str:
    if os.environ.get("GEMINI_API_KEY"):
        return os.environ["GEMINI_API_KEY"].strip()
    env = REPO / ".env"
    if not env.exists():
        raise SystemExit("No .env with GEMINI_API_KEY found in the repo root.")
    for line in env.read_text().splitlines():
        line = line.strip()
        if line.startswith("GEMINI_API_KEY="):
            return line.split("=", 1)[1].strip().strip("'\"")
    raise SystemExit(".env has no GEMINI_API_KEY line.")


def redact(text: str, key: str | None) -> str:
    """Belt and braces: never let the key leak through an error message."""
    if key and key in text:
        text = text.replace(key, "<redacted>")
    return text
