import { GAME_H, GAME_W } from '@/core/contracts';
import { LANES, THEMES, THEME_IDS, spotRadius, type ThemeDef } from './themes';
import { TUNING } from './tuning';
import { LADDER, LEVEL_SPECS } from './ladder';
import { CRITTER_SUBS, FRIENDLY_SUBS, STREAM_KINDS, WAVES, type WaveDef } from './waves';

/** Every function returns a list of problems. An empty list means the data is fine. */

const HUD_TOP = 60;
const HUD_BOTTOM = 482;

export function validateTheme(t: ThemeDef): string[] {
  const bad: string[] = [];
  const tag = (m: string): void => { bad.push(`${t.id}: ${m}`); };

  for (const r of t.rails) {
    const band = LANES[r.lane];
    if (r.y < band.y0 || r.y > band.y1) tag(`rail ${r.id} y=${r.y} outside lane band`);
    if (r.y < HUD_TOP || r.y > HUD_BOTTOM) tag(`rail ${r.id} in HUD zone`);
    if (r.x0 < 40 || r.x1 > GAME_W - 40 || r.x0 >= r.x1) tag(`rail ${r.id} x range ${r.x0}..${r.x1} invalid`);
    const widest = 2 * TUNING.radius.discSpacing[r.lane] + 2 * TUNING.radius.disc[r.lane];
    if (r.x1 - r.x0 < widest + 20) tag(`rail ${r.id} too short for a row of 3`);
  }
  const ids = new Set<string>();
  for (const id of [...t.rails.map((r) => r.id), ...t.spots.map((s) => s.id)]) {
    if (ids.has(id)) tag(`duplicate id ${id}`);
    ids.add(id);
  }
  for (const lane of [0, 1, 2] as const) {
    if (!t.rails.some((r) => r.lane === lane)) tag(`no rail in lane ${lane}`);
    if (!t.spots.some((s) => s.lane === lane && s.use === 'critter')) tag(`no critter spot in lane ${lane}`);
  }
  if (!t.spots.some((s) => s.use === 'shelf')) tag('no shelf spots');
  if (t.drift) {
    if (t.drift.range > 40 || t.drift.speed <= 0) tag('drift range/speed out of bounds');
    for (const a of t.spots) for (const b of t.spots) {
      if (a.id >= b.id || a.lane !== b.lane || a.use !== 'critter' || b.use !== 'critter') continue;
      if (Math.abs(a.x - b.x) < 2 * t.drift.range + 2 * spotRadius(a) + 4 && Math.abs(a.y - b.y) < 10) tag(`drifting spots ${a.id} and ${b.id} can touch`);
    }
    for (const s of t.spots) if (s.use === 'critter' && (s.x - t.drift.range < 30 || s.x + t.drift.range > GAME_W - 30)) tag(`drifting spot ${s.id} reaches the edge`);
  }
  if (t.rails.length < 4) tag('fewer than 4 rails: not enough room for 4 players');
  for (const s of t.spots) {
    const band = LANES[s.lane];
    if (s.y < band.y0 || s.y > band.y1) tag(`spot ${s.id} y=${s.y} outside lane band`);
    if (s.y < HUD_TOP || s.y > HUD_BOTTOM) tag(`spot ${s.id} in HUD zone`);
    if (s.x < 30 || s.x > GAME_W - 30) tag(`spot ${s.id} too close to the edge`);
  }
  for (let i = 0; i < t.spots.length; i++) {
    for (let j = i + 1; j < t.spots.length; j++) {
      const a = t.spots[i];
      const b = t.spots[j];
      if (a.lane !== b.lane) continue;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < spotRadius(a) + spotRadius(b) + 2) tag(`spots ${a.id} and ${b.id} overlap`);
    }
  }
  if (t.counterSlots.length < 3) tag('needs at least 3 counter slots');
  t.counterSlots.forEach((c, i) => {
    if (c.x < 60 || c.x > GAME_W - 60) tag(`counter slot ${i} near the edge`);
    if (c.y + TUNING.radius.banditCounter > HUD_BOTTOM) tag(`counter slot ${i} reaches into the HUD zone`);
    t.counterSlots.slice(i + 1).forEach((o, k) => {
      if (Math.abs(o.x - c.x) < 2 * TUNING.radius.banditCounter + 40) tag(`counter slots ${i} and ${i + 1 + k} too close`);
    });
    for (const s of t.spots) {
      if (s.lane !== 2 || s.use !== 'critter') continue;
      if (Math.hypot(s.x - c.x, s.y - c.y) < spotRadius(s) + TUNING.radius.banditCounter + 8) tag(`counter slot ${i} overlaps spot ${s.id}`);
    }
  });
  if (t.sneakY < LANES[0].y0 || t.sneakY > LANES[0].y1) tag('sneak path must be in the far lane');
  if (t.crane.y < HUD_TOP) tag('crane in HUD zone');
  const subs = new Set(t.friendlyPaths.flatMap((p) => p.subs));
  for (const s of FRIENDLY_SUBS) if (!subs.has(s)) tag(`no friendly path for ${s}`);
  for (const p of t.friendlyPaths) if (p.y < HUD_TOP || p.y > HUD_BOTTOM + 8) tag(`friendly path ${p.id} y out of range`);
  for (const k of STREAM_KINDS) if (!(t.mix[k] > 0)) tag(`mix.${k} missing`);
  // Everything a player must hit lies inside the crosshair area, so no spot is unreachable.
  const pts = [...t.rails.flatMap((r) => [{ x: r.x0, y: r.y }, { x: r.x1, y: r.y }]), ...t.spots, ...t.counterSlots];
  for (const p of pts) {
    if (p.x < 0 || p.x > GAME_W || p.y < 0 || p.y > GAME_H) tag('a target position is off screen');
  }
  return bad;
}

