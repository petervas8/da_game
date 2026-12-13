# TTS research: Gemini API text-to-speech for the game voice lines

Checked: **2026-12-12**. No paid API was called. No money spent.

How the facts were gathered: pages were read by fetch helpers, not by me in a browser.
Facts marked **(verbatim)** were quoted from the page text. Facts marked **(summary)** came from a
model-made summary of the page. Treat those as less certain.

Note: the old `ai.google.dev/gemini-api/docs/...` URLs now redirect (HTTP 301) to
`aistudio.google.com/docs/...`. Both are Google's official docs.

## 0. Short answer

- Best pick: **`gemini-3.8-flash-tts`** (expressive, newest). Cheap fallback: **`gemini-3.8-flash-lite-tts`**.
- Cost for ~750 clips with 3x retries: **about 1.3 USD** (Flash TTS) or **about 0.9 USD** (Flash-Lite). Fits in 5 USD.
- Prices double on **2027-01-01**. We are before that date. Finish generation in 2026 (or budget ~2.6 USD).
- Free tier exists for these models, but TTS rate limits are **not published** in the docs. See section 2.
- Inline tags use **angle brackets** like `<laugh>`, not `[laughs]`.
- The request format changed: current docs use the **Interactions API**, not the old `generateContent` shape.

## 1. Models available

Sources: https://aistudio.google.com/docs/models , https://aistudio.google.com/docs/speech-generation (both checked 2026-12-12).

| Model id | Status on the page | Notes |
|---|---|---|
| `gemini-3.8-flash-tts` | badge "New" (not labelled "preview"; page does not say "GA") | Single, multi-speaker, voice design, replication, remix. Best at overlap. |
| `gemini-3.8-flash-lite-tts` | badge "New" | Same schema and prompt format. Named as the replacement for 3.1 Flash TTS Preview. |
| `gemini-3.1-flash-tts-preview` | "Preview", legacy | Page says: update to 3.8 Flash TTS or Flash-Lite TTS. |
| `gemini-2.5-flash-preview-tts` | no badge | Old. No shutdown date on the models page. |
| `gemini-2.5-pro-preview-tts` | no badge | Old. No free tier. |

No TTS model has a dated shutdown on the models page. A separate deprecations page exists (`/docs/deprecations`). I did not read it.

**Recommendation:** `gemini-3.8-flash-tts` for the 20 characters and the announcer. Try `gemini-3.8-flash-lite-tts`
on a few lines first. If it sounds as good, use it for the non-verbal clips and cut cost by about a third.
I could not compare audio quality. That needs a listening test.

SDK versions the docs name: Python `google-genai >= 2.25.0`, JS `@google/genai >= 2.24.0` (summary).

## 2. Pricing and limits

Source: https://aistudio.google.com/docs/pricing (read in full, verbatim cells). Per 1M tokens, USD, Standard tier.

| Model | Free tier | Paid input (text) | Paid output (audio) |
|---|---|---|---|
| `gemini-3.8-flash-tts` | free of charge | $0.50 until 2026-12-31, then $1.00 | **$9.00** until 2026-12-31, then $18.00 |
| `gemini-3.8-flash-lite-tts` | free of charge | $0.50 until 2026-12-31, then $1.00 | **$6.00** until 2026-12-31, then $12.00 |
| `gemini-3.1-flash-tts-preview` | free of charge | $1.00 | $20.00 |
| `gemini-2.5-flash-preview-tts` | free of charge | $0.50 | $10.00 |
| `gemini-2.5-pro-preview-tts` | **not available** | $1.00 | $20.00 |

- Audio tokens: "Audio tokens correspond to 25 tokens per second of audio." (verbatim)
- Per-10-second price (verbatim): Flash TTS $0.00225 (2026), $0.0045 (2027). Flash-Lite $0.0015 (2026), $0.003 (2027).
- Batch API (half price, TTS free tier "Not available"): Flash-Lite input $0.25, output $3.00 (2026). 2.5 Flash: $0.25 / $5.00. Batch is not worth it at our size.
- Priority tier costs more (Flash-Lite: $10.80 output). Do not use.

