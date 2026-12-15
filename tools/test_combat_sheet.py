#!/usr/bin/env python3
"""Offline test of the optional combat sheet. Writes nothing into the repo.

A synthetic `<id>_combat.png` (a copy of an existing six-pose sheet) is put in a temp folder next to
symlinks of the real raw sheets, and the pipeline is pointed at that folder. Run:
    python3 tools/test_combat_sheet.py
"""
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sprite_pipeline as sp  # noqa: E402

HERO = "tuxinator"


class CombatSheet(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.real_art = sp.ART
        cls.tmp = tempfile.TemporaryDirectory()
        raw = Path(cls.tmp.name) / "raw/characters"
        raw.mkdir(parents=True)
        for src in (cls.real_art / "raw/characters").glob(f"{HERO}_*.png"):
            (raw / src.name).symlink_to(src)
        cls.raw = raw
        cls.spec = json.loads((cls.real_art / f"specs/{HERO}.json").read_text())
        cls.names, _ = sp.contract()
        sp.ART = Path(cls.tmp.name)

    @classmethod
    def tearDownClass(cls):
        sp.ART = cls.real_art
        cls.tmp.cleanup()

    def combat_file(self, present):
        path = self.raw / f"{HERO}_combat.png"
        path.unlink(missing_ok=True)
        if present:
            path.symlink_to(self.real_art / f"raw/characters/{HERO}_fight.png")  # synthetic: six real poses

    def test_without_sheet_the_spec_is_untouched(self):
        self.combat_file(False)
        spec, extra = sp.with_combat(self.spec, HERO)
        self.assertEqual((spec, extra), (self.spec, []))
        frames = sp.process_frames(spec, self.names)
        atlas, meta = sp.pack(frames, HERO)
        self.assertEqual((atlas.size, list(meta["frames"])), ((576, 288), self.names))

    def test_sheet_adds_six_frames_in_a_fourth_row(self):
        self.combat_file(True)
        spec, extra = sp.with_combat(self.spec, HERO)
        self.assertEqual(extra, sp.combat_frames())
        self.assertEqual(spec["frames"]["kick_1"], ["combat", 3])
        frames = sp.process_frames(spec, self.names + extra)
        self.assertEqual(list(frames), self.names + extra)
        atlas, meta = sp.pack(frames, HERO)
        self.assertEqual(atlas.size, (576, 384))
        self.assertEqual(meta["frames"]["crouch_0"]["frame"], dict(x=0, y=288, w=96, h=96))
        self.assertEqual(meta["frames"]["throw_0"]["frame"], dict(x=480, y=288, w=96, h=96))
        # The 18 required frames are exactly what a hero without the sheet gets.
        self.combat_file(False)
        base_frames = sp.process_frames(self.spec, self.names)
        for name in self.names:
            self.assertEqual(frames[name].tobytes(), base_frames[name].tobytes(), name)
        # Palette variants carry the fourth row too.
        swapped = sp.costume_swap(frames, spec, spec["variants"][0])
        self.assertEqual(sp.pack(swapped, HERO)[0].size, (576, 384))
        # Every combat frame has pixels.
        for name in extra:
            self.assertIsNotNone(frames[name].getbbox(), name)

    def test_mini_never_gets_combat_frames(self):
        self.combat_file(True)
        spec, extra = sp.with_combat(self.spec, HERO, sp.MINI)
        self.assertEqual(extra, [])
        frames = sp.process_frames(spec, self.names, sp.MINI)
        self.assertEqual(sp.pack(frames, HERO, sp.MINI)[0].size, (384, 192))

    def test_partial_listing_is_rejected(self):
        self.combat_file(False)
        spec = {**self.spec, "sheets": {**self.spec["sheets"], "combat": {"path": f"characters/{HERO}_fight.png"}},
                "frames": {**self.spec["frames"], "kick_0": ["combat", 0]}}
        with self.assertRaises(ValueError):
            sp.with_combat(spec, HERO)


if __name__ == "__main__":
    unittest.main()
