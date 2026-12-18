# Karachi Smart Shop Manager

A lightweight, local-first, offline-capable retail sales management web application built for small shop owners in Karachi, Pakistan.

## Stack

- **React 19 + TypeScript + Vite**
- **Tailwind CSS v4** (dark mode default, light mode supported)
- **Dexie.js + IndexedDB** (persistent browser-based storage)
- **Recharts** (interactive financial charts)
- **Lucide React** (icons)
- **vite-plugin-pwa** (offline caching after initial load and installability)

## Key Guarantees

- **Local-first & free to run:** No compulsory accounts, no paid APIs, and no external database required.
- **Exact PKR arithmetic:** Prices and totals are stored and computed as integer paisa (with `BigInt` aggregation) to avoid floating-point drift.
- **Karachi local calendar dates:** Transaction dates are stored as canonical `YYYY-MM-DD` local calendar dates in `Asia/Karachi` and formatted as `DD-MM-YYYY` by default.
- **Recorded sales revenue only:** Because purchase costs are not collected, the application never labels recorded sales revenue as profit or net income.
- **Backup safety:** JSON backups are validated (including per-record `quantity × unit price` checks and duplicate-ID checks) before modifying IndexedDB, and replacements require explicit confirmation. Local browser storage does not protect against device loss or clearing browser data — export JSON backups periodically.

## Scripts

```bash
# Install dependencies
npm install

# Run locally in development (port 3000)
npm run dev

# Run automated tests (financial math, dates, validation, IndexedDB CRUD, backups)
npm test

# Type-check with TypeScript
npm run lint

# Build production bundle (outputs to dist/)
npm run build

# Preview production build locally
npm run preview
```

## Deploying to Netlify

`netlify.toml` and `public/_redirects` are already configured:

1. Push the repository to GitHub/GitLab or drag-and-drop `dist/` after running `npm run build`.
2. Build command: `npm run build`
3. Publish directory: `dist`

## Documented Assumptions

- **Weekly reports & analytics:** Use Monday–Sunday calendar weeks for consistent week-over-week comparison.
- **Dashboard "This Week's Sales" card:** Shows the rolling last 7 days (inclusive of today in `Asia/Karachi`), with the exact date span displayed directly beneath the figure.
- **Item grouping:** Aggregations and suggestions match item names case- and whitespace-insensitively while displaying the most recently recorded casing. Editing or renaming an item on one transaction never changes previously recorded transactions.
