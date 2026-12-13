# Voice pipeline (Gemini TTS)

Makes the hero and announcer voice clips from `art_src/voice/lines.json`.
**It spends real money.** Read "Spend guard" first.

Files:

| Path | What |
|---|---|
| `tools/tts_generate.py` | the generator (stdlib + numpy + ffmpeg) |
| `tools/tts_lib/` | API calls, spend guard, pricing, audio processing + QC, text helpers |
| `tools/voice_build_data.py` | rewrites the `VOICES` table in `src/data/voices.ts` from lines.json |
| `art_src/voice/lines.json` | all lines, voice candidates, style, post settings, cast `voice` |
| `art_src/voice/raw/<speaker>/<line>.wav` | untouched API audio (24 kHz mono) |
| `art_src/voice/samples/` | auditions, model comparison, non-verbal tests (not shipped) |
| `art_src/voice/qc_report.json` | per-clip checks; `flagged` lists clips that failed after retries |
| `art_src/voice/spend_ledger.json` | every paid call and its estimated cost. No secrets. Safe to commit. |
| `art_src/voice/voice_meta.json`, `audition_extra.json` | voice gender/pitch from the API; extra audition voices |
| `public/assets/audio/voice/<speaker>/<line>.ogg` | shipped clips (Opus in OGG, 48 kHz mono, ~40 kbps) |
| `public/assets/audio/voice/manifest.json` | `{ speaker: { line: { file, ms } } }`, rebuilt from the files on disk |
| `art_src/manifest.d/voice.json` | provenance per clip |

The API key is read from `.env` (`GEMINI_API_KEY=...`). It is never printed or written anywhere else.

## Spend guard

- Every call is priced at **paid** rates, even on the free tier (`tools/tts_lib/pricing.py`, 2027 prices by date).
- Before each call, the worst case is **reserved** in the ledger: the model's full 16,384-token output limit.
  After the call, it is **settled** with the real token counts from the response.
  No usage in the response? It counts 25 tokens per second of audio plus an input estimate.
- A call is refused if spent + reserved + this call would pass the cap.
  The cap is **4.00 USD** by default. `--cap` can lower it, never raise it.
- The ledger is written atomically, under a lock (`tools/.tts_spend.json.lock`, git-ignored).
- If a run crashes mid-call, the next run counts that reservation as spent at worst case.
- HTTP 402 (no credit) stops the run at once. 429/5xx are retried with backoff and are not billed.
  A timeout is counted at twice the estimate, because it might have been billed.
- Check the guard offline: `python3 tools/tts_generate.py --self-test`
- See the total: `python3 tools/tts_generate.py --report`

The guard only counts **this tool's** calls. Also set a spend cap in AI Studio (Spend page) as a second fence.

## Run order

```bash
# 0. Offline checks, cost plan. Sends nothing.
python3 tools/tts_generate.py --self-test
python3 tools/tts_generate.py --dry-run --samples --with-extras

# 1. Lite vs standard model on 3 speakers (6 clips) with a machine transcription check.
python3 tools/tts_generate.py --compare-models --speaker tuxinator gran announcer --transcribe

# 2. Auditions: one short line per voice candidate per speaker (+ extra library voices).
python3 tools/tts_generate.py --samples --with-extras --transcribe
python3 tools/tts_generate.py --audition-table > art_src/voice/audition_table.md

# 3. Cast (writes only the "voice" field in lines.json), then test non-verbal tags.
python3 tools/tts_generate.py --cast mcpain=Algenib governator=Alnilam
python3 tools/tts_generate.py --nonverbal-test --speaker mcpain gran wuhoo --transcribe

# 4. Full run (all 740 lines). Check the estimate first.
python3 tools/tts_generate.py --dry-run
python3 tools/tts_generate.py

# 5. Subtitle table for the game.
python3 tools/voice_build_data.py
```

Add `--model gemini-3.8-flash-tts` to use the standard model (default is lite).
The full run refuses speakers with no cast `voice` unless you pass `--allow-uncast`.

## Regenerate one line or one speaker

The run skips lines whose `.ogg` already exists. Use `--force` to redo them.

```bash
python3 tools/tts_generate.py --speaker gran --lines ko_2 --force    # one line
python3 tools/tts_generate.py --speaker gran --force                 # one speaker
python3 tools/tts_generate.py --speaker gran                         # only the missing ones
```

## Change a voice

1. `python3 tools/tts_generate.py --cast gran=Sulafat`
2. Change `post` for that speaker in lines.json if needed (`pitchSemitones`, `tempo`, `effect`:
   none/robot/radio/small/monster/whisper; optional `formant`: preserved/shifted).
3. `python3 tools/tts_generate.py --speaker gran --force`

Changing only `post`? No API needed: `python3 tools/tts_generate.py --speaker gran --reprocess`
rebuilds the `.ogg` files from the kept raw WAVs (add `--samples` to redo audition clips).

## Fix a line that reads wrong

- The model reads `text` word for word. Delivery goes in the speaker `style` or the line `style`.
- If a tag such as `<laugh>` is read aloud or comes out silent, add `"tts_text"` to that line with the
  wording to send. `text` stays as the subtitle.

## Automatic QC (no human listens)

Per clip, on the raw API audio after trimming silence:
- length 0.25-6 s, and not more than ~2.6x the expected length + 1 s (long usually means extra words were read),
  and not under 0.3x (words missing);
- not silent (RMS above -45 dBFS), level -38 to -4 dBFS RMS, under 0.2 % clipped samples;
- median pitch (YIN) and syllables per second are stored for casting.

Failing clips are retried up to 2 more times (with a new seed if the API accepts one), then the best take is
kept and listed in `qc_report.json` → `flagged`. `--transcribe` adds a machine transcript, word error rate
and a gender/age/tone guess from `gemini-3.5-flash-lite` (also counted in the ledger).
These are proxies. Someone should still listen before release (VOICE_BIBLE.md section 8).

## Processing

trim silence → pitch/tempo (`rubberband`, formant-preserving) → effect → gain to **-16 LUFS** →
true-peak limiter at 4x oversampling (ceiling about -2 dBTP, to leave room for Opus) → trim → 20/35 ms fades →
Opus 40 kbps in OGG.
Opus in OGG plays in Chromium, Firefox and Safari 17+. If libopus is missing, the tool falls back to Vorbis q4.

## Offline test without the API

```bash
python3 tools/tts_generate.py --mock --out-root /tmp/voice_mock --samples --speaker gran --rpm 600
```

`--mock` uses ffmpeg's built-in flite voice and writes only under `--out-root`, including its own ledger.