export function validateWave(w: WaveDef): string[] {
  const bad: string[] = [];
  const th = THEMES[w.theme];
  const tag = (m: string): void => { bad.push(`${w.theme} L${w.level}: ${m}`); };
  if (w.bandits.length < 1 && !(w.goal > 0)) tag('needs a bandit or a target goal');
  if (w.bandits.length > 0 && w.goal > 0) tag('a goal level has no bandits');
  let prev = -1;
  for (const b of w.bandits) {
    if (b.atS < 0 || b.atS < prev) tag('bandit times must be sorted and >= 0');
    prev = b.atS;
    if (b.slot >= th.counterSlots.length) tag(`bandit slot ${b.slot} does not exist`);
    if (!(b.sneakSpeed > 20)) tag('sneakSpeed too low');
    if (!(b.grabS >= 2)) tag('grabS must be at least 2 s so players can react');
  }
  const last = w.bandits[w.bandits.length - 1];
  if (last && w.limitS < last.atS + 15) tag('limitS leaves no time for the last bandit');
  if (!(w.limitS <= 75) || !(w.limitS >= 30)) tag('limitS must be 30..75 s');
  if (w.goal > 0 && w.limitS < 35) tag('goal levels need at least 35 s');
  const seen = new Set<string>();
  for (const s of w.streams) {
    seen.add(s.kind);
    if (!STREAM_KINDS.includes(s.kind)) tag(`unknown stream kind ${s.kind}`);
    if (s.startS < 0) tag(`${s.kind}: startS < 0`);
    if (!(s.everyS[0] > 0.5) || s.everyS[1] < s.everyS[0]) tag(`${s.kind}: bad everyS`);
    if (s.max < 1) tag(`${s.kind}: max < 1`);
    if (s.lanes.length === 0) tag(`${s.kind}: no lanes`);
    for (const l of s.lanes) {
      if (l !== 0 && l !== 1 && l !== 2) tag(`${s.kind}: bad lane ${l}`);
      if ((s.kind === 'row' || s.kind === 'gold') && !th.rails.some((r) => r.lane === l)) tag(`${s.kind}: no rail in lane ${l}`);
      if (s.kind === 'critter' && !th.spots.some((p) => p.use === 'critter' && p.lane === l)) tag(`critter: no spot in lane ${l}`);
    }
    if (s.rowSize && (s.rowSize[0] < 2 || s.rowSize[1] > 3 || s.rowSize[0] > s.rowSize[1])) tag('rowSize must be within 2..3');
    for (const c of [s.slideChance, s.flipChance]) if (c !== undefined && (c < 0 || c > 1)) tag(`${s.kind}: chance outside 0..1`);
    if (s.subs) for (const sub of s.subs) {
      const ok = s.kind === 'critter' ? (CRITTER_SUBS as readonly string[]).includes(sub) : (FRIENDLY_SUBS as readonly string[]).includes(sub);
      if (!ok) tag(`${s.kind}: unknown sub ${sub}`);
    }
    if (s.showS && (s.showS[0] < 0.8 || s.showS[1] < s.showS[0])) tag('showS too short or unordered');
    if (s.lifeS && (s.lifeS[0] < 3 || s.lifeS[1] < s.lifeS[0])) tag('lifeS too short or unordered');
  }
  for (const need of ['row', 'critter', 'crate', 'bucket'] as const) {
    if (!seen.has(need)) tag(`missing ${need} stream`);
  }
  if (w.level === 1 && (seen.has('friendly') || seen.has('drone') || w.bandits.length > 0)) tag('level 1 must be targets only');
  if (w.level > 1 && !seen.has('friendly')) tag('missing friendly stream');
  return bad;
}

