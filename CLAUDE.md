# Claude Instructions — leonsomov.com

## What This Is

Personal ambient synth website. The page IS the instrument — XY cursor position controls sonic character.

- **X axis** = filter cutoff (dark ↔ bright)
- **Y axis** = reverb wet (intimate ↔ vast)
- Character changes, not just volume. Different XY positions = different sonic worlds.

## Tech Stack

- React 19 + TypeScript + Vite
- Tone.js for Web Audio synthesis
- Zustand for state management
- React Router for pages

## Project Structure

```
src/
  engine/       — Audio engine, synthesis, effects
  worklets/     — AudioWorklet processors
  components/   — React UI components
  composition/  — Musical logic, note generation
  modules/      — Synth modules
  pages/        — Route pages
  theme/        — Visual styling
  types/        — TypeScript types
```

## Development

```bash
npm run dev      # Vite dev server
npm run build    # tsc -b && vite build
npm run preview  # Preview production build
```

## Design Principles

- Notes arrive like thoughts (2–8s intervals), thick detuned pads, breath-like envelopes
- Eno/Glass/SAW/Hainbach/Tibetan singing bowl references
- NOT a random generator — musical intent matters
- NOT sad monophonic — rich polyphonic textures
- NOT just brightness changes — full character transformation across XY space

## Code Style

- TypeScript strict mode
- Functional React components
- Keep audio engine decoupled from React rendering
