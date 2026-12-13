# ART_BIBLE.md — Action Arcade visual identity

Status: v1. This is the standard every asset is checked against.
If an asset looks good alone but breaks a rule here, it is rejected.

## 1. Vision

**"Saturday-morning action movie, played on a CRT in an arcade."**

Chunky, loud, funny heroes in front of calm, moody stages. Heroes look like collectible toys of action
stars that never existed: big heads, big fists, tiny legs, one prop each. Stages look like painted film
sets at dusk. The mix is the identity: **toy-bright actors on a dim, cool set.**

Three words to test any asset: **bold, readable, funny.**

Visual references (for mood only, never copied): the squat, expressive heroes of run-and-gun arcade games
of the 1990s, the readable arenas of classic grid-bomb and maze games, modern "hi-bit" indie pixel art,
and VHS action-movie box art for lighting and attitude.

## 2. Format

| Thing | Value |
|---|---|
| Logical screen | **960 x 540**, shown at x2 on 1080p and x4 on 4K |
| Pixel density | **One density everywhere.** Never scale art by a non-integer factor |
| Scaling | Nearest neighbour only. No blur, no rotation of sprites except short FX and KO spins |
| Character cell | **96 x 96** px, transparent, facing **right** |
| Character size | Standing height **52-60 px** from feet to top of head (props and hats may go higher) |
| Feet anchor | Feet centre at **(48, 88)** in the cell. 8 px under the feet stay empty for shadows |
| Proportions | About **2.5 heads tall**. Head 20-24 px. Wide torso, big hands, short legs |
| Portrait | **160 x 160** px bust, transparent or flat backdrop, same palette and outline |
| Icon | **48 x 48** px head crop from the portrait |
| Grid tiles | **48 x 48** px (Bomb Squad, Maze Mayhem). Small props 24 or 48 px |
| Background plate | **960 x 540** px per layer, up to 3 parallax layers |
| Game preview | **480 x 270** px illustration per game |
| File format | PNG, 8-bit RGBA, no premultiplied alpha, sRGB. Atlases use Phaser JSON hash |

## 3. Palette

Master palette: **Resurrect 64** (by Kerrie Lake) plus one ink colour. Every final asset is quantised to
it by the pipeline. No other colours on screen, except additive glow FX.

```
ink     18141f
greys   2e222f 3e3546 625565 966c6c ab947a 694f62 7f708a 9babb2 c7dcd0 ffffff
reds    6e2727 b33831 ea4f36 f57d4a ae2334 e83b3b fb6b1d f79617 f9c22b
browns  7a3045 9e4539 cd683d e6904e fbb954
olives  4c3e24 676633 a2a947 d5e04b fbff86
greens  165a4c 239063 1ebc73 91db69 cddf6c
moss    313638 374e4a 547e64 92a984 b2ba90
teals   0b5e65 0b8a8f 0eaf9b 30e1b9 8ff8e2
blues   323353 484a77 4d65b4 4d9be6 8fd3ff
purples 45293f 6b3e75 905ea9 a884f3 eaaded
pinks   753c54 a24b6f cf657f ed8099 831c5d c32454 f04f78 f68181 fca790 fdcbb0
```

Player colours (also in `src/core/contracts.ts`):

| Player | Colour | Hex | Shape |
|---|---|---|---|
| P1 | Red | `e83b3b` | circle |
| P2 | Blue | `4d9be6` | diamond |
| P3 | Yellow | `f9c22b` | triangle |
| P4 | Green | `1ebc73` | square |

Colour is never the only signal. Players also get a **P-number tag** and their **shape**.

Reserved meanings (do not use these looks for decoration):

| Meaning | Look |
|---|---|
| Danger / hazard | `e83b3b` + `f9c22b` stripes or pulsing red-white rim, sharp shapes |
| Collectible | Bright warm centre, white 1 px sparkle, slow bob, soft `fbff86` glow ring |
| Interactive / breakable | Full saturation, ink outline, light top edge |
| Walkable surface | Lightest, flattest area of the playfield; top edges get a 2 px highlight |
| Solid obstacle | Ink outline, clear top face and darker front face |
| Decoration | No ink outline, lower contrast, never animated more than gameplay objects |

## 4. Line, shading, light

- **Outline:** every gameplay sprite has a closed **1 px ink (`18141f`) outline**. Inner lines use the
  darkest tone of the local colour, not ink. Decorations and backgrounds have **no** ink outline.
- **Light:** key light from the **top-left**. Shadows fall to the bottom-right.
- **Shading:** 3 tones per material (shadow, base, light) plus an optional 1 px specular dot.
  Shadows shift cool (toward blue/purple), lights shift warm. No soft gradients, no airbrush, no
  anti-aliased edges, no dithering on characters (light dithering is allowed on backgrounds).
- **Ground shadow:** every character and floating object gets a flat ink ellipse at 35% alpha under it.
  The engine draws it; do not paint it into sprites.

## 5. Characters

