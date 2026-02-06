# Autonomous Football Prediction Agent

Autonomous CLI Football Prediction Agent is a fully server-rendered Next.js 14 experience that compiles 30 consecutive days of SportyBet-ready football picks. The model ingests live fixtures, standings, and historical data from [TheSportsDB](https://www.thesportsdb.com/) to surface low-risk, high-confidence markets across the Premier League, Championship, League One, La Liga (1 & 2), Belgian Pro League, Turkish Super Lig, and other elite European competitions when needed.

## Highlights

- **30-day coverage** – minimum of five vetted predictions per day with confidence scoring.
- **SportyBet compliance** – outputs only Double Chance, O/U goal lines, and team-specific unders.
- **Transparent reasoning** – bullet summaries for H2H, recent form, home/away splits, and goal trends.
- **API first** – `/api/predictions` returns the same dataset consumed by the dashboard.
- **Autonomous heuristics** – blends form curves, standings gap, scoring cadence, and concession profiles.
- **Broad league support** – core English/Spanish/Belgian/Turkish tiers plus major European cups and select global leagues (MLS, Liga MX, Argentina, Brazil, Japan) to keep quiet matchdays above the five-pick threshold.

## Stack

- Next.js 14 (App Router, TypeScript, server components)
- `date-fns`, `p-limit`, `lru-cache` for scheduling, concurrency management, and memoisation
- Native `fetch` against TheSportsDB public endpoints

## Setup

```bash
npm install
npm run dev
```

Visit `http://localhost:3000` to explore the dashboard.

### Quality Gates

```bash
npm run lint
npm run build
```

Both commands must pass before deploying.

## API Contract

```
GET /api/predictions?days=30&min=5
```

- `days` – number of future days to compute (1–45, default 30)
- `min` – minimum predictions per day (1–12, default 5)

Response payload includes day blocks, per-match reasoning, and SportyBet market labels.

## Data Sources

| Endpoint                               | Purpose                                      |
| -------------------------------------- | -------------------------------------------- |
| `eventsseason.php`                     | Complete season fixture list & results       |
| `eventsnextleague.php`                 | Upcoming fixtures per league                 |
| `lookuptable.php`                      | Live league standings and form strings       |
| `searchevents.php?e=TeamA_vs_TeamB`    | Head-to-head history across recent seasons   |

## Deployment (Vercel)

```bash
npm run build
vercel deploy --prod --yes --token $VERCEL_TOKEN --name agentic-cd336572
```

Verification:

```bash
curl https://agentic-cd336572.vercel.app
```

Retry up to three times with short delays if DNS propagation is pending.

## Extending

- Add environment variables in `.env.local` to integrate premium data feeds.
- Schedule the `/api/predictions` endpoint via Vercel Cron or an external orchestrator for persistence.
- Extract UI components into `src/components` when expanding the dashboard.
