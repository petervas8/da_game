/**
 * Decides which voice line plays (pure logic, injected clock and random, unit-tested).
 * Rules (ARCHITECTURE 4.4): one line per speaker, at most two voices, per-event cooldowns,
 * barks rate-limited hard, higher priority cuts lower, no immediate repeats.
 */
import type { VoiceEventRule, VoiceLine } from '@/data/voices';
import type { SubtitleLine, VoiceManifest, VoiceManifestEntry } from './types';

export interface VoiceRequest {
  /** Character id or 'announcer'. */
  speakerId: string;
  event: string;
  priority?: 0 | 1 | 2;
  playerIndex?: number;
  force?: boolean;
}

export interface ActiveVoice {
  id: number;
  speakerKey: string;
  speakerId: string;
  lineId: string;
  priority: number;
  start: number;
  end: number;
}

export interface VoiceDecision {
  handle: ActiveVoice;
  line: VoiceLine;
  clip: VoiceManifestEntry | null;
  ms: number;
  /** Lines that must stop now to make room. */
  cut: ActiveVoice[];
  subtitle: SubtitleLine;
}

export interface VoiceDirectorOptions {
  lines: Record<string, VoiceLine[]>;
  rules: Record<string, VoiceEventRule>;
  announcerId: string;
  barkGapMs: number;
  announcerRepeatMs: number;
  maxVoices?: number;
  now: () => number;
  random: () => number;
}

const FALLBACK_RULE: VoiceEventRule = { cooldownMs: 3000, priority: 1 };

/** Subtitle time when no clip length is known. */
export function estimateMs(text: string): number {
  return Math.max(900, Math.min(4500, 500 + 55 * text.length));
}

export class VoiceDirector {
  private manifest: VoiceManifest = {};
  private active: ActiveVoice[] = [];
  private lastLine = new Map<string, string>();
  private lastTime = new Map<string, number>();
  private lastBark = -Infinity;
  private nextId = 1;
  private readonly maxVoices: number;

  constructor(private opts: VoiceDirectorOptions) {
    this.maxVoices = opts.maxVoices ?? 2;
  }

  setManifest(m: VoiceManifest | null | undefined): void {
    this.manifest = m && typeof m === 'object' ? m : {};
  }

  clipFor(speakerId: string, lineId: string): VoiceManifestEntry | null {
    const e = this.manifest[speakerId]?.[lineId];
    return e && typeof e.file === 'string' ? e : null;
  }

  /** Currently speaking lines (expired ones dropped). */
  speaking(): ActiveVoice[] {
    const now = this.opts.now();
    this.active = this.active.filter((a) => a.end > now);
    return [...this.active];
  }

  release(handle: ActiveVoice): void {
    this.active = this.active.filter((a) => a.id !== handle.id);
  }

  request(req: VoiceRequest): VoiceDecision | null {
    const { opts } = this;
    const now = opts.now();
    this.active = this.active.filter((a) => a.end > now);

    const all = opts.lines[req.speakerId];
    const candidates = all ? all.filter((l) => l.event === req.event) : [];
    if (!candidates.length) return null;

    const isAnnouncer = req.speakerId === opts.announcerId;
    const rule: VoiceEventRule = isAnnouncer
      ? { cooldownMs: opts.announcerRepeatMs, priority: 2 }
      : opts.rules[req.event] ?? FALLBACK_RULE;
    const priority = req.priority ?? rule.priority;
    const speakerKey = req.playerIndex !== undefined && !isAnnouncer ? `p${req.playerIndex}` : req.speakerId;
    const coolKey = `${speakerKey}|${req.event}`;

    if (!req.force) {
      const last = this.lastTime.get(coolKey);
      if (last !== undefined && now - last < rule.cooldownMs) return null;
      if (rule.bark && now - this.lastBark < opts.barkGapMs) return null;
    }

    const canCut = (oldP: number) => priority > oldP || (priority === oldP && (priority === 2 || !!req.force));
    const cut: ActiveVoice[] = [];
    const same = this.active.find((a) => a.speakerKey === speakerKey);
    if (same) {
      if (!canCut(same.priority)) return null;
      cut.push(same);
    }
    const others = this.active.filter((a) => !cut.includes(a));
    if (others.length >= this.maxVoices) {
      // Victim: lowest priority, then oldest.
      const victim = [...others].sort((a, b) => a.priority - b.priority || a.start - b.start)[0];
      if (!canCut(victim.priority)) return null;
      cut.push(victim);
    }

    const lineKey = `${req.speakerId}|${req.event}`;
    const prev = this.lastLine.get(lineKey);
    const pool = candidates.length > 1 ? candidates.filter((l) => l.id !== prev) : candidates;
    const line = pool[Math.min(pool.length - 1, Math.floor(opts.random() * pool.length))];

    const clip = this.clipFor(req.speakerId, line.id);
    const ms = clip && clip.ms > 0 ? clip.ms : estimateMs(line.text);

    this.active = this.active.filter((a) => !cut.includes(a));
    const handle: ActiveVoice = {
      id: this.nextId++,
      speakerKey,
      speakerId: req.speakerId,
      lineId: line.id,
      priority,
      start: now,
      end: now + ms,
    };
    this.active.push(handle);
    this.lastLine.set(lineKey, line.id);
    this.lastTime.set(coolKey, now);
    if (rule.bark) this.lastBark = now;

    return {
      handle,
      line,
      clip,
      ms,
      cut,
      subtitle: { speaker: req.speakerId, text: line.text, playerIndex: req.playerIndex, ms },
    };
  }
}
