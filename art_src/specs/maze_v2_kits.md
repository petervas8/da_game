# Maze Mayhem v2 · 32 px floor plans

`B` is one of `nakatomato`, `doomas_manor`, `nostromop`, `incontinental`, `tropic_blunder`.
All new files live in `public/assets/games/maze-mayhem/`. Keep the full texture key as
the file stem, including `mz2_`. An atlas has a PNG and a Phaser JSON hash. The pen is
a single PNG. All frames are 32×32 unless listed below. Draw at 1× from the top left
of the footprint. Put floor beneath all overlays.

| Texture key | Type | Exact frames | Placement |
|---|---|---|---|
| `mz2_B_floor` | atlas | `floor_0`, `floor_1`, `floor_2`, `floor_3` | Opaque. Use 0 as the main floor, 1 for wear, 2 for a second room finish, 3 as an accent. |
| `mz2_B_wall` | atlas | `wall_0` through `wall_15` | Solid. Decimal mask, no zero padding. |
| `mz2_B_furn` | atlas | 12 per building, below | Solid over the whole footprint. Draw once, at its first cell. |
| `mz2_B_door` | atlas | `ns`, `ew` | Passable. Name is the direction of travel. Use `ns` in a horizontal wall, `ew` in a vertical wall. |
| `mz2_B_exit` | atlas | `closed`, `open` | Upright gate, red lock or green open passage. Draw direction arrow separately. |
| `mz2_B_pen` | image | none | Opaque start pad. Add player markings and pen gates in the scene. |
| `mz2_B_trick` | atlas | per building, below | Overlay on floor. |

For a wall cell, add **1 north, 2 east, 4 south, 8 west** for each adjacent wall.
Ignore diagonals, out-of-bounds, furniture, doors, exits and tricks. An isolated post
is `wall_0`, a horizontal run is `wall_10`, a vertical run is `wall_5` and a cross
is `wall_15`. Never rotate wall art. The front face is on the south side.

## Furniture and tricks

| B | 32×32 furniture | 64×32 furniture | 32×64 furniture | Trick frame |
|---|---|---|---|---|
| `nakatomato` | `copier`, `tree`, `mail`, `server`, `planter`, `gifts`, `ac_unit`, `chair` | `cubicle`, `sofa`, `reception` | `car` | `vent` |
| `doomas_manor` | `barrel`, `cake`, `candles`, `trophy`, `stove`, `armchair`, `clock`, `trunk` | `piano`, `banquet`, `books` | `bed` | `bookcase` |
| `nostromop` | `cargo`, `reactor`, `medkit`, `locker`, `fan`, `pipes`, `cat`, `seat` | `console`, `mess_table`, `bunk` | `cryo_pod` | `slime` |
| `incontinental` | `bell_cart`, `puppy`, `speaker`, `washer`, `palm`, `safe`, `mannequin`, `armchair` | `coin_counter`, `bar`, `sofa` | `bath` | `coin` |
| `tropic_blunder` | `camera`, `light`, `palm`, `idol`, `chair`, `drums`, `fern`, `speaker` | `sandbags`, `buffet`, `mixer` | `canoe` | `smoke` |

`smoke` is a floor fogger. The game controls the effect. The Tropic Blunder trick atlas
also has `cart_full`, `cart_empty` and `crate` (32×32) for the new set.

## Existing mini images

These are individual PNGs in the same folder. Strip **only** the leading `mm_` for
the file name. `P` is any of the first four buildings. Braces denote alternatives.

| Key | Size | Use |
|---|---|---|
| `mm_bulldog_mini_{0,1}`, `mm_ambusher_mini_{0,1}` | 32×37 | Walking guards |
| `mm_hawk_mini_{0,1}`, `mm_hawk_lock_mini_{0,1}` | 32×37 | Drone, normal and locked |
| `mm_box_p{1,2,3,4}_mini` | 32×32 | Worn disguises |
| `mm_cart_full_P_mini`, `mm_cart_empty_P_mini`, `mm_crate_P_mini` | 32×32 | Donut carts and pushable crates |

The air horn and pickup icons are scene-painted. There are no mini PNGs for them.

## Rebuild and review

Run these commands at the repo root. The first prepares all five sets and calls
the standard asset pipeline. The second checks the shipped files. The last reads
the shipped atlases, checks doors, overlaps and reachability, then writes five
928×480 layout studies to `art_src/review/maze_v2/`. These are art previews.
The game supplies its own floor plans, stamps and player tags.

```bash
flock art_src/.pipeline.lock python3 art_src/specs/mz2_kits.py
flock art_src/.pipeline.lock python3 tools/asset_pipeline.py --check art_src/specs/assets/mz2_*.json
flock art_src/.pipeline.lock python3 art_src/specs/mz2_review.py
```

To rebuild only the packed files from existing masters use
`flock art_src/.pipeline.lock python3 tools/asset_pipeline.py art_src/specs/assets/mz2_*.json`.
See [generation prompts](../prompts/mz2_kits.md) for the source sheets.