- One strong prop or costume idea each. The silhouette alone must name the hero.
- Readable face: eyes or eyewear at least 3 px tall. Mouth visible in idle.
- Keep the body mass inside the middle 56 px of the cell so all heroes share one hitbox in games 1-5.
- Poses are exaggerated: lean into runs, wind up attacks, stretch on hits.
- **No real actor likeness, no film logos, no exact film costumes.**

Frames per hero (18, names fixed in `contracts.ts`):

| Frames | Use | Pose notes |
|---|---|---|
| `idle_0-1` | idle, 3 fps | breathing: frame 1 is 1 px lower, shoulders move |
| `run_0-3` | run, 10 fps | contact, pass, contact, pass; body leans forward |
| `jump_0` | rising | knees up, arms up |
| `fall_0` | falling | legs trail, arms out |
| `attack_0-1` | basic attack, 12 fps | wind-up, then full stretch strike |
| `special_0-1` | specials, 8 fps | big telegraph pose, then release pose |
| `hurt_0` | hit reaction | bent back, eyes shut, mouth open |
| `guard_0` | block / dodge | arms or prop in front, low stance |
| `ko_0` | knocked out / defeat | flat on the ground or sitting dazed, stars are added by FX |
| `victory_0-1` | win pose, 4 fps | signature celebration, two alternating frames |
| `action_0` | throw / place / shoot | one arm forward, used in the minigames |

Timing: the engine adds squash-and-stretch, a 1 px idle bob, hit-flash (white for 2 ticks) and hit-stop.
Sprites stay simple; the engine supplies the bounce.

Colour variants: each hero ships 3 alternative palettes (costume hue swaps, skin kept). They exist so
two players can pick the same hero. They never change the silhouette.

## 6. Environments

All ten settings live in one world: the back-lot of **"Blockbuster Bay Studios"**. Each stage is a film
set. That is why a jungle, a mansion and a server room can sit side by side.

| Setting | Key colours | Signature props | Used first in |
|---|---|---|---|
| Tropical military jungle | greens, moss, warm lamp yellow | camo nets, ammo crates, rope bridges | Maze Mayhem, Action Arena |
| Neon city rooftops | blues, purples, hot pink signs | billboards, water towers, AC units | Action Arena, Bridge Brawl |
| Industrial military complex | greys, olive, hazard yellow | pipes, catwalks, target rails | Trigger Frenzy |
| Snow research station | pale blues, white, orange gear | antennae, ice blocks, snowmobiles | Bomb Squad, Maze Mayhem |
| Desert outpost | browns, sand, teal sky | watchtowers, barrels, canyon | Bridge Brawl, Trigger Frenzy |
| Ancient ruins | moss, stone grey, gold | idols, vines, torches | Maze Mayhem, Action Arena |
| Chaotic wedding mansion | pinks, cream, deep red | cake, arches, chandeliers | Chaos Crew, Action Arena |
| Futuristic computer facility | teals, dark blue, white LEDs | server racks, cables, screens | Bomb Squad, Action Arena |
| Underground bunker | browns, grey, red alarm light | blast doors, sandbags, bunk beds | Bomb Squad |
| Action-movie city street | warm dusk orange, greys | wrecked cars, hydrants, neon diner | Chaos Crew, Trigger Frenzy |

Rules for every stage:

1. **Three depth bands.** Far (sky, skyline), mid (set dressing), play layer.
2. **Atmospheric perspective.** Far and mid layers are pushed toward the stage's fog colour: contrast
   and saturation drop with distance. The pipeline does this (`--depth far|mid`). Target: background
   value range no wider than 35% of full range, saturation at most 60% of the play layer.
3. **Quiet where play happens.** No high-contrast detail directly behind the play area. Detail goes to
   the edges and corners.
4. **Edges are sacred.** Platform tops, path borders and wall bases always have a clear 2 px light edge
   and an ink line. A player must see where to stand without thinking.
5. **Unique props per stage.** No recolours of the same level.
6. **Slow life.** Each stage has 2-3 subtle loops (blinking light, swaying leaf, drifting snow). They
   are slower and dimmer than any gameplay animation.

## 7. Visual hierarchy

Checked on every screenshot, in this order of brightness, saturation and motion:

1. Players and immediate threats (ink outline, full saturation, player tag, biggest motion).
2. Collectibles, objectives, interactive objects (outline, sparkle or bob).
3. Walkable paths, platforms, collision borders (flat, clear edges).
4. Decoration (no outline, low contrast).
5. Distant background (fogged, nearly still).

Player identification kit (drawn by `src/core/ui/PlayerTag`): P-number tag in player colour with ink
border above the head, player shape icon, coloured ground ring, and a 1 px player-colour rim on the
ground shadow. Off-screen or hidden players get an edge arrow with the same tag.

## 8. FX and particles

- Shapes are hard-edged pixels: squares, plus signs, short streaks. 2-6 colours each, from the palette.
- Hit sparks: white core, yellow, orange. 6-10 particles, 120-200 ms.
- Dust: 3-5 puffs on land, turn and dash, `c7dcd0` then `9babb2`.
- Explosions: white flash 2 ticks, then `fbff86` -> `f79617` -> `ea4f36` -> smoke `625565`; ring expands
  on the grid so the danger area is exact.
