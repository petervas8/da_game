# public/assets/audio

Music and sound effects are **not** files: they are synthesised at runtime by
`src/core/audio` from data in `src/data/music/` and `src/core/audio/sfxRecipes.ts`.

This folder only holds recorded **voice clips**.

```
public/assets/audio/
  README.md
  voice/
    manifest.json                 which clips really exist (see below)
    announcer/<lineId>.ogg        e.g. announcer/three.ogg, announcer/game_bomb_squad.ogg
    <characterId>/<lineId>.ogg    e.g. tuxinator/select_1.ogg
```

- Line ids and their subtitle text come from `src/data/voices.ts`. Names are lower-case snake_case.
- Format: Ogg Opus or Vorbis, mono, loudness-normalised (about -16 LUFS), trimmed silence.
- `manifest.json` is written by the voice tool, never by hand:

```json
{
  "tuxinator": { "select_1": { "file": "select_1.ogg", "ms": 1840 } },
  "announcer": { "three": { "file": "three.ogg", "ms": 620 } }
}
```

The game fetches the manifest once. A line missing from the manifest is not an error: its
subtitle still shows and no request is made, so there are no 404s. A clip that fails to load is
remembered and never requested again.