### Rate limits
- Docs list **no RPM, RPD or TPM numbers for any TTS model**, free or Tier 1.
  I read the full rate-limits page (https://aistudio.google.com/docs/rate-limits). Only "Batch enqueued tokens" rows exist
  for old 2.5 TTS models (Tier 1: Pro TTS 25,000; Flash TTS 100,000).
- The page says: "Rate limits are more restricted for experimental and preview models." No numbers.
- Your real limits are shown in AI Studio: https://aistudio.google.com/rate-limit?timeRange=last-28-days
- Tier 1 needs billing set up and at least $5 prepaid. Tier 1 spend cap: $250/month (verbatim from billing page, summary of table).
- **Could not verify:** the free-tier RPM/RPD for 3.8 TTS. Plan for a low number. Build a retry with backoff and a queue.

## 3. Voices and expressive controls

Source: https://aistudio.google.com/docs/speech-generation (first ~40k chars verbatim, last ~9k chars summary).

### 30 prebuilt voices (name - documented descriptor)
Zephyr-Bright, Puck-Upbeat, Charon-Informative, Kore-Firm, Fenrir-Excitable, Leda-Youthful,
Orus-Firm, Aoede-Breezy, Callirrhoe-Easy-going, Autonoe-Bright, Enceladus-Breathy, Iapetus-Clear,
Umbriel-Easy-going, Algieba-Smooth, Despina-Smooth, Erinome-Clear, Algenib-Gravelly, Rasalgethi-Informative,
Laomedeia-Upbeat, Achernar-Soft, Alnilam-Firm, Schedar-Even, Gacrux-Mature, Pulcherrima-Forward,
Achird-Friendly, Zubenelgenubi-Casual, Vindemiatrix-Gentle, Sadachbia-Lively, Sadaltager-Knowledgeable, Sulafat-Warm.

The docs do **not** say male or female for these 30. Judge by ear.

### Custom voices: the docs say YES (this differs from our assumption)
- **Extended Voice Library:** "hundreds" more voices. Filter with `client.voices.list()` / `GET /v1beta/voices`
  by language, region, accent, gender, pitch, persona, context, type. Page size up to 1000.
- **Voice design:** `POST /v1beta/voices` with `type="prompted"`. You describe a voice in text. You get a `voice_...` id.
- **Voice replication** (`type="replicated"`) and **remix** (change a base voice) also exist.
- Limits: 200 stored voices per project. Stored voices expire 1 year after last use. Stateless `voicekey_...` keys last 7 days.
- **Not verified:** pricing of voice creation, and whether voice design/replication works on the free tier.
  Do not clone real people. The Google use policy forbids deceptive impersonation (section 4.2, see section 5).
- With 20 characters + announcer and only 30 prebuilt voices, the Extended Library or Voice design is the way to get
  21 distinct voices. Also, one voice plus different `style` text can give extra variety.

### Expressive controls
- **Style text** per turn (`speech_metadata.style`). Examples from the docs: "cheerful and friendly", "whispered urgently",
  "out of breath", "sarcastic", "speaking slowly", "monotone and flat". Also pitch ("high pitch") and rate ("speaking rapidly").
- **Inline vocal tags, angle brackets:** `<argh> <breath> <heavy breath> <exhales> <cackle> <cheer> <chuckle> <cough> <cry>
  <gasp> <giggle> <groan> <growl> <grunt> <grr> <hiss> <laugh> <laughter> <moan> <pant> <pff> <phew> <scream> <shout>
  <shriek> <sigh> <sneeze> <snicker> <snort> <sob> <throat-clearing> <tsk> <whimper> <whispers> <yawn> <short pause> <long pause>`.
  Human sounds only. The page says to avoid non-vocal effects like applause or thuds. Keep English tags for non-English text.
- **Pacing:** commas, `--`, `...`. Exact pauses with `<short pause>` / `<long pause>`.
- **Emphasis:** capitalise a word ("a VERY important point").
- **Accent:** no inline accent control. Pick a regional voice from the Extended Library, or use Voice design.
- **Multi-speaker:** up to **2 speakers**, prebuilt voices only.
- **Languages:** the page text I read does not give a language list. English works. Not verified beyond that.

## 4. Request shape (Interactions API)

The speech page now documents only this API. I did **not** find `generateContent` + `responseModalities` + `speechConfig` there.
Whether the old shape still works for the 3.8 models is **unverified**. Use the shape below.

- Endpoint: `POST https://generativelanguage.googleapis.com/v1beta/interactions`
- Header: `x-goog-api-key: $GEMINI_API_KEY`
- Body (structure from the docs; summary, I did not see raw JSON):
  - `model`: `"gemini-3.8-flash-tts"`
  - `input`: `[{"type":"user_input","content":[{"type":"text","text":"...","annotations":[{"type":"speech_metadata","style":"..."}]}]}]`
  - `response_format`: `{"type":"audio"}` (optional `mime_type`, `sample_rate`)
  - `generation_config.speech_config`: for one speaker an **array**: `[{"voice":"Kore"}]`
  - `stream`: optional `true`
- Response:
  - Default (non-stream): `audio/wav`, 44-byte RIFF header, **24 kHz, mono, 16-bit signed little-endian PCM**.
  - Base64 path in raw REST: `steps[]` where `type=="model_output"` -> `content[]` where `type=="audio"` -> `data`.
    (SDK shortcut: `interaction.output_audio.data`.)
  - Other formats: `audio/l16` (raw PCM, no header), `audio/mulaw`, `audio/alaw`. Sample rate 24000 default; 16000 or 8000 allowed.

### Minimal curl (untested; built from the docs)
```bash
curl -s "https://generativelanguage.googleapis.com/v1beta/interactions" \
  -H "x-goog-api-key: $GEMINI_API_KEY" -H "Content-Type: application/json" \
  -d '{
    "model": "gemini-3.8-flash-tts",
    "input": [{"type":"user_input","content":[{"type":"text","text":"Have a wonderful day!",
      "annotations":[{"type":"speech_metadata","style":"cheerful and friendly"}]}]}],
    "response_format": {"type":"audio"},
    "generation_config": {"speech_config": [{"voice":"Kore"}]}
  }' \
| jq -r '[.steps[] | select(.type=="model_output") | .content[] | select(.type=="audio")] | last | .data' \
| base64 --decode > out.wav
```

### Minimal Python (untested; from the docs)
```python
import base64
from google import genai

client = genai.Client(http_options={"api_version": "v1beta"})  # key from GEMINI_API_KEY
interaction = client.interactions.create(
    model="gemini-3.8-flash-tts",
    input=[{"type": "user_input", "content": [{
        "type": "text", "text": "Have a wonderful day!",
        "annotations": [{"type": "speech_metadata", "style": "cheerful and friendly"}]}]}],
    response_format={"type": "audio"},
    generation_config={"speech_config": [{"voice": "Kore"}]},
)
open("out.wav", "wb").write(base64.b64decode(interaction.output_audio.data))
```

### Limits and batching
- **Max input length: not stated** on the speech page. Our lines are tiny, so this does not matter.
- Several lines in one request: the docs only show multi-turn input for **multi-speaker** (max 2 speakers). The docs
  advise **one TTS call per turn**. Use **one clip per request**. It is simpler and avoids drift and header-concatenation.
- Free first test: all 3.8 models are free on the free tier, so run a 10-clip pilot there (but see data-use note in section 5).

## 5. Commercial use and terms

Sources: https://aistudio.google.com/docs/terms (was `ai.google.dev/gemini-api/terms`),
https://policies.google.com/terms/generative-ai/use-policy , https://deepmind.google/technologies/synthid/ . Checked 2026-12-12.

- **Ownership:** "Google won't claim ownership over that content." (verbatim). You are responsible for how you use it.
- **Shipping in a commercial game:** the terms I read do not forbid it. They allow use "for professional or business purposes".
  I did not find a clause that names games or audio. I am not a lawyer. Re-read the terms before release.
- **Attribution:** terms say attribution may be needed "to the extent required by law" (summary of clause). No attribution
  rule for audio found.
- **SynthID / watermark:** I could **not confirm** that Gemini TTS audio is watermarked. The SynthID page names Lyria and
  NotebookLM podcasts for audio, not Gemini TTS. No disclosure or labelling rule for TTS audio found.
- **AI disclosure:** Prohibited Use Policy (last modified 2024-12-17) forbids "Misrepresenting the provenance of generated
  content by claiming it was created solely by a human, in order to deceive" (4.5) and impersonating a person without
  disclosure to deceive (4.2). Do not say the voices are human actors. Adding an "AI voices" line in the credits is cheap
  and safe. The policy says it will be updated on **2027-01-05**. Preview: https://policies.google.com/terms/generative-ai/use-policy/update (not read).
- **Free vs paid data use (verbatim-ish):**
  - Unpaid: Google uses your prompts and responses "to provide, improve, and develop" products. Humans may read them.
    "Do not submit sensitive, confidential, or personal information to the Unpaid Services."
  - Paid (active billing account on the project): Google does not use prompts or responses to improve products.
    It logs them for a limited time to detect abuse.
  - Game dialogue is not sensitive, but unreleased story text goes to Google on the free tier.
- Other limits: 18+ only. Do not use the output to build a competing model.
- **Not read:** API Terms at https://developers.google.com/terms.

## 6. Credit, spend checks, caps

Source: https://aistudio.google.com/docs/billing (read by fetch helper).

- New users start on the **Prepay** plan. When balance hits $0, all keys on that billing account stop (HTTP 402).
  This is a natural hard cap. Prepay credits expire after 12 months and are non-refundable.
- **Promotional credit:** "If you have a prepay billing account, you must add funds to your account before you can use
  promotional Cloud Credits." The $300 Google Cloud welcome credit **cannot** be used for Gemini API or AI Studio.
- **Does your "about 10 USD AI Studio credit" apply to TTS?** The docs I read say nothing TTS-specific. Credits shown in
  AI Studio billing should apply to any paid Gemini API model. **Unverified.** Check in AI Studio before you spend.
- **Where to look:** usage at https://aistudio.google.com/usage , spend at https://aistudio.google.com/spend ,
  Cloud Billing cost reports. Graphs can lag up to 24 hours.
- **Spend cap on Google's side:**
  - Project monthly spend cap in AI Studio (Spend page -> "Monthly spend cap" -> "Edit spend cap"). Marked **experimental**.
    About 10 minutes of billing delay, so small overshoot is possible.
  - Tier cap per billing account: Tier 1 = $250/month. Too high to protect a 5 USD budget.
  - Cloud Billing budgets/alerts: **not found** in the billing doc. Budgets alert but do not stop spend anyway.
- **Our plan:** set the project spend cap to 5 USD (or less) **and** keep a client-side guard: count tokens
  (25/s audio + input tokens) per call, write a running total to a file, stop at 4 USD.

## 7. Cost estimate

Assumptions: 750 clips, 2.5 s average, 40 input tokens each, **3x** for retries.
- Output tokens: 750 x 2.5 s x 25 = 46,875. With 3x: **140,625**.
- Input tokens: 750 x 40 = 30,000. With 3x: **90,000**.

| Model | Output cost | Input cost | Total, 2026 prices | Total, 2027 prices |
|---|---|---|---|---|
| `gemini-3.8-flash-tts` | 140,625 x $9/M = $1.27 | 90,000 x $0.50/M = $0.045 | **~$1.31** | ~$2.62 |
| `gemini-3.8-flash-lite-tts` | x $6/M = $0.84 | $0.045 | **~$0.89** | ~$1.78 |
| `gemini-2.5-flash-preview-tts` | x $10/M = $1.41 | $0.045 | ~$1.45 | same |
| `gemini-3.1-flash-tts-preview` | x $20/M = $2.81 | x $1/M = $0.09 | ~$2.90 | same |
| `gemini-2.5-pro-preview-tts` | x $20/M = $2.81 | $0.09 | ~$2.90 | same |

**All fit in 5 USD.** Even if clips average 5 s (double) the best pick is about $2.60 in 2026 prices.
Unknowns that could raise cost: hidden silence padding, whether the model adds "thinking" tokens (not mentioned in docs),
and voice-design calls (price unknown). The free tier could make it 0 USD but the rate limit is unknown.

## 8. Known quality problems and tips for short clips

The docs say little about failures. What the docs say (speech page):
- The `text` is a **verbatim transcript**. Stage directions in the text **may be read aloud**. Put delivery in `style`,
  and use inline tags only for sounds.
- Long persona text in `style` causes **voice drift**. Keep `style` short and the same per character. Put persona in
  Voice design instead. Do not add "keep the same timbre" lines (the page says that increases drift).
- Start by testing with an empty `style`.
- One request per line. Unary output is a WAV with a header (concatenating needs header stripping, or ask for `audio/l16`).

My tips (not from Google docs; my judgement, **untested**):
- For non-verbal sounds, a lone `<grunt>` or `<laugh>` may produce nothing or a word. Add a short real word around it
  ("Hah! <laugh>" or "<grunt> Hnh!") and test. Run 3 takes per clip, keep the best.
- Auto-trim leading and trailing silence, then add a 20-50 ms fade. Fixes padding and clipped ends.
- Add `...` or a trailing word to protect the last syllable if a line cuts off.
- Check each clip: length between 0.3 and 5 s, not silent, not much longer than expected (a long clip means it read a
  direction aloud). Reject and retry automatically.
- Normalise loudness across all clips (for example -16 LUFS), then convert to Opus/OGG for the web.
- Fix the voice and style per character in a config file, so retries stay consistent.

## 9. Local fallback: /home/cloud-desktop/zonos3-bench

- **What is there:** Zyphra **ZONOS3-Mini** (multilingual TTS with voice cloning), ggml build. Files: `bench.py`
  (CPU benchmark of the ggml server), `pause_stretch.py`, `models/zonos3-mini/gguf/*` (about 6.6 GB total),
  the `zonos3/` checkout, results in `out/` and `logs/`.
- **Licence:** the model card in `models/zonos3-mini/README.md` says `license: apache-2.0`. The runtime in `zonos3/LICENSE`
  is MIT. A web search showed the Hugging Face card (and third-party pages) say Apache 2.0, which allows commercial use.
  Bundled third-party code has its own licences (see `zonos3/NOTICE`). I read the local card and one search result,
  not the Hugging Face page itself. Verify the licence on https://huggingface.co/Zyphra/ZONOS3-Mini before release.
- **Speed (from its own logs, not re-run):** about real time (RTF 0.87-1.2) on 4 CPU cores. A 62-character line took about 6 s.
  English is supported (`en_us`). 750 clips x about 6 s = about 75 minutes of CPU time per full pass.
- **Machine:** RTX 3060 Ti, 8192 MiB. `bench.py` passes `--gpu` to the server, but the GGUF files are about 6.6 GB in total
  and I did not run anything, so GPU fit is unknown. Peak RAM in the log was 1.7 GB.
- **Usable as fallback?** **Yes, for the 20 character voices and announcer**: you give a reference voice clip, and it
  clones it, so each character can have a distinct voice. English is supported. **Doubtful for non-verbal sounds**
  (grunts, battle cries, laughs): I found no evidence it makes controlled vocalisations. Test before relying on it.
  Also the bench only tests long Slovak/Czech/English sentences, not 1-second clips. Quality on very short lines is unknown.
- Verdict: Gemini first. Zonos3 is a free, offline plan B for spoken lines. Needs reference clips of voices
  you are allowed to use (do not clone real people without consent).

## 10. Not verified (honest list)

1. TTS rate limits (RPM/RPD/TPM) for free and Tier 1: not published in the docs. Check https://aistudio.google.com/rate-limit.
2. Whether your ~10 USD AI Studio credit is spendable on TTS, and whether a "monthly spend cap" is enforceable (it is marked experimental).
3. Whether the old `generateContent` TTS shape still works on the 3.8 models.
4. Whether Gemini TTS audio carries SynthID (not confirmed either way).
5. Max input length per request (not stated).
6. Voice-design pricing and quality; 30 voices' gender; language list.
7. Whether `3.8` models are "GA" (page says "New", not GA or preview).
8. Audio quality, short-clip behaviour and non-verbal results: no audio was generated.

## Sources (all checked 2026-12-12)
- https://aistudio.google.com/docs/speech-generation (was https://ai.google.dev/gemini-api/docs/speech-generation)
- https://aistudio.google.com/docs/pricing
- https://aistudio.google.com/docs/rate-limits
- https://aistudio.google.com/docs/models
- https://aistudio.google.com/docs/terms
- https://aistudio.google.com/docs/billing
- https://deepmind.google/technologies/synthid/
- https://policies.google.com/terms/generative-ai/use-policy
- https://huggingface.co/Zyphra/ZONOS3-Mini-hf (via search), local `/home/cloud-desktop/zonos3-bench/models/zonos3-mini/README.md`