- FX must not hide players. Big FX fade within 400 ms and are drawn **under** player tags.
- Screen shake: max 6 px, max 250 ms, scaled by the Screen Shake setting (0-100%).
- Flashes: full-screen white is limited to 2 ticks at 60% alpha and is removed by "Reduce Flashing".
- "Reduced Motion" removes shake, parallax drift and big zooms, and halves particle counts.

## 9. Camera

- Fixed camera in all games. Everything that matters stays on screen.
- Action Arena also uses a fixed 1.0 camera (a smooth zoom would break the pixel grid). Blast zones
  sit outside the frame, and edge arrows show heroes who are off screen.
- Scene changes use a 250 ms iris or wipe in the stage's ink colour.

## 10. Typography and UI

| Role | Font | Use |
|---|---|---|
| Display | pixel display font, bitmap, 2 sizes | titles, countdown, "KO!" |
| Body | pixel sans, bitmap | menus, descriptions, HUD numbers |
| Small | 8 px pixel font, bitmap | button hints, tags |

- All fonts are open-licensed pixel fonts baked to **bitmap fonts** (crisp, no anti-aliasing).
- Minimum text height on screen: 8 logical px for tags, 12 px for anything a player must read at TV
  distance. Body text is `ffffff` or `c7dcd0` on dark panels with an ink drop shadow.
- Panels: `2e222f` fill, 2 px `3e3546` inner border, 1 px ink outer border, 45-degree cut corners.
- Focus: 2 px `fbff86` frame that pulses, plus an arrow marker. Focus is never colour only.
- Button hints: round glyphs with letters (A, B, X, Y) for pads and key caps for keyboards. Xbox colours
  are not used, so PlayStation and generic pads are not confused; the Controls screen maps names.
- Icons: 16 px, 1 px ink outline, 2-3 colours.

## 11. Naming and export

```
public/assets/characters/<id>.png|.json      atlas, 18 frames
public/assets/characters/<id>_v1..v3.png     palette variants (same json)
public/assets/portraits/<id>.png             160x160
public/assets/icons/<id>.png                 48x48
public/assets/env/<stage>/<layer>.png        far.png, mid.png, play.png ...
public/assets/games/<game-id>/<name>.png     game specific sprites and atlases
public/assets/ui/<name>.png                  UI art, previews, logo
public/assets/fonts/<name>.png|.xml          bitmap fonts
public/assets/audio/voice/<id>/<event>_<n>.ogg
art_src/raw/<area>/<name>.png                untouched generator output (kept for provenance)
art_src/prompts/<area>.md                    the prompts used
```

Ids are lower snake_case. Every shipped file has a row in `ASSET_MANIFEST.json` (source, tool, prompt
file, licence).

## 12. AI generation rules

- Generate on a flat **`#00ff00` green** or **`#ff00ff` magenta** background, whichever the subject
  does not contain. No ground, no cast shadow, no text, no frame, no watermark.
- Always attach the approved **style reference sheet** (`art_src/style/style_ref.png`) and, for a
  hero, that hero's approved design sheet, so later sheets match.
- One hero per sheet. Poses in a clean grid with wide gaps. Same scale and same feet line in every cell.
- Prompt template lives in `art_src/prompts/`. Reuse it. Change only the subject block.
- Batches are small (one hero, one stage). Each batch is reviewed on a contact sheet at x1 and x2,
  and in a gameplay mock-up, before the next batch starts.
- A result is rejected if: proportions drift, the outline is missing or soft, the face is unreadable at
  x1, it does not survive palette quantisation, or it resembles a real actor or a film costume.

## 13. Pipeline (tools/)

1. `raw` PNG saved to `art_src/raw/…`.
2. Background removed by chroma key (with de-spill and 1 px edge clean-up).
3. Poses split by connected components and matched to the frame order.
4. Each pose scaled with one common factor per hero so the standing height is 56 px, then snapped to
   the pixel grid (down-sample by area, then quantise; never bilinear up-scale).
5. Quantised to the master palette. Outline pass forces a closed 1 px ink outline.
6. Aligned: feet centre to (48, 88). Packed to an atlas. Variants made by palette remap.
7. Contact sheet written to `art_src/review/…` for human or agent review.
8. `ASSET_MANIFEST.json` updated.

## 14. Accessibility

- Works in greyscale: player tags differ by number and shape; hazards differ by pattern and motion.
- Checked under protanopia, deuteranopia and tritanopia simulation (`tools/vision_check.py`).
- No information by colour alone. No flashing above 3 Hz. Settings: screen shake, flashes, reduced
  motion, subtitles, high-contrast player tags (thicker rim and larger tag).
- Text contrast at least 4.5:1 against its panel.

## 15. Visual QA checklist (run on real screenshots)

- [ ] Can you find each player in under one second?
- [ ] Is every walkable surface obvious? Every hazard? Every collectible?
- [ ] Does anything in the background look like it can be picked up or stood on?
- [ ] Is the scene still clear at 480x270 (half size) and in greyscale?
- [ ] Do four players plus peak FX still read?
- [ ] One pixel density? No blurry or half-pixel sprites?
- [ ] Does it look like the same game as the other five?
