import { TUNING } from '../data/tuning';
import type { Ctx } from './ctx';
import { freeFollowers, spawnGroupAtDoor } from './dancers';
import { angleDiff, clamp, dist, isClear, sdNormal, sdObstacle, wrapAngle } from './geometry';
import { recordCrash, startInvuln } from './leaders';
import type { Bouncer, Obstacle } from './types';

/**
 * Story-map mechanics (one per map, from `arena.mechanic`) and the bouncer enemy. Pure rules: the
 * scene only draws `state.light`, `state.spotlight` and `state.bouncers` and reacts to events.
 */

const DT = 1 / 60;

// ---------------------------------------------------------------------------------------------
// Level start
// ---------------------------------------------------------------------------------------------

/** Resets mechanic state for a new level and places the bouncers. Call after the obstacles exist. */
export function setupMechanics(c: Ctx): void {
  const s = c.state;
  s.light = 1;
  s.spotlight = null;
  s.bouncers = [];
  const m = c.arena.mechanic;
  c.elevatorTimer = m?.kind === 'elevator' ? Math.round(c.rng.range(m.everySec[0], m.everySec[1]) * 30) : 0;
  if (m?.kind === 'spotlight') s.spotlight = { x: 0, y: 0, r: m.r };
  updateLightAndSpot(c, false);
  for (let i = 0; i < s.plan.bouncers; i++) addBouncer(c);
}

function addBouncer(c: Ctx): void {
  const s = c.state;
  const p = freeSpot(c, TUNING.bouncerR + 16, TUNING.bouncerAwayFromSpawns);
  if (!p) return;
  const body: Obstacle = {
    id: 'bouncer_' + s.bouncers.length,
    sprite: 'bouncer',
    shape: 'circle',
    x: p.x,
    y: p.y,
    vx: 0,
    vy: 0,
    r: TUNING.bouncerR,
    hw: 0,
    hh: 0,
    moving: true,
  };
  s.obstacles.push(body);
  const b: Bouncer = {
    id: s.bouncers.length,
    x: p.x,
    y: p.y,
    heading: c.rng.range(-Math.PI, Math.PI),
    tx: p.x,
    ty: p.y,
    retarget: 0,
    cooldown: 0,
    anim: 0,
    obstacle: s.obstacles.length - 1,
  };
  s.bouncers.push(b);
  pickTarget(c, b);
}

