"""Text helpers shared by the generator and tools/voice_build_data.py."""
from __future__ import annotations

import re

TAG_RE = re.compile(r"<[^>]+>")

# Caption for a line that is only a vocal sound. Keys are inline tag names.
NONVERBAL_CAPTIONS = {
    "laugh": "(laughs)", "laughter": "(laughs)", "chuckle": "(chuckles)", "giggle": "(giggles)",
    "cackle": "(cackles)", "snicker": "(snickers)", "grunt": "(grunts)", "groan": "(groans)",
    "growl": "(growls)", "grr": "(growls)", "gasp": "(gasps)", "shout": "(shouts)", "shriek": "(shrieks)",
    "cheer": "(cheers)", "hiss": "(hisses)", "tsk": "(tsks)", "argh": "(argh!)", "sigh": "(sighs)",
    "whispers": "(whispers)", "scream": "(screams)", "cough": "(coughs)", "pant": "(pants)",
}


def tags(text: str) -> list[str]:
    return [t.strip("<> ").lower() for t in TAG_RE.findall(text)]


def subtitle(text: str) -> str:
    """Subtitle-ready text: inline <tags> removed, spaces tidied. A purely non-verbal line becomes a
    short bracketed caption such as "(laughs)"."""
    stripped = TAG_RE.sub(" ", text)
    stripped = re.sub(r"\s+", " ", stripped).strip()
    stripped = re.sub(r"\s+([,.!?;:])", r"\1", stripped)
    if re.search(r"[A-Za-z0-9]", stripped):
        return stripped
    found = tags(text)
    if found:
        return NONVERBAL_CAPTIONS.get(found[0], f"({found[0]})")
    return stripped


def spoken_words(text: str) -> list[str]:
    t = TAG_RE.sub(" ", text).lower()
    t = re.sub(r"([a-z])\1+", r"\1", t)  # "Crrrescendo"/"WU-HOOOO": fold repeats (both sides)
    return re.findall(r"[a-z0-9]+", t.replace("'", ""))


def word_error_rate(expected: str, heard: str) -> float:
    """Levenshtein distance over words, divided by the expected word count."""
    a, b = spoken_words(expected), spoken_words(heard)
    if not a:
        return 0.0 if not b else 1.0
    prev = list(range(len(b) + 1))
    for i, wa in enumerate(a, 1):
        cur = [i] + [0] * len(b)
        for j, wb in enumerate(b, 1):
            cur[j] = min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (wa != wb))
        prev = cur
    return prev[-1] / len(a)
