# Budget Grocery List

A grocery list that adds up as you go and remembers what you paid last time. Works offline, with no account.

## Features

- **Running total:** list total, cart total and what is left of the budget stay in view while you shop.
- **Price memory:** finish a trip and the app keeps each price. Next time it fills in the last price, warns when something costs more than you usually pay, and shows which of your stores was cheapest.
- **Spending:** six months of totals, average trip, how often you stayed within budget, and CSV download.
- **Fast entry:** type `2 milk $3.50, eggs, bread`, paste a recipe's ingredients, speak, or tap a staple.
- **Several lists:** create, rename and delete, with undo.
- **Share:** a link carries a copy of the list. It opens as a new list and never replaces the other person's.
- **Compare online:** price-sorted searches at Amazon, Walmart and Target, and a unit price calculator.
- **AI (optional):** ingredients for meals you name, ways to spend less, and dinner ideas. Hidden unless configured.

## Limits

- Lists and history live in one browser. There is no sync, so use "Back up everything" before clearing browser data.
- Prices are the ones you type. The app does not read store prices.

## Development

```bash
npm install
npm run dev
```

| Command | Description |
|---------|-------------|
| `npm run build` | Production build with the offline service worker |
| `npm run lint` | ESLint |
| `npm test` | Unit tests: lists, prices, sharing, AI proxy |
| `npm run test:e2e` | Browser tests on desktop and phone (`npx playwright install chromium` first) |

## AI setup

| Variable | Where | Purpose |
|----------|--------|---------|
| `VITE_GEMINI_PROXY_URL` | Build | Set to `/api/gemini` to use the proxy |
| `GEMINI_API_KEY` | Vercel (server) | Key used by `api/gemini.js` |
| `GEMINI_MODEL` / `VITE_GEMINI_MODEL` | Optional | Defaults to `gemini-flash-latest` |
| `VITE_GEMINI_API_KEY` | Local only | Calls Gemini from the browser. The key ends up in the built site. |

The proxy accepts only this site's three requests, and 20 per address every 10 minutes. That count is kept in memory per server instance, so set a spending limit on the Google account too.

## Deployment

### GitHub Pages

1. Repo **Settings → Pages**: set **Source** to **GitHub Actions** (not “Deploy from a branch”).
2. Push to `main` or `master`; the **Deploy to GitHub Pages** workflow builds with the correct `base` path (`/<repo-name>/`).
3. Site URL: `https://<owner>.github.io/budget-grocery-list/` (for this repo, owner is your GitHub user or org).

AI on GitHub Pages would put your key in the public site, because Pages has no server. Use Vercel with the proxy for that. To do it anyway, add the key under **Settings → Secrets and variables → Actions**, then wire them into the deploy workflow as `env` on the Build step if you want AI features on the hosted site (keys in the client bundle are only appropriate for personal/low-risk use).

### Other hosts

Static output is in `dist/` after `npm run build`. For **Vercel**, include `vercel.json` (SPA rewrite) and optionally `api/gemini.js` for the proxy. For a root URL (not `/<repo>/`), build with default `base` (local build or set `GITHUB_ACTIONS` unset).

## CI

Lint, unit tests, build and browser tests run on every pull request.

## Docs

`PRD.md` and `ROADMAP.md` hold earlier plans. The code and this README are the source of truth.
