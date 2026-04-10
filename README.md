# Focus Music — Generative Ambient & Focus Sessions

A browser-based generative music engine for deep focus, calm study, and relaxation. Prioritises **audio quality and long-form listening experience** over visual polish.

---

## Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

Open `http://localhost:5173` (dev) or `http://localhost:4173` (preview) in your browser.

**Headphones recommended.** The sub layer and stereo reverb are most effective on headphones or good speakers.

---

## Presets

| Preset | Key/Scale | BPM | Character |
|---|---|---|---|
| **Deep Focus** | A Dorian | 62 | Sustained drones, no melody — for flow-state entry and maintenance |
| **Calm Study** | C Major Pentatonic | 56 | Warm pad with soft arpeggios — reading and light focus work |
| **Night Flow** | D Natural Minor | 48 | Very dark and sparse — late-night sessions, winding down |
| **Relax / Wind Down** | F Lydian | 42 | Dreamlike, minimal — rest, meditation, sleep preparation |
| **Pomodoro Focus** | E Dorian | 70 | Rhythmic texture pulses — maintain alertness in 25-min work blocks |

---

## Controls

### Harmony
- **Key** — root note of the current key (all 12 semitones)
- **Scale** — mode/scale selection (Dorian, Natural Minor, Major, Lydian, etc.)
- **Tempo** — BPM range 30–90; all focus-friendly

### Music
- **Energy** — overall intensity; raises layer gains and dynamics
- **Density** — melodic activity; how often notes/phrases are triggered
- **Variation** — probability of phrase mutation (register shifts, passing tones, phrase length changes)
- **Brightness** — tilt EQ; 0 = dark/warm, 1 = bright/airy

### Layers (toggle individually)
- **Pad** — FM-synthesised sustained chord pad (main harmonic foundation)
- **Texture** — triangle-oscillator upper-register shimmer
- **Motif** — scale-constrained melodic phrases with delay echo
- **Sub** — pure-sine sub bass root support
- **Noise** — pink noise atmospheric bed (barely audible, adds air)

### Session Seed
Enter any integer to reproduce an exact session. **Random** picks a new seed. The same seed + same parameters always generates the same evolving texture.

---

## Transport & Recording

| Button | Action |
|---|---|
| ▶ Play | Start session (first play initialises Web Audio — requires user gesture) |
| ⏸ Pause / Resume | Freeze/continue the session clock |
| ■ Stop | Stop playback and reset session clock |
| ● Rec | Record live audio to file (WebM/Ogg); click again to stop and download |

The session phase bar (bottom of timer) shows macro-evolution progress over the session.

---

## Audio Quality Details

### Synthesis Chain

```
Pad layer:    FMSynth PolySynth → LPF (LFO-modulated) → Reverb (8s) → Master Bus
Texture:      PolySynth (triangle) → HPF → Tremolo → Reverb (6s) → Master Bus
Motif:        Synth (triangle) → LPF → FeedbackDelay (dotted 8th) → Reverb (4s) → Master Bus
Sub:          Synth (sine) → LPF @120Hz → Master Bus
Noise:        PinkNoise → BPF @800Hz → LFO gain (breathing) → Master Bus

Master Bus:   Reverb (6s, pre-delay 80ms) → Chorus (stereo width) → EQ3 (warmth tilt)
              → Compressor (2:1, slow attack) → Limiter (-0.5 dBFS) → Output
```

### Long-form Evolution

The `EvolutionEngine` drives three time-scales:

1. **Micro** (per-note) — probabilistic note selection within chord tones vs passing tones
2. **Meso** (4–12 bars) — chord changes along a curated progression; density drift
3. **Macro** (full session) — sinusoidal energy arc: sparse start → gradual build → peak → gentle wind-down

Chord changes are gradual (pad uses long attack/release); no abrupt transitions.

### Tips for Best Output Quality

- **Use headphones** — sub bass, stereo chorus, and reverb depth only work with stereo playback
- **Let sessions run for 20+ minutes** — the evolution engine takes time to develop
- **Start with a preset, then adjust** — presets are tuned starting points
- **Low density + low variation = meditative** — good for entry into deep focus
- **Raise variation after 15–20 min** — prevent listener fatigue with added phrase mutation
- **Session seed** — found a session you love? Note the seed to replay it exactly
- **Brightness 0.3–0.45** — warmest output; easiest for long listening sessions
- **Use Pomodoro Focus for active work** — higher BPM and texture pulses maintain alertness

### Exporting Sessions

Click **● Rec** to start recording and **● Stop Rec** to finish. The session is saved as a `.webm` audio file.

To convert to WAV/MP3:
```bash
# Using ffmpeg
ffmpeg -i focus-session-TIMESTAMP.webm session.wav
ffmpeg -i focus-session-TIMESTAMP.webm -q:a 2 session.mp3
```
Or open in Audacity, VLC, or any DAW that supports WebM/Ogg.

---

## Architecture

```
src/
  engine/
    index.ts        AudioEngine — orchestrates all layers, transport, evolution
    harmony.ts      Scale intervals, chord progressions, MIDI note utilities
    seed.ts         Mulberry32 seeded PRNG for reproducible sessions
    evolution.ts    Long-form macro/meso evolution engine
    fx.ts           Master bus FX chain (reverb, chorus, EQ, compressor, limiter)
    layers/
      pad.ts        FM pad synthesiser
      texture.ts    Upper-register shimmer
      motif.ts      Melodic phrase generator
      sub.ts        Sub bass
      noise.ts      Pink noise atmospheric bed
  presets/
    index.ts        5 quality-tuned presets
  export/
    recorder.ts     MediaRecorder-based session capture
  components/
    Controls.tsx    Parameter sliders + key/scale/layer controls
    PresetSelector.tsx  Preset buttons
    TransportBar.tsx    Play/pause/stop/record + timer
  App.tsx           Root component, engine lifecycle management
  types.ts          TypeScript type definitions
```

---

## Stack

- **React 18** + TypeScript — UI
- **Vite 5** — build tooling
- **Tone.js 14** — Web Audio synthesis, scheduling, effects

---

## Development Notes

- All pitch decisions are scale-constrained — random note selection never sounds dissonant
- The `SeededRng` PRNG ensures deterministic sessions; same seed = same output
- Parameters ramp smoothly (Tone.js `.rampTo()`) — no clicks or zipper noise
- Tone.js `lookAhead = 100ms` provides stable timing without perceivable latency
- The master bus limiter at -0.5 dBFS prevents any output clipping regardless of settings
