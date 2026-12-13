import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '@/data/characters';
import { getKit, hasOwnKit, KITS, kitMoveNames } from '@/games/action-arena/kits';
import { isStrong } from '@/games/action-arena/sim/combat';
import { STATUS_CAPS, WINDUP_MIN } from '@/games/action-arena/sim/constants';
import { createArenaSim } from '@/games/action-arena/sim/arenaSim';
import { ANIM_NAMES, MOVE_SLOTS, SPECIAL_SLOTS, type HitDef, type KitDef, type MoveDef } from '@/games/action-arena/sim/types';
import { labA, labB, labC } from './fixtureKits';

const ALL: KitDef[] = [...Object.values(KITS), labA, labB, labC];
const SHIPPED: KitDef[] = Object.values(KITS);

/** Balance budget (see KIT_AUTHORING.md). [min, max] damage per move type, uncharged. */
const BUDGET: Record<string, [number, number]> = {
  jab1: [2, 5], jab2: [2, 5], jab3: [4, 8], launcher: [6, 11], nair: [5, 9], dive: [7, 11], heavy: [14, 20],
};
/** [min, max] tick of the first active hitbox, per universal move. */
const STARTUP: Record<string, [number, number]> = {
  jab1: [2, 5], jab2: [2, 5], jab3: [4, 8], launcher: [5, 9], nair: [3, 7], dive: [6, 12], heavy: [14, 22],
};
/** Specials: wind-up phase length and total length (the glide recovery is the longest move). */
const SPECIAL_STARTUP: [number, number] = [2, 20];
const SPECIAL_MAX_TICKS = 150;
const NORMAL_MAX_TICKS = 60;
const SPECIAL_MAX_DAMAGE = 14;
const ENTITY_MAX_DAMAGE = 16;
const PROJ_MAX_SPEED = 10;

function hitsOf(m: MoveDef): { hit: HitDef; tick: number }[] {
  const out: { hit: HitDef; tick: number }[] = [];
  let t = 0;
  for (const p of m.phases) {
    for (const h of p.hitboxes ?? []) out.push({ hit: h.hit, tick: t + (h.from ?? 0) });
    if (p.release) out.push({ hit: p.release, tick: t });
    t += p.ticks;
  }
  return out;
}

const totalTicks = (m: MoveDef): number => m.phases.reduce((t, p) => t + p.ticks, 0);

