import type { LadderLevel } from '@/core/contracts';
import type { ChaserId, MazeTheme } from '../sim/types';

/**
 * The 40-level Maze Mayhem ladder: 5 buildings x 8 floors (UPDATE_3 section C). Pure data.
 *
 * Ramp: L1 nobody chasing, no tools. Then one slow guard, the tools one by one, each building's
 * trick (vents, bookcase doors, slime, coin floor, smoke machines), the second guard (10), the drone
 * (14), then faster chasers. Each level adds one thing; the intro line says what. Ids `maze_01..40`
 * are saved by the progress store: keep them stable.
 */
export interface MazeLevelDef {
  /** Stable id ('maze_12'). */
  id: string;
  name: string;
  /** The building this floor is in. Same as the floor's own theme. */
  location: MazeTheme;
  stars: 1 | 2 | 3 | 4 | 5;
  intro: string;
  /** Floor id in FLOORS. */
  maze: string;
  /** Who chases, in release order. */
  chasers: ChaserId[];
  /** Added to every chaser's speed, as a share of hero speed (difficulty still applies on top). */
  speed: number;
}

const B: ChaserId = 'bulldog';
const A: ChaserId = 'ambusher';
const H: ChaserId = 'hawkeye';
const ALL: ChaserId[] = [B, A, H];

/**
 * Late levels speed up a little each step: -0.19 at level 15 up to -0.03 at level 40. The v2 floors
 * are about twice the old mazes, so a hero is exposed twice as long: chasers stay a bit slower.
 */
const late = (n: number): number => Math.round((-0.19 + (0.16 * (n - 15)) / 25) * 1000) / 1000;

type Row = [floor: string, name: string, place: MazeTheme, stars: 1 | 2 | 3 | 4 | 5, chasers: ChaserId[], speed: number, intro: string];

const N: MazeTheme = 'nakatomato';
const M: MazeTheme = 'doomas_manor';
const S: MazeTheme = 'nostromop';
const I: MazeTheme = 'incontinental';
const T: MazeTheme = 'tropic_blunder';

