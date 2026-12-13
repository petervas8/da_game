# Voice pre-flight (Gemini TTS)

Checked: **2026-12-12**, with the project key from `.env` and the official docs.
No audio was generated. **Estimated spend: 0.00 USD.**

## Result: blocked by billing

The first TTS request (`gemini-3.8-flash-lite-tts`, one short line) came back:

> HTTP 402 — "Your prepayment credits are depleted. Please go to AI Studio … to manage your project and billing."

The old `generateContent` TTS shape gives the same 402. Free calls (list models, list voices,
`countTokens`) still work.

The billing doc explains it: when a Prepay balance hits $0, **all keys on all projects linked to that
billing account stop** with HTTP 402 until credit is added. So the free tier does not apply to this key either.

**Does the owner's prepaid credit apply?** The API cannot show balances or credits. All it says is that the
balance on the billing account linked to this key's project is **$0 right now**. Possible causes: the credit
was never added, it sits on another billing account or project, or it is a promo credit (the docs say promo
credit on a Prepay account only works after you add your own funds). Check https://aistudio.google.com/spend
and https://aistudio.google.com/billing.

The guard recorded the refused call at 0 USD (`art_src/voice/spend_ledger.json`).

## Models available to this key (GET /v1beta/models)

| Model | Methods | Token limits (in / out) |
|---|---|---|
| `gemini-3.8-flash-tts` | generateContent, countTokens, batchGenerateContent | 8192 / 16384 |
| `gemini-3.8-flash-lite-tts` | same | 8192 / 16384 |
| `gemini-3.1-flash-tts-preview` | same | 8192 / 16384 |
| `gemini-2.5-flash-preview-tts`, `gemini-2.5-pro-preview-tts` | (old) | 8192 / 16384 |

Both expected models exist. The Interactions endpoint is not listed under model methods (it is a separate
endpoint), so the list cannot confirm it. It did reach billing (it returned 402, not 404), so the request
shape was accepted at least that far.

## Prices used by the guard (re-read on the pricing page, 2026-12-12; paid tier, per 1M tokens)

| Model | Input (text) | Output (audio) | Use |
|---|---|---|---|
| `gemini-3.8-flash-tts` | $0.50 (from 2027-01-01: $1.00) | $9.00 (from 2027-01-01: $18.00) | voices |
| `gemini-3.8-flash-lite-tts` | $0.50 (2027: $1.00) | $6.00 (2027: $12.00) | voices (default) |
| `gemini-3.5-flash-lite` | $0.30 (text/audio) | $2.50 (incl. thinking) | transcription check |

"Audio tokens correspond to 25 tokens per second of audio" — confirmed on the page. These match
`docs/research/TTS_RESEARCH.md`. The guard switches to the 2027 prices by date.

The guard reserves the **true worst case** before each call: the model's 16,384-token output limit
(about $0.10 on lite, $0.15 on standard). Then it settles to the real usage. Calls run one at a time,
so that big reservation only ever holds one slot.

## Request shape (speech docs, re-read 2026-12-12)

Same as the research doc: `POST /v1beta/interactions`, `speech_config` is an **array** `[{"voice": "Kore"}]`
for one speaker, style in `annotations[{type: speech_metadata, style}]`, audio in
`steps[].content[type=audio].data`. The docs give **no seed or temperature** for TTS. The tool tries
`generation_config.seed` on QC retries and drops it if the API rejects it (not yet tested).
**Usage metadata location in the response is undocumented.** The tool looks for `usage`; if missing it
falls back to 25 tokens/s + an input estimate, as asked.

## Voices (GET /v1beta/voices — free, and new information)

The voice list API returns **gender and pitch for every voice**, including the 30 named ones. The research
doc said the docs give no gender; the API does. Saved in `art_src/voice/voice_meta.json`. Highlights:

- Female: Zephyr, Kore, Leda, Aoede, Callirrhoe, Autonoe, Despina, Erinome, Laomedeia, Achernar,
  **Gacrux**, Vindemiatrix, Sulafat. Neutral: Pulcherrima. All others male.
- About 870 extra voices with real accents: British (Winchester), Glasgow, Sydney, Dublin and more.
- So several lead-picked candidates are the wrong gender. See `casting.md`.

## Commercial use and terms (re-checked on https://aistudio.google.com/docs/terms)

Re-verified verbatim today:
- "Google won't claim ownership over that content." You are responsible for its use.
- The services are "for professional or business purposes, not for consumer use."
- "You may use only Paid Services when making API Clients available to users." We ship static audio files,
  not an API client, so this should not apply. Not a lawyer.
- Unpaid Services (free tier): Google may use prompts and responses to improve products.

Not re-verified today (taken from TTS_RESEARCH.md section 5): the Prohibited Use Policy (do not present the
voices as human, do not impersonate), SynthID status of TTS audio (unknown), API Terms at
developers.google.com/terms. Keep the "AI voices" credit line (VOICE_BIBLE.md section 9).

## Cost estimate for the whole job

From `tools/tts_generate.py --dry-run` (expected length per line + 0.6 s padding, 25 tokens/s):

| Step | Requests | Lite | Standard |
|---|---|---|---|
| Model comparison (6 lines × 2 models) | 12 | ~0.005 | |
| Auditions (63 + 8 extra voices) | 71 | ~0.03 | ~0.04 |
| Non-verbal test | ~4 | <0.01 | |
| Full run, 740 lines | 740 | ~0.30 | ~0.45 |
| QC retries (~30 %) | | ~0.09 | ~0.14 |
| Transcription check on auditions (~80 clips) | 80 | ~0.01 | |
| **Total** | | **~0.45 USD** | **~0.65 USD** |

Well under the 4.00 USD cap, even at 2027 prices (about double).
