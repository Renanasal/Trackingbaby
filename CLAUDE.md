# CLAUDE.md

## Project Overview

Baby Tracker — a Next.js web app for logging and analyzing a baby's feeding and sleep patterns. Uses statistical analysis (weighted moving averages) to predict next feeding/sleep times. Data is stored in a local SQLite database.

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript 5 (strict mode)
- **UI**: React 18, Tailwind CSS 3.4
- **Charts**: Recharts
- **Database**: SQLite via better-sqlite3 (WAL mode, foreign keys enabled)
- **IDs**: UUID v4

## Project Structure

```
src/
├── app/
│   ├── api/
│   │   ├── babies/route.ts      # CRUD for baby profiles
│   │   ├── feedings/route.ts    # CRUD for feeding entries
│   │   ├── sleep/route.ts       # CRUD for sleep sessions
│   │   └── predictions/route.ts # Prediction endpoints
│   ├── layout.tsx               # Root layout
│   ├── page.tsx                 # Main page (dashboard, feeding, sleep tabs)
│   ├── globals.css              # Global styles + Tailwind utility classes
│   └── fonts/                   # Geist font files
└── lib/
    ├── db.ts                    # Database connection, schema init, queries
    └── predictions.ts           # Statistical prediction engine
```

## Commands

```bash
npm run dev      # Start dev server (localhost:3000)
npm run build    # Production build
npm run start    # Start production server
npm run lint     # ESLint (next/core-web-vitals + next/typescript)
```

No test framework is configured.

## Database

- **File**: `baby-tracker.db` in project root (gitignored)
- Auto-initializes schema on first connection
- Tables: `babies`, `feedings`, `sleep_sessions`
- All IDs are UUID v4 strings (TEXT PRIMARY KEY)
- Timestamps stored as ISO 8601 strings
- Feeding types: `'breast' | 'bottle' | 'solid'`
- Sleep quality: `'good' | 'fair' | 'poor'`

## API Routes

All routes are in `src/app/api/` using Next.js Route Handlers.

| Endpoint | Methods | Key params |
|---|---|---|
| `/api/babies` | GET, POST | POST: `name`, `birth_date` |
| `/api/feedings` | GET, POST, DELETE | GET: `baby_id`; POST: `baby_id`, `type`, `started_at`; DELETE: `id` |
| `/api/sleep` | GET, POST, DELETE | GET: `baby_id`; POST: `baby_id`, `started_at`; DELETE: `id` |
| `/api/predictions` | GET | `baby_id`, optional `type` (`feeding`/`sleep`/`summary`/`trends`) |

## Code Conventions

- **Imports**: Use `@/*` path alias for `src/` directory imports
- **Components**: `"use client"` directive on client components; the main page is a single client component with tab-based navigation
- **Naming**: camelCase for variables/functions, PascalCase for types/interfaces
- **Types**: All data structures have explicit TypeScript interfaces (Baby, Feeding, SleepSession, Prediction, etc.)
- **Error handling**: Early returns with HTTP status codes (400 bad request, 201 created, 404 not found)
- **Styling**: Tailwind utility classes; reusable classes defined in `globals.css` (`.card`, `.btn-primary`, `.btn-danger`, `.input-field`)
- **Color scheme**: Rose for feeding, teal for sleep, indigo for actions

## Architecture Notes

- Single-page app with three tabs: Dashboard, Feeding, Sleep
- Predictions require minimum 3 data entries
- Prediction engine uses weighted moving average with exponential decay (recent data weighted higher)
- Confidence scores derived from coefficient of variation (stdDev / mean)
- Sleep pattern analysis distinguishes nighttime (19:00-07:00) vs daytime
- API routes return max 50 entries per query, ordered by most recent
- No authentication — designed for personal/single-user use