/** Cross-level rules: each level adds bandits, speed pressure and friendlies; never fewer. */
export function validateTables(): string[] {
  const bad: string[] = [];
  for (const id of THEME_IDS) {
    const list = WAVES[id];
    if (list.length !== LADDER.length) bad.push(`${id}: ${list.length} waves for ${LADDER.length} ladder levels`);
    for (let i = 1; i < list.length; i++) {
      if (list[i].bandits.length < list[i - 1].bandits.length) bad.push(`${id}: L${i + 1} has fewer bandits than L${i}`);
      const sp = (w: WaveDef): number => w.bandits[0]?.sneakSpeed ?? 0;
      if (sp(list[i]) < sp(list[i - 1])) bad.push(`${id}: L${i + 1} slower sneak than L${i}`);
      const f = (w: WaveDef): number => w.streams.find((s) => s.kind === 'friendly')?.max ?? 0;
      if (f(list[i]) < f(list[i - 1])) bad.push(`${id}: L${i + 1} has fewer friendlies than L${i}`);
    }
  }
  return bad;
}

/** The ladder itself: ids unique and stable, stars rise, every location exists, level 1 is gentle. */
export function validateLadder(): string[] {
  const bad: string[] = [];
  if (LADDER.length !== LEVEL_SPECS.length) bad.push('ladder and level specs differ in length');
  const ids = new Set<string>();
  let prevStars = 0;
  LADDER.forEach((l, i) => {
    if (ids.has(l.id)) bad.push(`duplicate ladder id ${l.id}`);
    ids.add(l.id);
    if (!(THEME_IDS as readonly string[]).includes(l.location)) bad.push(`${l.id}: unknown location ${l.location}`);
    if (l.stars < prevStars) bad.push(`${l.id}: stars drop`);
    prevStars = l.stars;
    if (l.name.length > 16) bad.push(`${l.id}: name too long`);
    if (!l.intro) bad.push(`${l.id}: no intro`);
    const spec = LEVEL_SPECS[i];
    if (i === 0 && (spec.bandits.length > 0 || spec.friendly || spec.drones || spec.gold || spec.rows.flip > 0)) bad.push('level 1 must have no enemies, crew or hazards');
    if (i === 1 && (spec.bandits.length > 0 || !spec.friendly)) bad.push('level 2 adds the crew and nothing else');
    if (i === 2 && spec.bandits.length !== 1) bad.push('level 3 adds exactly one raccoon');
  });
  if (new Set(LADDER.map((l) => l.location)).size < 6) bad.push('the ladder should visit at least 6 places');
  return bad;
}

export function validateAll(): string[] {
  const out: string[] = [];
  for (const id of THEME_IDS) {
    out.push(...validateTheme(THEMES[id]));
    for (const w of WAVES[id]) out.push(...validateWave(w));
  }
  out.push(...validateTables());
  out.push(...validateLadder());
  return out;
}