const ROWS: readonly Row[] = [
  ['f01_parking_garage', 'Parking Garage', N, 1, [], 0, 'Walk every path to stamp it. Then the exit opens.'],
  ['f02_lobby', 'Lobby', N, 1, [B], -0.3, 'A guard! He is slow. Stay out of his reach.'],
  ['f03_mail_room', 'Mail Room', N, 1, [B], -0.29, 'Grab the box: guards walk right past you.'],
  ['f04_cubicle_farm', 'Cubicle Farm', N, 2, [B], -0.28, 'Air vents: crawl in, pop out of the other one.'],
  ['f05_server_room', 'Server Room', N, 2, [B], -0.27, 'Run over the donut cart: guards stop to eat.'],
  ['f06_christmas_party', 'Christmas Party', N, 2, [B], -0.26, 'Carry the air horn. Touch a guard to scare him off.'],
  ['f07_executive_suite', 'Executive Suite', N, 2, [B], -0.25, 'Push a crate to block the guard.'],
  ['f08_roof_helipad', 'Roof Helipad', N, 2, [B], -0.24, 'Two pairs of vents. The guard is quicker now.'],
  ['f09_wine_cellar', 'Wine Cellar', M, 2, [B], -0.23, 'Secret bookcases: you slip through, guards cannot.'],
  ['f10_kitchen', 'Kitchen', M, 3, [B, A], -0.22, 'A second guard. He cuts you off ahead.'],
  ['f11_servants_passage', "Servants' Passage", M, 3, [B, A], -0.215, 'Narrow halls and three bookcases.'],
  ['f12_ballroom', 'Ballroom', M, 3, [B, A], -0.21, 'Two donut carts. Keep the guards fed.'],
  ['f13_library', 'Library', M, 3, [B, A], -0.205, 'Shelves everywhere. Split the guards up.'],
  ['f14_trophy_room', 'Trophy Room', M, 3, ALL, -0.2, 'Hawk-Eye the drone flies over walls. Keep moving.'],
  ['f15_bridal_suite', 'Bridal Suite', M, 3, ALL, late(15), 'Two boxes. Hide when the drone locks on.'],
  ['f16_attic', 'Attic', M, 3, ALL, late(16), 'Two air horns in the clutter.'],
  ['f17_cargo_bay', 'Cargo Bay', S, 3, ALL, late(17), 'Green slime slows everyone down. Guards too.'],
  ['f18_mess_hall', 'Mess Hall', S, 3, ALL, late(18), 'Slime by the tables. Chasers are faster.'],
  ['f19_med_bay', 'Med Bay', S, 4, ALL, late(19), 'Slime in the lab. Lure them in.'],
  ['f20_crew_quarters', 'Crew Quarters', S, 4, ALL, late(20), 'Two crates and a slimy hallway.'],
  ['f21_engine_room', 'Engine Room', S, 4, ALL, late(21), 'Big machines, slime on the left.'],
  ['f22_crawl_vents', 'Crawl Vents', S, 4, ALL, late(22), 'A tight maze of pipes. Faster chasers.'],
  ['f23_cryo_deck', 'Cryo Deck', S, 4, ALL, late(23), 'Two slime rooms, two carts.'],
  ['f24_bridge', 'Bridge', S, 4, ALL, late(24), 'The last ship floor. Two boxes.'],
  ['f25_marble_lobby', 'Marble Lobby', I, 4, ALL, late(25), 'Gold coin floor: no catching on hotel ground.'],
  ['f26_coin_counter', 'Coin Counter', I, 4, ALL, late(26), 'Catch your breath on the coins.'],
  ['f27_bar', 'Bar', I, 4, ALL, late(27), 'Two carts at the bar. Faster chasers.'],
  ['f28_laundry', 'Laundry', I, 4, ALL, late(28), 'Two crates between the washers.'],
  ['f29_bathhouse', 'Bathhouse', I, 4, ALL, late(29), 'Two boxes among the tubs.'],
  ['f30_nightclub', 'Nightclub', I, 4, ALL, late(30), 'Only two coin patches. Choose your moment.'],
  ['f31_tailors', "Tailor's", I, 5, ALL, late(31), 'Expert floors from here on.'],
  ['f32_penthouse', 'Penthouse', I, 5, ALL, late(32), 'Two horns, two boxes, fast chasers.'],
  ['f33_base_camp', 'Base Camp', T, 5, ALL, late(33), 'Smoke hides you from chasers. Bumps still count.'],
  ['f34_prop_tent', 'Prop Tent', T, 5, ALL, late(34), 'Two crates in the prop tent.'],
  ['f35_river_set', 'River Set', T, 5, ALL, late(35), 'Canoes everywhere. Faster chasers.'],
  ['f36_village_set', 'Village Set', T, 5, ALL, late(36), 'Three smoke machines. Time your runs.'],
  ['f37_temple_set', 'Temple Set', T, 5, ALL, late(37), 'Two horns, two crates.'],
  ['f38_chopper_pad', 'Chopper Pad', T, 5, ALL, late(38), 'Sandbags and smoke. Faster chasers.'],
  ['f39_effects_range', 'Effects Range', T, 5, ALL, late(39), 'Almost there. Everything at once.'],
  ['f40_wrap_party', 'Wrap Party', T, 5, ALL, late(40), 'The last level. Fastest chasers. Good luck!'],
];

export const MAZE_LEVELS: readonly MazeLevelDef[] = ROWS.map(([maze, name, location, stars, chasers, speed, intro], i) => ({
  id: `maze_${String(i + 1).padStart(2, '0')}`, name, location, stars, intro, maze, chasers, speed,
}));

/** The ladder as the core menus see it (`def.ladder`). */
export const MAZE_LADDER: readonly LadderLevel[] = MAZE_LEVELS.map((l) => ({
  id: l.id,
  name: l.name,
  location: l.location,
  stars: l.stars,
  intro: l.intro,
}));