describe.each(ALL.map((k) => [k.id, k] as const))('kit %s', (_id, kit) => {
  it('has every universal move and valid phase data', () => {
    for (const slot of MOVE_SLOTS) expect(kit.moves[slot], slot).toBeDefined();
    for (const [key, m] of Object.entries(kit.moves)) {
      expect(m.id).toBe(key);
      expect(m.phases.length).toBeGreaterThan(0);
      for (const p of m.phases) {
        expect(Number.isInteger(p.ticks) && p.ticks >= 1, `${key} ticks`).toBe(true);
        expect(ANIM_NAMES).toContain(p.anim);
        for (const h of p.hitboxes ?? []) {
          expect(h.w > 0 && h.h > 0).toBe(true);
          expect((h.from ?? 0) < (h.to ?? p.ticks)).toBe(true);
          if (h.hit.status) expect(h.hit.status.ticks).toBeGreaterThan(0);
        }
        for (const s of p.spawn ?? []) expect(kit.entities[s.entity], `${key} spawns ${s.entity}`).toBeDefined();
        if (p.counter) expect(kit.moves[p.counter.move]).toBeDefined();
      }
      if (m.chain) expect(kit.moves[m.chain.move]).toBeDefined();
      if (m.onGrab) expect(kit.moves[m.onGrab]).toBeDefined();
    }
    for (const [k, e] of Object.entries(kit.entities)) {
      if (e.explode) expect(kit.entities[e.explode], `${k} explodes`).toBeDefined();
      expect(e.life).toBeGreaterThan(0);
      expect(e.sprite).toMatch(/^[a-z0-9_]+$/);
    }
  });

  it('stays inside the frame-data and damage budget', () => {
    for (const [slot, [lo, hi]] of Object.entries(STARTUP)) {
      const first = Math.min(...hitsOf(kit.moves[slot]).map((h) => h.tick));
      expect(first, `${slot} startup`).toBeGreaterThanOrEqual(lo);
      expect(first, `${slot} startup`).toBeLessThanOrEqual(hi);
      expect(totalTicks(kit.moves[slot]), `${slot} length`).toBeLessThanOrEqual(NORMAL_MAX_TICKS);
    }
    for (const slot of SPECIAL_SLOTS) {
      const m = kit.moves[slot];
      expect(m.phases[0].ticks, `${slot} wind-up`).toBeGreaterThanOrEqual(SPECIAL_STARTUP[0]);
      expect(m.phases[0].ticks, `${slot} wind-up`).toBeLessThanOrEqual(SPECIAL_STARTUP[1]);
      expect(totalTicks(m), `${slot} length`).toBeLessThanOrEqual(SPECIAL_MAX_TICKS);
    }
    for (const [slot, [lo, hi]] of Object.entries(BUDGET)) {
      const hs = hitsOf(kit.moves[slot]);
      expect(hs.length, slot).toBeGreaterThan(0);
      for (const { hit } of hs) {
        expect(hit.damage, `${slot} damage`).toBeGreaterThanOrEqual(lo);
        expect(hit.damage, `${slot} damage`).toBeLessThanOrEqual(hi);
      }
    }
    for (const [key, m] of Object.entries(kit.moves)) {
      for (const { hit } of hitsOf(m)) {
        expect(hit.kbGrowth, `${key} growth`).toBeLessThanOrEqual(102);
        expect(hit.kbBase, `${key} base`).toBeLessThanOrEqual(55);
        if (key !== 'heavy') expect(hit.damage, `${key} damage`).toBeLessThanOrEqual(SPECIAL_MAX_DAMAGE);
        if (hit.status) expect(hit.status.ticks <= STATUS_CAPS[hit.status.kind] || kit.id.startsWith('lab')).toBe(true);
      }
    }
    for (const [k, e] of Object.entries(kit.entities)) {
      if (e.hit) expect(e.hit.damage, `${k} damage`).toBeLessThanOrEqual(ENTITY_MAX_DAMAGE);
      if (e.kind === 'proj' || e.kind === 'boom' || e.kind === 'arc') {
        expect(Math.abs(e.vel?.x ?? 0), `${k} speed`).toBeLessThanOrEqual(PROJ_MAX_SPEED);
        expect(e.maxPerOwner, `${k} limited per hero`).toBeGreaterThan(0);
        expect(e.maxPerOwner!).toBeLessThanOrEqual(10);
      }
    }
  });

  it(`strong moves have a wind-up of ${WINDUP_MIN}+ ticks (counter follow-ups excepted)`, () => {
    for (const [key, m] of Object.entries(kit.moves)) {
      if (m.tags.includes('counter') || m.tags.includes('grab')) continue;
      for (const { hit, tick } of hitsOf(m)) {
        if (isStrong(hit)) expect(tick, `${key} wind-up`).toBeGreaterThanOrEqual(WINDUP_MIN);
      }
    }
  });

  it('the Heavy charges, breaks shields and has 3 charge levels', () => {
    const h = kit.moves.heavy;
    expect(h.phases[0].charge?.max).toBeGreaterThanOrEqual(36);
    expect(hitsOf(h).every(({ hit }) => hit.breaksShield)).toBe(true);
  });

  it('specials have cooldowns or limits; exactly one recovery, once per airtime', () => {
    for (const slot of SPECIAL_SLOTS) {
      const m = kit.moves[slot];
      if (m.recovery) continue;
      expect((m.cooldown ?? 0) >= 30, `${slot} cooldown`).toBe(true);
    }
    const recs = Object.values(kit.moves).filter((m) => m.recovery);
    expect(recs.map((m) => m.id)).toEqual(['uspec']);
    expect(kit.moves.uspec.airOnce).toBe(true);
    expect(kit.moves.uspec.tags).toContain('rec');
    const sm = kit.moves.sspec;
    if (sm.tags.includes('dash') || sm.tags.includes('tele')) expect(sm.airOnce).toBe(true);
  });
});

