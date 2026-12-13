# Music notation

All music in Action Arcade is original and synthesised at runtime by `src/core/audio`.
A track is a TypeScript object (`TrackDef` in `src/core/audio/types.ts`). It has:

- **instruments**: one entry per channel (lead, bass, drums, ...).
- **patterns**: named blocks of music. Each pattern gives a notation string per channel.
  A channel left out of a pattern is silent in it.
- **order**: the pattern names in play order. `loopFrom` is the order index the loop
  returns to, so an intro can play once.

```ts
export const demo: TrackDef = {
  id: 'demo', title: 'Demo', key: 'C major', bpm: 120,
  instruments: { lead: lead(), bass: bass(), drums: kit() },
  patterns: {
    A: {
      lead:  'C5:4 E5:4 G5:8 | A5:2 G5:2 E5:4 C5:8',
      bass:  pump('C2') + ' | ' + pump('F2'),
      drums: 'k...s...k.k.s... | k...s...k.k.s.ss',
    },
  },
  order: ['A', 'A+5'],   // second time a fourth higher
};
```

## Grid

- One **step** is a sixteenth note (`stepsPerBeat: 4`, `beatsPerBar: 4` → 16 steps per bar).
- `|` separates bars. **Every bar must be exactly one bar long**; the validator names the
  pattern, channel and bar that is wrong.
- All channels of a pattern must have the same length.

## Tone channels (`kind: 'tone'`)

Tokens are separated by spaces.

| Token | Meaning |
|---|---|
| `C5` `F#3` `Bb4` | a note (C4 = middle C = MIDI 60), one step long |
| `C5:4` | a note four steps long (a quarter note) |
| `-` / `-:3` | tie: extend the previous note by 1 / 3 steps |
| `.` / `.:8` | rest for 1 / 8 steps |
| `^E5:2` | slide (portamento) into E5 from the previous note |
| `C5!` / `C5:4!` | accent (louder) |
| `C5_` / `C5:2_` | soft (ghost note) |

Lengths: `:1` 16th, `:2` 8th, `:3` dotted 8th, `:4` quarter, `:6` dotted quarter, `:8` half,
`:16` whole bar.

## Arp channels (`kind: 'arp'`)

Same tokens, but each note is a **chord symbol**: root, one-digit octave, quality.

`C4` (C major from C4), `A3m`, `G37`, `F4maj7`, `D4m7`, `A35` (power chord), `E4sus4`,
`B3dim`, `C4aug`, `C46`, `D4m6`, `C4add9`, `A3m9`, `E4sus2`.

The instrument's `arp` setting decides how a chord plays:

- `mode: 'up' | 'down' | 'updown'` with `rate` (steps per arp note) — a classic chip
  arpeggio; `octaves: 2` spans two octaves. A tie keeps the figure cycling.
- `mode: 'chord'` — all notes at once, for pads and stabs (use with rests for rhythm).

## Drum channels (`kind: 'drums'`)

One character per step, spaces ignored, `|` between bars, `.` = nothing.
Uppercase = accented hit. Use several drum channels (e.g. `drums` and `hats`) to play hits
at the same time.

| Char | Sound | Char | Sound |
|---|---|---|---|
| `k` | kick | `t` `m` `f` | high / mid / floor tom |
| `s` | snare | `b` `n` | bongo / low conga |
| `h` | closed hat | `w` | cowbell |
| `o` | open hat | `e` | timbale |
| `c` | crash | `z` | shaker |
| `r` | ride bell | `x` | rimshot / tick |
| `p` | clap | | |

The kit is defined in `src/core/audio/drumKit.ts`.

## Order and transposition

`'B+2'` plays pattern B two semitones up; `'A-12'` an octave down. Drums are not transposed.

## Instruments

Presets live in `helpers.ts` (`lead`, `harmony`, `bass`, `arp`, `stabs`, `kit`). Useful fields:
`wave` (`pulse`, `square`, `triangle`, `saw`, `sine`), `duty` (pulse width), `volume`,
`env` (a/d/s/r), `gate` (how much of the note is held), `vibrato` (rate Hz, depth semitones,
delay s), `slide` (glide time), `echo` (send to the track echo), `detune` (second oscillator, cents),
`octave` (shift the channel; handy for doubling a line), `pan`, `range` (checked by tests).

Track-level: `swing` (0..0.5 delays every off-beat sixteenth), `echo: { beats, feedback, wet }`,
`volume` (loudness trim), `loop: false` for jingles.

## Rules for new tracks

- Original melodies only. No quoting existing games, films or songs.
- Loops are 40–90 s; jingles 1–8 s (enforced by `tests/unit/core-audio`).
- Keep track loudness in line with the others: the tests render every track offline and
  check peak and RMS. Adjust `volume` if a new track fails the balance test.
- Register the track in `index.ts`.
