# Caltech Schedule Forge

Caltech Schedule Forge is a small React + TypeScript app built for OpenAI Build Week with Codex and GPT-5.6. It turns a plain-English course request into a calendar view and structured JSON schedule arrays using a strict local course catalog.

The project is intentionally deterministic: every generated event must come from the catalog in `src/catalog.ts`, so the app can show how a Codex-built workflow avoids invented classes while still producing useful schedule logic.

## Features

- Plain-text request parser for course codes, subjects, and keywords.
- Strict catalog-backed course selection.
- Lecture, recitation, and lab block rendering.
- Conflict detection for overlapping time blocks.
- Preference flags for 9am starts, Friday afternoon blocks, compact weeks, and walking distance.
- Copyable JSON schedule arrays grouped by weekday.
- Responsive calendar UI for the Devpost demo.

## Tech stack

- React
- TypeScript
- Vite
- Custom CSS
- Built with Codex and GPT-5.6 during OpenAI Build Week

## Run locally

```bash
pnpm install
pnpm dev
```

Open the URL printed by Vite, usually `http://localhost:5173/`.

## Build

```bash
pnpm build
```

## Demo flow

1. Start with the default request: `I need CS 1, Ma 1a, and Ph 1a.`
2. Toggle the 9am and Friday afternoon constraints.
3. Show the selected courses and calendar blocks.
4. Copy the generated JSON schedule arrays.
5. Use the presets to show how different plain-text requests change the result.

## Notes for judges

This project was created from an empty workspace using Codex with GPT-5.6. The scheduler logic, catalog structure, React UI, and Devpost submission copy were generated and refined during the Build Week window.

Codex accelerated the workflow by creating the typed course catalog, schedule scoring logic, conflict detection, responsive React calendar, Sites deployment build, and submission assets. The key implementation decision was to use deterministic TypeScript data contracts so the app can parse flexible requests without inventing classes.

The app does not call a live Caltech API yet. The next step would be to connect REGIS data for real-time seat availability and official room/time updates.