describe('roster rules', () => {
  it('weights follow the weight class and speed follows the speed column', () => {
    for (const k of SHIPPED) {
      expect(k.stats.weight).toBe({ L: 85, M: 100, H: 118 }[k.weightClass]);
      expect(k.stats.runSpeed).toBeCloseTo(2.6 + 0.5 * k.speed);
    }
    expect(getKit('deadfool').stats.runSpeed).toBeGreaterThan(getKit('tuxinator').stats.runSpeed);
    expect(getKit('deadfool').stats.weight).toBeLessThan(getKit('governator').stats.weight);
  });

  it('every hero has an answer to projectiles', () => {
    const answers = new Set(['proj', 'arc', 'boom', 'reflect', 'armor', 'counter']);
    for (const k of SHIPPED) {
      const ok = k.speed >= 4 || Object.values(k.moves).some((m) => m.tags.some((t) => answers.has(t)));
      expect(ok, k.id).toBe(true);
    }
  });

  it('all 20 bespoke kits match CHARACTERS.md names and tags', () => {
    const table: Record<string, [string, string, string[], string, string[], string, string[], string, string[]]> = {
      tuxinator: ['Sudo Punch', 'Root Access', ['armor'], 'Penguin Slide', ['dash'], 'Reboot', ['rec'], 'Kernel Panic', ['slam']],
      mcpain: ['Bad Day Haymaker', 'Taped Backup', ['proj'], 'Vent Crawl', ['dash'], 'Fire Hose Swing', ['rec'], 'Office Chair Express', ['trap']],
      bride: ['Something Borrowed', 'Bouquet Toss', ['arc'], 'Cold Feet', ['dash'], 'Veil Glide', ['rec'], 'Cake Cutter', ['slam']],
      deadfool: ['Punchline', 'Rubber Chicken', ['boom'], 'Pratfall', ['dash', 'trap'], 'Confetti Cannon', ['rec'], 'Plot Armor', ['counter']],
      governator: ['Veto Slam', 'Filibuster', ['proj'], 'Campaign Charge', ['dash', 'armor'], 'Rope Ladder', ['rec'], 'Mud Camo', ['counter']],
      wolfgang: ['Crescendo', 'Explosive Sonata', ['proj'], 'Allegro', ['dash'], 'High C', ['rec'], 'Encore', ['trap']],
      wuhoo: ['One-Inch Ouch', 'Chi-Yah!', ['proj'], 'Hundred Slaps', ['dash'], 'Crane Hop', ['rec'], 'Beard Whirl', ['reflect']],
      germinator: ['Deep Clean', 'Sanitizer Spray', ['cone'], 'Wet Floor', ['dash', 'trap'], 'Steam Jet', ['rec'], 'Quarantine', ['armor', 'reflect']],
      // Riley's Forklift also carries `armor`: charging through shots is her answer to projectiles.
      riley: ['Loader Lariat', 'Blowtorch', ['cone'], 'Forklift', ['grab', 'armor'], 'Thruster Pack', ['rec'], 'Airlock', ['pull']],
      bones: ['Bone to Pick', 'Whip Crack', ['proj'], 'Boulder Dash', ['proj'], 'Grapple Whip', ['rec'], 'Fall Apart', ['counter']],
      ohno: ['Shaken AND Stirred', 'Exploding Pen', ['arc'], 'Ejector Seat', ['dash'], 'Umbrella Copter', ['rec'], 'Oil Slick', ['trap']],
      maxine: ['Tyre Iron Tornado', 'Hubcap', ['boom'], 'Road Rage', ['dash'], 'Nitro Boost', ['rec'], 'Fuel Dump', ['trap']],
      juan: ['Deja Vu', 'Glitch Shot', ['proj'], 'Lag Dash', ['tele'], 'Upload', ['tele', 'rec'], 'Lean Back', ['counter']],
      yeti: ['Pencil Pusher', 'Snowball Contract', ['proj'], 'Avalanche', ['dash', 'armor'], 'Ice Pillar', ['rec'], 'Cold Stare', ['cone']],
      robochop: ["Citizen's Arrest", 'Taser Dart', ['proj'], 'Board Breaker', ['dash'], 'Jet Boots', ['rec'], 'Riot Wall', ['trap']],
      // Ian's Close Shave also carries `armor` (spinning scissors shrug off shots): he has no projectile answer otherwise.
      ian: ['The Big Snip', 'Blow Dry', ['cone'], 'Close Shave', ['dash', 'armor'], 'Barber Pole Vault', ['rec'], 'Hairspray', ['trap']],
      shhnobi: ['Hardcover', 'Bookmarks', ['proj'], 'Silent Step', ['tele'], 'Paper Crane', ['rec'], 'SHHH!', ['slam']],
      gran: ['Handbag of Holding', 'Knitting Needles', ['proj'], 'Rocking Chair', ['dash'], 'Bat Lift', ['rec'], 'Garlic Bomb', ['arc', 'trap']],
      creditor: ['Final Notice', 'Stapler Cannon', ['proj'], 'Repo Net', ['proj'], 'Cloak Leap', ['rec'], 'Compound Interest', ['trap']],
      major: ['Attitude Adjustment', 'Give Me Twenty!', ['cone'], 'Rocket Fist', ['boom'], 'Malfunction', ['rec'], 'Field Strip', ['slam']],
    };
    expect(Object.keys(table).sort()).toEqual(CHARACTERS.map((c) => c.arenaKitId).sort());
    for (const [id, [heavy, n, nt, s, stg, u, ut, d, dt]] of Object.entries(table)) {
      const k = getKit(id);
      expect(hasOwnKit(id)).toBe(true);
      expect(k.moves.heavy.name).toBe(heavy);
      expect([k.moves.nspec.name, k.moves.sspec.name, k.moves.uspec.name, k.moves.dspec.name]).toEqual([n, s, u, d]);
      expect(k.moves.nspec.tags).toEqual(nt);
      expect(k.moves.sspec.tags).toEqual(stg);
      expect(k.moves.uspec.tags).toEqual(ut);
      expect(k.moves.dspec.tags).toEqual(dt);
    }
  });

  it('all 20 heroes are playable: unknown kits fall back to the default kit', () => {
    expect(CHARACTERS.length).toBe(20);
    for (const c of CHARACTERS) {
      const k = getKit(c.arenaKitId);
      for (const slot of MOVE_SLOTS) expect(k.moves[slot]).toBeDefined();
      expect(k.id === c.arenaKitId || k.id === 'default').toBe(true);
    }
    // an id without a bespoke kit still plays, with the default kit
    expect(getKit('no_such_hero').id).toBe('default');
    const sim = createArenaSim({ players: [{ kitId: 'no_such_hero' }, { kitId: 'wolfgang' }], seed: 2 });
    expect(sim.state.fighters.map((f) => f.kitId)).toEqual(['default', 'wolfgang']);
  });

  it('the heroes feel different: distinct stats, frame data and special tags', () => {
    const sig = (k: KitDef) => JSON.stringify([
      k.stats.weight, k.stats.runSpeed, k.moves.heavy.phases.map((p) => p.ticks),
      SPECIAL_SLOTS.map((s) => [k.moves[s].tags, k.moves[s].phases.map((p) => p.ticks)]),
    ]);
    const heroes = SHIPPED.filter((k) => k.id !== 'default');
    expect(new Set(heroes.map(sig)).size).toBe(heroes.length);
    // also no two heroes share a special name or a bot cue name
    const cues = heroes.flatMap((k) => SPECIAL_SLOTS.map((s) => k.moves[s].phases[0].cue?.cue ?? k.id + s));
    expect(new Set(cues).size).toBe(cues.length);
  });

  it('kitMoveNames gives the five move names of every hero for the menus', () => {
    for (const c of CHARACTERS) {
      const n = kitMoveNames(c.arenaKitId);
      const m = getKit(c.arenaKitId).moves;
      expect(n).toEqual({ heavy: m.heavy.name, neutral: m.nspec.name, side: m.sspec.name, up: m.uspec.name, down: m.dspec.name });
      for (const name of Object.values(n)) expect(name.length).toBeGreaterThan(2);
    }
  });
});
