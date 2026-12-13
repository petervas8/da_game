/**
 * Track data checks, used by unit tests (and handy in the debug page).
 * Returns readable error strings; an empty array means the track is valid.
 */
import { DRUM_KIT } from './drumKit';
import { compileTrack, parseOrderEntry, stepsPerBarOf, tokenize, tokensLength } from './notation';
import { loopSeconds, trackSeconds } from './sequencer';
import type { InstrumentDef, TrackDef } from './types';

const DEFAULT_RANGE: Record<InstrumentDef['kind'], [number, number]> = {
  tone: [28, 96],
  arp: [36, 96],
  drums: [-1, -1],
};

export interface TrackLimits {
  minSeconds: number;
  maxSeconds: number;
}

export const LOOP_LIMITS: TrackLimits = { minSeconds: 40, maxSeconds: 90 };
export const JINGLE_LIMITS: TrackLimits = { minSeconds: 1, maxSeconds: 8 };

export function validateTrack(def: TrackDef, limits?: TrackLimits): string[] {
  const errs: string[] = [];
  const where = (s: string) => `${def.id}: ${s}`;
  const spb = stepsPerBarOf(def);
  if (!(def.bpm >= 50 && def.bpm <= 240)) errs.push(where(`bpm ${def.bpm} out of 50..240`));
  if ((def.swing ?? 0) < 0 || (def.swing ?? 0) > 0.5) errs.push(where('swing must be 0..0.5'));
  if (!def.order.length) errs.push(where('empty order'));

  for (const [name, inst] of Object.entries(def.instruments)) {
    if (!(inst.volume >= 0 && inst.volume <= 1)) errs.push(where(`instrument ${name} volume out of 0..1`));
    if (inst.kind !== 'drums' && inst.wave === 'pulse' && inst.duty !== undefined && (inst.duty < 0.05 || inst.duty > 0.95))
      errs.push(where(`instrument ${name} duty out of range`));
  }

  // Patterns: every channel in a pattern has the same length, every bar is exactly one bar long.
  const patLen: Record<string, number> = {};
  for (const [pname, pat] of Object.entries(def.patterns)) {
    let len = -1;
    for (const [ch, src] of Object.entries(pat)) {
      const inst = def.instruments[ch];
      if (!inst) {
        errs.push(where(`pattern ${pname}: unknown channel "${ch}"`));
        continue;
      }
      let bars;
      try {
        bars = tokenize(src, inst.kind).bars;
      } catch (e) {
        errs.push(where(`pattern ${pname}/${ch}: ${(e as Error).message}`));
        continue;
      }
      let total = 0;
      bars.forEach((b, i) => {
        const n = tokensLength(b);
        if (n !== spb) errs.push(where(`pattern ${pname}/${ch} bar ${i + 1} has ${n} steps, expected ${spb}`));
        total += n;
        if (inst.kind === 'drums') {
          for (const t of b) if (t.kind === 'note' && !DRUM_KIT[t.text]) errs.push(where(`pattern ${pname}/${ch}: unknown drum "${t.text}"`));
        }
      });
      if (len >= 0 && total !== len) errs.push(where(`pattern ${pname}/${ch} is ${total} steps, other channels ${len}`));
      len = Math.max(len, total);
    }
    patLen[pname] = len;
    if (len <= 0) errs.push(where(`pattern ${pname} is empty`));
  }

  for (const entry of def.order) {
    const { name } = parseOrderEntry(entry);
    if (!def.patterns[name]) errs.push(where(`order references unknown pattern "${name}"`));
  }
  const loopFrom = def.loopFrom ?? 0;
  if (loopFrom < 0 || loopFrom >= def.order.length) errs.push(where(`loopFrom ${loopFrom} outside order`));
  if (errs.length) return errs;

  // Compiled checks: note ranges after transposition, loop length.
  let compiled;
  try {
    compiled = compileTrack(def);
  } catch (e) {
    return [where((e as Error).message)];
  }
  for (const evs of compiled.events) {
    for (const ev of evs ?? []) {
      if (ev.drum) continue;
      const inst = def.instruments[ev.channel];
      const [lo, hi] = inst.range ?? DEFAULT_RANGE[inst.kind];
      if (ev.midi < lo || ev.midi > hi) {
        errs.push(where(`channel ${ev.channel} note ${ev.midi} outside ${lo}..${hi}`));
        break;
      }
    }
  }
  if (compiled.totalSteps % spb !== 0) errs.push(where('song length is not a whole number of bars'));
  if (compiled.loopStartStep % spb !== 0) errs.push(where('loop point is not on a bar line'));
  const lim = limits ?? (def.loop === false ? JINGLE_LIMITS : LOOP_LIMITS);
  const secs = def.loop === false ? trackSeconds(compiled) : loopSeconds(compiled);
  if (secs < lim.minSeconds || secs > lim.maxSeconds)
    errs.push(where(`length ${secs.toFixed(1)} s outside ${lim.minSeconds}..${lim.maxSeconds} s`));
  return errs;
}
