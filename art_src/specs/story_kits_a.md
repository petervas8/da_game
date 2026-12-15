# Story art set A

## Chaos Crew guests

Load the `guests` and `guest_sash` atlases from `public/assets/games/chaos-crew/`.
Both use 64×64 cells with feet at (32, 56). For each of `waiter`, `granny`, `dj`, `flower_kid` and `dog`, prefix the suffixes below with the type and an underscore.

| Texture key | Frames | Suffixes | Use |
|---|---|---|---|
| `guests` | 115 | `walk_0..3`, `run_0..3`, `dance_0..7`, `conga_0..3`, `dazed_0..1`, `pose_0` | Free guests dance, followers share the conga step |
| `guest_sash` | 20 | `sash_0..3` | Tint and mirror with the matching conga frame. See [badge offsets](../../src/games/chaos-crew/ART_STATUS.md#guest-frames-for-update-2). |

## How to load the story art

Paths below start in `public/assets/`. An image is a single PNG. An atlas is a PNG and JSON with matching stems.
Use `P` for `nakatomato` or `doomas_manor` in the patterns below. Both share the same naming rules.

### Maze Mayhem · both places

One image per key in `games/maze-mayhem/`. Remove `mm_` for the file name. Keep the maze board, stamp and pen art dynamic.

| Texture key | Size | Frames | Use |
|---|---|---|---|
| `mm_bg_P` | 960×540 | 1 | Night skyline or moonlit manor behind the board |
| `mm_cart_full_P`, `mm_cart_empty_P` | 48×48 | 1 each | Donut cart before and after a pickup |
| `mm_crate_P` | 48×48 | 1 | Pushable tomato crate or wedding chest |
| `mm_gate_P_{up,right,down,left}_{0..4}` | 48×48 | 20 | Elevator or secret bookcase exit, locked through open |
| `mm_vent_nakatomato`, `mm_cubicle_nakatomato`, `mm_glass_nakatomato`, `mm_elevator_nakatomato` | 48×48 | 1 each | Floor vent, desk, glass wall and elevator |
| `mm_bookcase_doomas_manor`, `mm_dumbwaiter_doomas_manor`, `mm_goat_doomas_manor`, `mm_portrait_doomas_manor` | 48×48 | 1 each | Hidden door, lift, goat and portrait |

### Bomb Squad · Nakatomato

Files live in `games/bomb-squad/`. Remove `bs_` from the key for the file name.

| Texture key | Size | Frames | Use |
|---|---|---|---|
| `bs_bg_nakatomato_far`, `bs_bg_nakatomato_mid` | 960×540 | 1 each | Skyline, transparent office windows |
| `bs_tiles_nakatomato` | 48×48 | 17 | `floor_a`, `floor_b`, `floor_c`, `floor_spawn`, `wall_border`, `pillar`, `crate`, `crate_burn_0..3`, `pad_0..3`, `elevator`, `vent`. The crate is breakable glass. Pads are lift stops. |

### Chaos Crew · both places

Files live in `games/chaos-crew/`. Use the texture key as the file name. All obstacle frames are single poses. Anchors below are measured from the top left.

| Texture key | Frame | Size | Suggested footprint and anchor |
|---|---|---|---|
| `floor_P` | image | 960×540 | Empty dance floor under the guests |
| `obs_nakatomato` | `obs_tree` | 96×112 | radius 44 at (48, 68) |
| `obs_nakatomato` | `obs_copier` | 56×64 | 48×40 at (28, 44) |
| `obs_nakatomato` | `obs_cubicle` | 64×56 | 64×28 at (32, 42) |
| `obs_nakatomato` | `obs_gifts` | 40×52 | radius 18 at (20, 32) |
| `obs_doomas_manor` | `obs_cake` | 96×112 | radius 44 at (48, 68) |
| `obs_doomas_manor` | `obs_candles` | 56×64 | radius 24 at (28, 36) |
| `obs_doomas_manor` | `obs_bookcase` | 64×56 | 64×28 at (32, 42) |
| `obs_doomas_manor` | `obs_goat` | 56×56 | 48×32 at (28, 40) |

### Trigger Frenzy · both places

Each key is an image at `env/P/<layer>.png`.

| Texture key | Size | Frames | Use |
|---|---|---|---|
| `tf_bg_P_far`, `tf_bg_P_mid` | 960×540 | 1 each | Distant view and open window surrounds |
| `tf_bg_P_play` | 960×540 | 1 | Transparent rails under target rows at y 132, 170, 262, 300, 376. Catwalk at 237 and middle ledge at 356. Each map has its own pop-up slots. |
| `tf_bg_P_front` | 960×120 | 1 | Place at y 420 for the counter at 462. Uses the scene's actual `FRONT_Y` and `FRONT_H`. |

### Bridge Brawl · Nakatomato

Files live in `games/bridge-brawl/` except for the shared fallback. Remove `bb_` from the key for the file name.

| Texture key | Size | Frames | Use |
|---|---|---|---|
| `bb_bg_nakatomato_far`, `bb_bg_nakatomato_mid` | 960×540 | 1 each | Skyline and roof gap |
| `bb_env_nakatomato_far` | 960×540 | 1 | Fallback skyline from `env/nakatomato/far.png` |
| `bb_floor_nakatomato` | 960×460 | 1 | Transparent field rails and goal pits at y 80 |
| `bb_strip_nakatomato_bg` | 960×80 | 1 | Skyline behind racers |
| `bb_strip_nakatomato` | atlas | 3 | `strip_nakatomato_ledge` 36×8, `strip_nakatomato_ledge_end` 12×16, `strip_nakatomato_rock` 48×24. Load separately for this map. |

### Action Arena · Le Doomas Manor

| Texture key | Size | Frames | Use |
|---|---|---|---|
| `arena_bg_doomas_manor_far`, `arena_bg_doomas_manor_mid` | 960×540 | 1 each | Shared `env/doomas_manor/far.png` and `mid.png` behind fighters |
| `arena_doomas_manor_floor` | 860×140 | 1 | Solid lower hall |
| `arena_doomas_manor_step` | 150×10 | 1 | Stair platforms |
| `arena_doomas_manor_lift` | 100×12 | 1 | Moving dumbwaiter platform |
| `arena_doomas_manor_chandelier` | 120×12 | 1 | Hanging platform |

Platform images use the key as the file name in `games/action-arena/`.

### Shared props

Each place has an optional atlas at `env/P/props.png` and `env/P/props.json`.
Use `story_P` as its texture key if a game needs to place props separately. Each frame is a single 48×48 pose.

| Texture key | Frames | Names | Use |
|---|---|---|---|
| `story_nakatomato` | 10 | `vent`, `tree`, `copier`, `cubicle`, `glass`, `elevator`, `tomato`, `gifts`, `ac_unit`, `helipad` | Office party, tomato sign and rooftop props |
| `story_doomas_manor` | 9 | `bookcase`, `cake`, `candles`, `goat`, `dumbwaiter`, `portrait`, `trophy`, `chandelier`, `hideout` | Wedding and trophy room props. The hideout has eyes peeking out of curtains. |
