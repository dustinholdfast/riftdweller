# Riftdweller

Local-first deck builder for the [Riftbound](https://playriftbound.com) TCG.

Search the live card pool, assemble a legal constructed list (1 Legend + 1 Chosen Champion + 40-card Main Deck + 12-card Rune Deck + up to 3 Battlefields), see legality and stats, persist decks on-device, and export JSON or plain text.

**This is an unofficial fan project.** It is not affiliated with, endorsed by, or associated with Riot Games or Riftbound. Card data comes from the public [RiftScribe](https://riftscribe.gg) API.

## Setup

No secrets or API keys are required.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server (Turbopack) |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest (unit tests land in later PRs) |

## Push

This repo is [`dustinholdfast/riftdweller`](https://github.com/dustinholdfast/riftdweller). After committing:

```bash
git push -u origin HEAD
```

Open a pull request against `main`.

## Disclaimer

Unofficial fan project. Riftbound and related marks are property of their respective owners. No Riot assets are rehosted here.