/** Random clear floor point at least `away` px from every spawn and other bouncer. */
function freeSpot(c: Ctx, clearR: number, away: number): { x: number; y: number } | null {
  const f = c.state.field;
  for (let tries = 0; tries < 80; tries++) {
    const x = c.rng.range(f.x + 60, f.x + f.w - 60);
    const y = c.rng.range(f.y + 60, f.y + f.h - 60);
    if (!isClear(f, c.state.obstacles, x, y, clearR)) continue;
    let ok = true;
    for (const sp of c.state.spawns) if (dist(x, y, sp.x, sp.y) < away) ok = false;
    for (const b of c.state.bouncers) if (dist(x, y, b.x, b.y) < 150) ok = false;
    if (ok) return { x, y };
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// Every tick
// ---------------------------------------------------------------------------------------------

/** Lights-out and spotlight clocks. Runs in the intro too (the room is alive before the GO). */
export function updateLightAndSpot(c: Ctx, playing: boolean): void {
  const s = c.state;
  const m = c.arena.mechanic;
  if (m?.kind === 'lights_out') {
    // Lit for the intro and the first stretch of play, then the cycle: lit, fade out, dark, fade in.
    const before = s.light;
    if (!playing) s.light = 1;
    else {
      const lit = m.litSec * 60;
      const dark = m.darkSec * 60;
      const fade = Math.max(1, m.fadeSec * 60);
      const cycle = lit + dark + 2 * fade;
      const t = s.playTick % cycle;
      if (t < lit) s.light = 1;
      else if (t < lit + fade) s.light = 1 - (t - lit) / fade;
      else if (t < lit + fade + dark) s.light = 0;
      else s.light = (t - lit - fade - dark) / fade;
    }
    if (before >= 1 && s.light < 1) c.events.push({ type: 'lights', on: false });
    if (before <= 0 && s.light > 0) c.events.push({ type: 'lights', on: true });
  }
  if (m?.kind === 'spotlight' && s.spotlight) {
    const a = (s.levelTick / (m.periodSec * 60)) * Math.PI * 2;
    s.spotlight.x = m.cx + Math.cos(a) * m.rx;
    s.spotlight.y = m.cy + Math.sin(a * 2) * m.ry;
  }
}

/** Elevator groups and spotlight dancers. Play phase only. */
export function updateMechanics(c: Ctx): void {
  const s = c.state;
  const m = c.arena.mechanic;
  if (m?.kind === 'elevator') {
    if (--c.elevatorTimer <= 0) {
      let pop = 0;
      for (const d of s.dancers) if (d.mode !== 'leave') pop++;
      let wait = 60;
      if (pop < s.plan.population * TUNING.elevatorFullShare) {
        const door = m.doors[c.rng.int(m.doors.length)];
        const type = spawnGroupAtDoor(c, door, m.group);
        if (type) {
          c.events.push({ type: 'elevator', x: door.x, y: door.y, guest: type, count: m.group });
          wait = Math.round(c.rng.range(m.everySec[0], m.everySec[1]) * 60);
        }
      }
      c.elevatorTimer = wait;
    }
  }
  if (m?.kind === 'spotlight' && s.spotlight && s.freezeTicks <= 0) {
    const sp = s.spotlight;
    for (const d of s.dancers) {
      if (d.trait !== 'normal' || (d.mode !== 'wander' && d.mode !== 'enter')) continue;
      if (dist(d.x, d.y, sp.x, sp.y) > sp.r) continue;
      d.trait = 'dancing';
      d.mode = 'dance';
      d.groove = 0;
      d.life = Math.round(c.rng.range(TUNING.spotlightDanceSec[0], TUNING.spotlightDanceSec[1]) * 60);
      c.events.push({ type: 'spotlight_dance', x: d.x, y: d.y, guest: d.type });
    }
  }
}

/** Bouncers walk from spot to spot, round the props, and cut every line they walk through. */
export function updateBouncers(c: Ctx): void {
  const s = c.state;
  for (const b of s.bouncers) {
    const body = s.obstacles[b.obstacle];
    walk(c, b, body);
    if (b.cooldown > 0) {
      b.cooldown--;
      continue;
    }
    cutLines(c, b);
  }
}

function pickTarget(c: Ctx, b: Bouncer): void {
  const p = freeSpot(c, TUNING.bouncerR + 14, 0);
  if (p) {
    b.tx = p.x;
    b.ty = p.y;
  }
  b.retarget = Math.round(c.rng.range(TUNING.bouncerRetargetSec[0], TUNING.bouncerRetargetSec[1]) * 60);
}

function walk(c: Ctx, b: Bouncer, body: Obstacle): void {
  const s = c.state;
  if (--b.retarget <= 0 || dist(b.x, b.y, b.tx, b.ty) < 9) pickTarget(c, b);
  // Steer to the target, pushed round props (not himself) and away from walls.
  let fx = b.tx - b.x;
  let fy = b.ty - b.y;
  const len = Math.hypot(fx, fy) || 1;
  fx /= len;
  fy /= len;
  const R = TUNING.bouncerR;
  for (const o of s.obstacles) {
    if (o === body) continue;
    const sd = sdObstacle(o, b.x, b.y) - R;
    if (sd < 22) {
      const w = clamp(1 - sd / 22, 0, 1.5);
      fx += sdNormal.x * w * 2 - sdNormal.y * w;
      fy += sdNormal.y * w * 2 + sdNormal.x * w;
    }
  }
  const want = Math.atan2(fy, fx);
  const diff = angleDiff(want, b.heading);
  b.heading = wrapAngle(b.heading + clamp(diff, -3 * DT, 3 * DT));
  const ox = b.x;
  const oy = b.y;
  b.x += Math.cos(b.heading) * TUNING.bouncerSpeed * DT;
  b.y += Math.sin(b.heading) * TUNING.bouncerSpeed * DT;
  for (const o of s.obstacles) {
    if (o === body) continue;
    const sd = sdObstacle(o, b.x, b.y) - R;
    if (sd < 0) {
      b.x -= sdNormal.x * sd;
      b.y -= sdNormal.y * sd;
    }
  }
  const f = s.field;
  b.x = clamp(b.x, f.x + R, f.x + f.w - R);
  b.y = clamp(b.y, f.y + R, f.y + f.h - R);
  b.anim++;
  body.x = b.x;
  body.y = b.y;
  body.vx = (b.x - ox) / DT;
  body.vy = (b.y - oy) / DT;
}

function cutLines(c: Ctx, b: Bouncer): void {
  const lim2 = TUNING.bouncerCutR * TUNING.bouncerCutR;
  for (const l of c.state.leaders) {
    // A blinking leader just lost something: the bouncer lets that line pass.
    if (l.invulnTicks > 0) continue;
    const fol = l.followers;
    let cut = -1;
    for (let k = 0; k < fol.length; k++) {
      const dx = fol[k].x - b.x;
      const dy = fol[k].y - b.y;
      if (dx * dx + dy * dy < lim2) {
        cut = k;
        break;
      }
    }
    if (cut < 0) continue;
    const n = fol.length;
    const freed = freeFollowers(c, l, cut, b.x, b.y);
    startInvuln(l);
    recordCrash(l, 'bouncer');
    b.cooldown = TUNING.bouncerCooldown;
    c.events.push({ type: 'crash', kind: 'bouncer', player: l.index, x: b.x, y: b.y, lost: n - cut, freed, lineLength: cut, other: -1 });
    return;
  }
}
