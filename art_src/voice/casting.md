# Voice casting

Status: **not auditioned.** No audio could be made (HTTP 402, prepaid credit at $0; see `preflight.md`).
Nothing below has been heard or measured. It is based only on the voice list API's own labels
(gender, pitch), saved in `voice_meta.json`. **No `voice` field has been written to `lines.json` yet.**

## Candidates, checked against the API labels

`!` = the API labels this voice as the other gender from the hero (CHARACTERS.md). "any" = hero's gender
is not stated or does not matter (robots, aliens, jester, announcer).

| speaker | hero | candidates (API gender/pitch) | extra audition voices | post |
|---|---|---|---|---|
| mcpain | male | Algenib (M/low), Zubenelgenubi (M/low), Umbriel (M/low) | - | -1 st, x1.0, none |
| governator | male | Alnilam (M/low), Orus (M/low), Gacrux (F/medium) **!** | - | -1 st, x0.95, none |
| bride | female | Erinome (F/medium), Kore (F/medium), Autonoe (F/medium) | en-gb-advisor-1 (F/medium, British) | +0 st, x1.0, none |
| deadfool | any | Puck (M/low), Sadachbia (M/low), Laomedeia (F/high) | - | +0 st, x1.05, none |
| tuxinator | male | Charon (M/low), Schedar (M/low), Orus (M/low) | - | -3 st, x0.97, none |
| wolfgang | male | Gacrux (F/medium) **!**, Sadaltager (M/medium), Rasalgethi (M/medium) | - | +0 st, x1.0, none |
| wuhoo | male | Sadachbia (M/low), Achird (M/low), Leda (F/high) **!** | en-us-concierge-3 (M/medium, 62 y) | +2 st, x1.05, small |
| germinator | any | Schedar (M/low), Iapetus (M/low), Charon (M/low) | - | -1 st, x1.0, robot |
| riley | female | Pulcherrima (N/medium), Kore (F/medium), Algenib (M/low) **!** | - | +0 st, x1.0, none |
| bones | male | Rasalgethi (M/medium), Sadaltager (M/medium), Gacrux (F/medium) **!** | en-gb-csagent-3 (M/medium, British, 62 y) | +0 st, x1.0, none |
| ohno | male | Algieba (M/low), Despina (F/medium) **!**, Iapetus (M/low) | en-gb-assistant-2 (M/low, British) | +0 st, x1.0, none |
| maxine | female | Laomedeia (F/high), Fenrir (M/low) **!**, Zephyr (F/high) | en-au-training-1 (F/low, Australian) | +0 st, x1.0, none |
| juan | male | Enceladus (M/low), Achernar (F/high) **!**, Algieba (M/low) | - | +0 st, x0.97, none |
| yeti | male | Orus (M/low), Algenib (M/low), Alnilam (M/low) | - | -3 st, x0.92, none |
| robochop | any | Iapetus (M/low), Kore (F/medium), Alnilam (M/low) | - | +0 st, x1.0, radio |
| ian | male | Sulafat (F/medium) **!**, Gacrux (F/medium) **!**, Achird (M/low) | en-gb-advisor-9 (M/low, Glasgow) | -1 st, x1.0, none |
| shhnobi | female | Achernar (F/high), Enceladus (M/low) **!**, Vindemiatrix (F/medium) | - | +0 st, x1.0, none |
| gran | female | Vindemiatrix (F/medium), Sulafat (F/medium), Achernar (F/high) | en-gb-training-2 (F/medium, 64 y), en-us-tutor-9 (F/medium, 65 y) | +1 st, x1.0, none |
| creditor | any | Sadaltager (M/medium), Charon (M/low), Schedar (M/low) | - | -2 st, x1.0, monster |
| major | female | Kore (F/medium), Fenrir (M/low) **!**, Pulcherrima (N/medium) | - | +0 st, x1.0, none |
| announcer | any | Fenrir (M/low), Puck (M/low), Sadachbia (M/low) | - | +0 st, x1.0, none |

What this shows:
- **12 wrong-gender candidates.** Ian has only one male candidate (Achird). Gacrux (female) is listed for four men.
- **Few male voices.** 14 male-coded speakers share about 16 male voices, and most are labelled "low".
  Repeats are likely; pitch shift and effects must keep them apart. The Extended Library helps here.
- **Accents.** The research doc said there is no accent switch. But the library has real British, Glasgow and
  Australian voices. For bride, ohno, bones, ian and maxine, a native-accent voice is likely better and safer
  than asking a US voice to "do" an accent. The extra audition voices are in `audition_extra.json`. Whether
  library ids work in `speech_config` is **not yet tested**.

## Provisional pick (paper only, to be replaced by the audition)

Avoids wrong-gender voices and repeats where possible:
mcpain Algenib · governator Alnilam · bride Erinome · deadfool Puck · tuxinator Charon · wolfgang Sadaltager ·
wuhoo Sadachbia · germinator Schedar · riley Pulcherrima · bones Rasalgethi · ohno Algieba · maxine Laomedeia ·
juan Enceladus · yeti Orus · robochop Iapetus · ian Achird · shhnobi Achernar · gran Vindemiatrix ·
creditor Charon (kept apart from tuxinator by the monster effect and 1 st) · major Kore · announcer Fenrir.

## How to finish casting (once credit is added)

1. `python3 tools/tts_generate.py --compare-models --speaker tuxinator gran announcer --transcribe` (6 clips + checks).
   Pick lite unless the standard model scores clearly better (WER, QC passes, voice description).
2. `python3 tools/tts_generate.py --samples --with-extras --transcribe` (71 clips, ~0.04 USD).
3. `python3 tools/tts_generate.py --audition-table > art_src/voice/audition_table.md`
4. Pick per speaker with these objective rules (no one can listen here, so say so in the report):
   - The transcription model's gender guess matches the hero.
   - Pitch after post fits the brief. Lowest: tuxinator, yeti, governator. Elderly or light: wuhoo, gran.
   - Transcript WER at or near 0. QC passed.
   - No two heroes with the same voice and effect within 8 % pitch (the table prints collisions).
5. `python3 tools/tts_generate.py --cast mcpain=Algenib governator=Alnilam ...` writes `voice` into lines.json.
6. `python3 tools/tts_generate.py --nonverbal-test --transcribe`, check the transcripts show real laughs/grunts.
   If a tag is read out as a word or is silent, add `"tts_text"` to that line in lines.json (keep `text`).
7. Replace this file's tables with the measured audition table and the final choice.
