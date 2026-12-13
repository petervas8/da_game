#!/usr/bin/env python3
"""Regenerate the VOICES data table in src/data/voices.ts from art_src/voice/lines.json.

src/data/voices.ts and its types belong to the audio engineer. This tool replaces ONLY the body of
`export const VOICES ... = { ... };` and keeps every other declaration, import, comment and helper as is.
If the file does not exist, it does nothing (it never creates it).

- `text` is subtitle-ready: inline <tags> removed; a purely non-verbal line becomes "(laughs)" etc.
- Announcer `event` is the base key in the engine's spelling: dashes become underscores, matching
  `announceKey()` in voices.ts (lines.json id `game_maze-mayhem` -> event `game_maze_mayhem`).
  The `id` stays exactly as in lines.json, because it names the clip file and the manifest key.

Usage:
  python3 tools/voice_build_data.py           # rewrite the table
  python3 tools/voice_build_data.py --check   # exit 1 if the table is out of date; writes nothing
"""
from __future__ import annotations

import argparse
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))

from tts_lib.text import subtitle  # noqa: E402

REPO = pathlib.Path(__file__).resolve().parents[1]
LINES = REPO / "art_src" / "voice" / "lines.json"
TARGET = REPO / "src" / "data" / "voices.ts"
HEAD = "export const VOICES"


def ts_str(s: str) -> str:
    if "'" in s and '"' not in s:
        return '"' + s.replace("\\", "\\\\") + '"'
    return "'" + s.replace("\\", "\\\\").replace("'", "\\'") + "'"


def ts_key(k: str) -> str:
    return k if k.replace("_", "").isalnum() and not k[0].isdigit() else ts_str(k)


def build_table(data: dict) -> str:
    out = ["{"]
    for sid, sp in data["speakers"].items():
        out.append(f"  {ts_key(sid)}: [")
        for ln in sp["lines"]:
            event = ln["event"]
            if sid == "announcer":
                event = event.replace("-", "_")
            out.append(f"    {{ id: {ts_str(ln['id'])}, event: {ts_str(event)}, text: {ts_str(subtitle(ln['text']))} }},")
        out.append("  ],")
    out.append("}")
    return "\n".join(out)


def find_table(src: str) -> tuple[int, int]:
    """Span of the object literal after `export const VOICES ... =`, from '{' to its matching '}'."""
    start = src.find(HEAD)
    if start < 0:
        raise SystemExit(f"{TARGET} has no '{HEAD}' declaration; not touching it.")
    eq = src.find("=", start)
    i = src.find("{", eq)
    depth, quote, j = 0, None, i
    while j < len(src):
        c = src[j]
        if quote:
            if c == "\\":
                j += 2
                continue
            if c == quote:
                quote = None
        elif c in "'\"`":
            quote = c
        elif src.startswith("//", j):
            j = src.find("\n", j)
            continue
        elif c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0:
                return i, j + 1
        j += 1
    raise SystemExit("could not find the end of the VOICES table")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()
    if not TARGET.exists():
        print(f"{TARGET.relative_to(REPO)} does not exist; not creating it (its owner must add it first).")
        return 0
    src = TARGET.read_text()
    a, b = find_table(src)
    new = src[:a] + build_table(json.loads(LINES.read_text())) + src[b:]
    if new == src:
        print("VOICES table already up to date.")
        return 0
    if args.check:
        print("VOICES table is out of date. Run: python3 tools/voice_build_data.py")
        return 1
    TARGET.write_text(new)
    print(f"Rewrote the VOICES table in {TARGET.relative_to(REPO)}; everything else left as it was.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
