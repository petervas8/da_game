/**
 * Seats for the current party: who plays, on which device, as which hero. Pure: the device sampler,
 * the "last hero per device" memory and the random source are injected, so this runs in unit tests.
 * The singleton wired to `input` and `settings` lives in `./index.ts`.
 */
import {
  MAX_PLAYERS,
  neutralInput,
  type CharacterId,
  type InputFrame,
  type PlayerSlot,
} from '@/core/contracts';

export interface SessionDeps {
  /** Samples one sim tick of input for a device (input.sample). */
  sample(deviceId: string): InputFrame;
  /** Valid hero ids, in roster order. */
  characterIds: readonly CharacterId[];
  /** Remembers the last hero each device picked (settings.lastCharacterByDevice). */
  getLastCharacter?(deviceId: string): CharacterId | undefined;
  setLastCharacter?(deviceId: string, id: CharacterId): void;
  /** Float in [0, 1) used to pick bot heroes. */
  random?(): number;
}

/** Palette variants per hero: 0 default + 3 alternatives. */
export const VARIANT_COUNT = 4;

/** Heroes given to fresh seats when a device has no remembered pick. */
export const DEFAULT_PICKS: readonly CharacterId[] = ['mcpain', 'tuxinator', 'bride', 'governator'];

export type SessionListener = () => void;

export class Session {
  private readonly list: PlayerSlot[] = [];
  private readonly listeners = new Set<SessionListener>();
  private readonly neutral = neutralInput();

  constructor(private readonly deps: SessionDeps) {}

  /** Joined players, sorted by seat index. Treat as read-only; use the methods to change it. */
  get seats(): PlayerSlot[] {
    return this.list;
  }

  get size(): number {
    return this.list.length;
  }

  get full(): boolean {
    return this.list.length >= MAX_PLAYERS;
  }

  slot(index: number): PlayerSlot | undefined {
    return this.list.find((s) => s.index === index);
  }

  slotOfDevice(deviceId: string): PlayerSlot | undefined {
    return this.list.find((s) => s.deviceId === deviceId);
  }

  isSeated(deviceId: string): boolean {
    return this.slotOfDevice(deviceId) !== undefined;
  }

  humans(): PlayerSlot[] {
    return this.list.filter((s) => !s.isBot);
  }

  bots(): PlayerSlot[] {
    return this.list.filter((s) => s.isBot);
  }

  /** First free seat for this device. Null if the session is full or the device already sits. */
  join(deviceId: string): PlayerSlot | null {
    if (this.full || this.isSeated(deviceId)) return null;
    const index = this.freeIndex();
    const remembered = this.deps.getLastCharacter?.(deviceId);
    const characterId = remembered && this.deps.characterIds.includes(remembered)
      ? remembered
      : this.defaultPick(index);
    const slot: PlayerSlot = {
      index,
      deviceId,
      characterId,
      variant: 0,
      isBot: false,
      botLevel: 2,
      connected: true,
    };
    this.insert(slot);
    return slot;
  }

  addBot(level: 1 | 2 | 3 = 2): PlayerSlot | null {
    if (this.full) return null;
    const index = this.freeIndex();
    const slot: PlayerSlot = {
      index,
      deviceId: null,
      characterId: this.botPick(),
      variant: 0,
      isBot: true,
      botLevel: level,
      connected: true,
    };
    this.insert(slot);
    return slot;
  }

  leave(index: number): void {
    const i = this.list.findIndex((s) => s.index === index);
    if (i < 0) return;
    this.list.splice(i, 1);
    this.emit();
  }

  /** Remove every seat (back to an empty lobby). */
  clear(): void {
    if (this.list.length === 0) return;
    this.list.length = 0;
    this.emit();
  }

  /**
   * Pick a hero. When another seat already uses it, this seat gets the lowest free palette variant,
   * so two players on the same hero never look the same. Other seats keep their variant.
   */
  setCharacter(index: number, id: CharacterId): void {
    const slot = this.slot(index);
    if (!slot || !this.deps.characterIds.includes(id)) return;
    slot.characterId = id;
    slot.variant = this.freeVariant(id, index);
    if (slot.deviceId) this.deps.setLastCharacter?.(slot.deviceId, id);
    this.emit();
  }

  /** Step through the roster (dir +1 / -1), e.g. for left/right on a seat card. */
  cycleCharacter(index: number, dir: 1 | -1): void {
    const slot = this.slot(index);
    if (!slot) return;
    const ids = this.deps.characterIds;
    const i = ids.indexOf(slot.characterId);
    this.setCharacter(index, ids[(i + dir + ids.length) % ids.length]);
  }

  setBotLevel(index: number, level: 1 | 2 | 3): void {
    const slot = this.slot(index);
    if (!slot || !slot.isBot) return;
    slot.botLevel = level;
    this.emit();
  }

  /** Marks the seat that uses this device as (dis)connected. Returns the seat, if any. */
  setConnected(deviceId: string, connected: boolean): PlayerSlot | undefined {
    const slot = this.slotOfDevice(deviceId);
    if (slot && slot.connected !== connected) {
      slot.connected = connected;
      this.emit();
    }
    return slot;
  }

  /** One tick of input for a seat. Bots and disconnected seats get a neutral frame. */
  inputFor(slot: PlayerSlot): InputFrame {
    if (slot.isBot || !slot.deviceId || !slot.connected) return this.neutral;
    return this.deps.sample(slot.deviceId);
  }

  /** Copies of the seats, for a MatchConfig that must not change mid-match. */
  snapshot(): PlayerSlot[] {
    return this.list.map((s) => ({ ...s }));
  }

  onChange(cb: SessionListener): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private insert(slot: PlayerSlot): void {
    slot.variant = this.freeVariant(slot.characterId, slot.index);
    this.list.push(slot);
    this.list.sort((a, b) => a.index - b.index);
    this.emit();
  }

  private freeIndex(): number {
    for (let i = 0; i < MAX_PLAYERS; i++) if (!this.slot(i)) return i;
    return -1;
  }

  private freeVariant(id: CharacterId, exceptIndex: number): number {
    const used = new Set(this.list.filter((s) => s.index !== exceptIndex && s.characterId === id).map((s) => s.variant));
    for (let v = 0; v < VARIANT_COUNT; v++) if (!used.has(v)) return v;
    return 0;
  }

  private usedIds(): Set<CharacterId> {
    return new Set(this.list.map((s) => s.characterId));
  }

  private defaultPick(index: number): CharacterId {
    const used = this.usedIds();
    const ids = this.deps.characterIds;
    const preferred = DEFAULT_PICKS[index];
    if (preferred && ids.includes(preferred) && !used.has(preferred)) return preferred;
    return ids.find((id) => !used.has(id)) ?? ids[0];
  }

  private botPick(): CharacterId {
    const used = this.usedIds();
    const free = this.deps.characterIds.filter((id) => !used.has(id));
    const pool = free.length > 0 ? free : this.deps.characterIds;
    const r = this.deps.random ? this.deps.random() : 0;
    return pool[Math.floor(r * pool.length) % pool.length];
  }

  private emit(): void {
    for (const cb of [...this.listeners]) cb();
  }
}
