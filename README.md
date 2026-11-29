# ENDGAME — Chess Edit Studio

A React + TypeScript browser app that imports PGN chess games, reconstructs the moves, optionally analyzes positions with Stockfish, creates a reference-inspired vertical edit, previews it, and exports a real video file.

## Reference direction

The supplied clips were used as the style guide: near-black/charcoal compositions, thin horizontal evaluation-grid lines, multiple coloured flowing evaluation traces, compact player labels, monochrome editorial portrait treatments, serif title cards, and sharp transitions between analysis and decisive chess moments. Upload transparent player cutouts to bring the intro closer to the supplied portrait scenes.

## Features

- PGN file import and pasted PGN support.
- Reads player names, ratings, result, event/date/site and opening tags when present.
- Reconstructs every move and position from the PGN using `chess.js`.
- Real Stockfish 17 browser-worker analysis (loaded from jsDelivr); engine scores are converted to White's point of view.
- Conservative engine-evaluation moment tags (blunder/mistake, best-move candidate and sacrifice candidate). These are not official Chess.com/Lichess classifications. The app deliberately does not fabricate “brilliant” or “great” badges.
- Full game, best moments, checkmate, short and custom edit modes.
- Editable duration, title, monochrome treatment, notation, evaluation labels, player portraits and soundtrack.
- Live preview, scene navigation and timeline seeking.
- 9:16 / 1080×1920 / 60 FPS canvas capture. Exports MP4 when the browser supports MP4 recording; otherwise exports WebM.
- Responsive dark editing interface.

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

Build for production:

```bash
npm run build
npm run preview
```

The production output is in `dist/`.

## GitHub Pages

This project uses Vite's relative `base: './'`, so it can be deployed from a GitHub Pages project subpath. Build with `npm run build` and publish the contents of `dist/` using GitHub Actions or the Pages deployment workflow.

Example GitHub Actions workflow (`.github/workflows/deploy.yml`):

```yaml
name: Deploy ENDGAME
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: true
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm install
      - run: npm run build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist
  deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    needs: build
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

## Analysis notes and limitations

- Stockfish is a genuine chess engine. The first analysis requires an internet connection to load its Web Worker from jsDelivr. If the CDN is blocked or the browser disallows the worker, the app reports an error instead of presenting invented engine results.
- Analysis depth is currently 10 for predictable browser performance. Longer games can take time because each position is analyzed sequentially.
- “Brilliant” and “great” are not universal engine-native categories. This app does not claim to reproduce proprietary classification systems. Its positive labels are explicitly heuristic candidates and should not be treated as official annotations.
- PGNs without `[Opening]` or `[ECO]` tags display the opening move sequence rather than guessing an opening name.
- MP4 recording is browser-dependent. Chrome/Edge commonly export WebM; MP4 is selected only when the browser reports native support. The output is a genuine encoded video, not a mock download.
- Uploaded portraits and music are used locally in the current browser session. They are not uploaded to a server.
- The preview and export use a canvas-based renderer. The reference clips themselves are not copied into the output; the app reproduces their visual language using the imported game's real positions and engine data.

## Project structure

```text
src/
  App.tsx                 Main editor UI, import, analysis, playback and export
  types.ts                Shared game, scene and settings types
  lib/
    pgn.ts                PGN parsing and position reconstruction
    stockfish.ts          Stockfish UCI Web Worker integration
    edit.ts               Automatic scene selection and timing
    render.ts             1080×1920 canvas scene renderer
  styles.css              Responsive dark editor UI
```

## Browser support

Use a current Chromium-based browser for the most reliable Web Worker, Canvas capture, MediaRecorder and audio behavior. Video export requires a secure context (HTTPS or localhost) and browser support for `canvas.captureStream()` and `MediaRecorder`.
