# Riftdweller

Local-first deck builder for the [Riftbound](https://playriftbound.com) TCG.

Search the live card pool, assemble a legal constructed list (1 Legend + 1 Chosen Champion + 40-card Main Deck + 12-card Rune Deck + up to 3 Battlefields), see legality and stats, persist decks on-device, and export JSON or plain text.

**This is an unofficial fan project.** It is not affiliated with, endorsed by, or associated with Riot Games or Riftbound. Card data comes from the public [RiftScribe](https://riftscribe.gg) API. No Riot assets are rehosted here; card images are hotlinked from the RiftScribe CDN.

## Setup

Install [Docker Desktop](https://www.docker.com/products/docker-desktop/). No secrets or API keys are required.

```bash
docker compose up --build -d
```

Open [http://hermes:3006](http://hermes:3006) from another device on the network, or [http://localhost:3006](http://localhost:3006) directly on Hermes. The first visit crawls the public card list through the local `/api/proxy` route and stores it in IndexedDB (~1,180 cards). Later visits paint from that cache.

| Command | What it does |
| --- | --- |
| `docker compose up --build -d` | Build and start Riftdweller on port 3006 |
| `docker compose logs -f app` | Follow application logs |
| `docker compose down` | Stop and remove the container |
| `PORT=8080 docker compose up -d` | Serve on a different host port (macOS/Linux) |
| `$env:PORT=8080; docker compose up -d` | Serve on a different host port (PowerShell) |

## How to use the builder

Desktop and tablet use a split view: card browser on the left, five-zone deck panel on the right. Below `md` a **Browse / Deck / Stats** control stacks the same panes.

1. **Find cards.** Type in the search box (name or id, 150 ms debounce). Filters AND across facets and OR within a facet. **Show variants** and **Show tokens** are off by default.
2. **Add cards.** Click a tile to add it to the matching zone (Legend, Champion crown, Main, Runes, Battlefields). Shift-click adds up to three legal copies. Magnifier or a long-press opens a cache-first preview.
3. **Edit quantities.** Use `+` / `−` on a Main or Rune row. Focus the row and use the keyboard:
   - `+` or `=` increment
   - `-` decrement
   - `1` / `2` / `3` set that many copies
   - `Backspace` decrement (or remove a single-slot row)
   - `c` clear the row
4. **Save.** Header **New / Save / Save As / Load / Delete** writes named lists to `localStorage`. The open draft autosaves. New and Load confirm if the draft is dirty.
5. **Check legality.** The sticky banner flags missing pieces, counts, the 3-copy name cap (Main + Chosen Champion), domain identity, banned cards, and battlefield warnings. Domain counts and the energy curve sit in the deck panel (or the Stats tab on small screens).

## Cache and refresh

- The full mapped pool lives under the IndexedDB key `riftdweller:cards:v1`.
- A cache hit paints the builder immediately. If the cache is older than 24 hours or `X-Total-Count` has drifted, a background refresh runs without blocking the UI.
- **Refresh** in the header does a blocking crawl with `Fetching n/total` on the chip. The builder stays mounted.
- If the crawl fails but a cache exists, the chip reads `Offline · cached …` and a toast keeps you on the cached pool.
- **Clear card cache** on the route error screen deletes the IndexedDB pool (not saved decks) so a bad cache cannot brick the app.

## Collection

Open [http://hermes:3006/collection](http://hermes:3006/collection) (or use **Collection** in the header). This is a binder of **owned printings**, not a second deck.

- Quantities are per card id (OGN vs VEN reprint vs alt-art). The builder rolls those up by name when it asks “do I own enough?”
- An empty binder is **not tracking**. The builder stays green until you set at least one quantity. After that it warns only for names you have counted, plus a summary of the rest of the list. It never blocks adding cards.
- **All / Owned / Missing** filter printings. Set completion follows **Show variants / Show tokens** only — search does not change the percents.
- **Import / Export** exports JSON (`riftdweller:collection:v1`) or text lines like `2 Jinx, Demolitionist (OGN #30)`. Collection import accepts CSV and legacy Excel `.xls` files, with pasted text/JSON retained for compatibility. **Download CSV/XLS template** writes the full cached pool with quantity `0`; change `0` to `1`–`99` for cards you own and Merge or Replace. Rows left at `0` are skipped. Merge updates listed printings; Replace wipes the binder (and can recover an unreadable future schema).

The binder is stored in `localStorage` under `riftdweller:collection:v1`. **Clear card cache** does not delete it.

## Export

**Export** copies or downloads:

- **JSON** — the full hydrated deck (cards, quantities, notes).
- **Text** — one `qty<space>name` line per entry, e.g. `3 Jinx, Demolitionist`.

**Import** pastes that same text list (or a JSON export). Reprint names such as `Jinx, Demolitionist` need a printing pick (OGN vs VEN). Collection lines with `(SET #)` will not resolve.

**Share** copies a `/#d=` link. Anyone with the link can load the list in their browser after the card pool is ready. It is not saved to Decks until you Save. Opening `/collection#d=` is ignored.

## Offline

**Definition of done:** the Docker container is already running, RiftScribe is unreachable, and IndexedDB has a pool. Search, build, validate, save, and export keep working. Images are best-effort.

There is no service worker. A hosted cold reload with the network off will fail to load the Next document and `/api/proxy`; that is accepted. First visit still needs the network to fill the cache.

### Manual checks

- After the first successful fetch, disable the network: search, edit quantities, save, and export still work; images may break.
- Resize through `md` (5/5 split, 2-column tiles) and `lg` (7/5 split, sticky deck panel).
- Refresh the pool and confirm the open draft still hydrates.

## Push

This repo is [`dustinholdfast/riftdweller`](https://github.com/dustinholdfast/riftdweller). After committing:

```bash
git push -u origin HEAD
```

Open a pull request against `main`.

## Disclaimer

Unofficial fan project. Riftbound and related marks are property of their respective owners. Card data and images come from RiftScribe; nothing here is official or tournament-certified.
