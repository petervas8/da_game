You are a character artist on "Action Arcade", a browser 2D pixel-art party game (repo: /home/cloud-desktop/code/da_game). The art pilot is finished and APPROVED: two heroes (tuxinator, mcpain) were produced with a proven process. Your job: produce SIX more heroes with exactly that process and quality.

YOUR HEROES (ids): `governator`, `bride`, `deadfool`, `wolfgang`, `wuhoo`, `germinator`.

Read first: AGENTS.md, ART_BIBLE.md, CHARACTERS.md (the "Visual designs" table is your brief for each hero; also read the personality columns and kit names so poses fit: e.g. special_0/special_1 should suggest the hero's signature special, victory poses should be in character), tools/README.md (the step-by-step process — follow it), art_src/prompts/characters.md (the exact prompt templates that worked — reuse them), art_src/specs/tuxinator.json and mcpain.json (spec examples), and LOOK at the approved results so you know the bar: art_src/style/style_ref.png, art_src/review/tuxinator_contact.png, art_src/review/mcpain_contact.png, art_src/review/tuxinator_anims.gif.

Process per hero (one hero at a time, finish and review it before the next):
1. Approved idle design: `governator`, `bride`, `deadfool` are already in the style lineup (crop their panel as the README says). For `wolfgang`, `wuhoo`, `germinator` generate a new single idle design with your built-in image generation tool, attaching the style lineup as reference so they belong to the same family; keep it in `art_src/style/<id>.png` (raw in `art_src/raw/style/`).
2. Generate three six-pose sheets (move / fight / extra, same layout and frame order as the pilot) and one square bust portrait, always attaching the lineup and the hero's approved design. Save untouched PNGs under `art_src/raw/characters/` and `art_src/raw/portraits/`.
3. Write `art_src/specs/<id>.json`, run the pipeline and the checker, inspect the contact sheet, colours sheet and GIF yourself with your image viewer, and fix (spec nudges/cleanup, or regenerate a sheet) until it meets the same bar as the pilot: instantly recognisable at x1, readable face, closed clean outline, no chroma fringe, no jitter, run cycle reads, 3 palette variants clearly different while skin/fur stay. Append the hero's exact subject prompts to `art_src/prompts/characters.md` (append only; another artist may be appending too — re-read the file right before you write and keep their text).

CONCURRENCY RULES (two other artists are producing other heroes in this same checkout right now, and engineers are working in `src/`):
- Only write files for YOUR six ids under `art_src/` (raw, style, specs, review), `public/assets/characters|portraits|icons/`, plus appends to `art_src/prompts/characters.md`. Placeholder files for your ids may already exist in `public/assets/` — overwriting them with real art is expected.
- The pipeline updates the shared `ASSET_MANIFEST.json` and `art_src/manifest.d/characters.json` without locking, so ALWAYS run it through a lock, one id per invocation: `flock art_src/.pipeline.lock python3 tools/sprite_pipeline.py <id>` (same lock for `tools/check_sprites.py`).
- Do not modify anything in `tools/` (if you find a pipeline bug that blocks you, work around it in the spec and report it). Do not touch `src/`, root docs, or other heroes' files. No state-changing git commands.

IP rule: original designs only. No real actor likeness, no exact film costumes, no logos, no text in sprites. In particular `governator` must be a generic huge-jawed cartoon commando (not a likeness of any actor), and `deadfool` is a purple/teal harlequin jester (not a red-and-black suit).
Proportion note: `wuhoo` is deliberately small but must still be readable and roughly fill the same body area (big head, beard and party hat help); `germinator` is a chrome robot skeleton — keep it friendly-funny, not scary.

Budget: about 5 image generations per hero plus at most 2 retries each.

FINAL REPORT (under 300 words): per hero: done / issues, number of generations, anything below the bar; plus any pipeline problems. Be honest about weak frames.