# Personal Tracker — Frontend

Angular web client for Personal Tracker, a flexible personal data-management application supporting custom schema collections, filtering, aggregations, CSV/Excel import, public sharing, and team collaboration.

## Tech Stack

- **Framework:** Angular 22 (`@angular/core`, standalone components, signals, `httpResource`)
- **UI Library:** NG-ZORRO (`ng-zorro-antd` 22) and `@ant-design/icons-angular`
- **Styling:** Tailwind CSS 4 (`@tailwindcss/postcss`) with semantic CSS custom properties
- **PWA:** `@angular/service-worker` and Web Share Target (`manifest.webmanifest`)
- **Data Parsing:** `papaparse` (CSV) and `read-excel-file` (`.xlsx` / Excel)
- **Calendars:** `jalali-moment`
- **Language:** TypeScript 6

## Features

- **Custom Collections & Records:** Create trackers with typed fields (`Text`, `LongText`, `Number`, `Currency`, `Date`, `DateTime`, `Boolean`, `Select`, `MultiSelect`, `Rating`, `Reference`, `MultiReference`, and `Url`).
- **Tracker icons:** Choose from 135 searchable, categorized vector icons or keep using emoji; existing emoji icons remain supported.
- **Quick Add & Global Search:** Create a record from any page, or search tracker names and records from the header with `Ctrl+K` / `⌘K`.
- **Fixed-Viewport Workspace:** Desktop table view (`nz-table`) and mobile card view share a bounded viewport layout with independent data scrolling and fixed pagination footers.
- **Filtering, Sorting & Presets:** Multi-condition filter drawer, column/field sorting, local per-collection filter/sort persistence, and backend-synced saved filter presets.
- **Summary & Aggregations:** Dedicated collection summary view computing field counts, sums, averages, minimums, and maximums.
- **Import & Export:** Interactive CSV/Excel column mapping and validation for bulk imports, plus filtered CSV export.
- **Sharing & Collaboration:** Public read-only collection links with optional expiry, individually revocable record links with owner-selected sign-in or anonymous access, collaborator invites with `Viewer` / `Editor` roles, and record export as text, PNG card image, print/PDF, or direct link.
- **Theming:** Light, dark, and system appearance modes paired with 9 accent color themes (`Daybreak Blue`, `Cyan`, `Purple`, `Magenta`, `Green`, `Orange`, `Red`, `Geek Blue`, `Gold`).
- **Design system:** Shared typography, surfaces, controls, and page primitives with light/dark token support.
- **Authentication:** Sign in, registration, automatic JWT access-token refresh via HTTP interceptor, forgot-password flow, and password reset.

## Project Structure

```text
frontend/
├── public/                     # Static assets, PWA icons, favicon.svg, manifest.webmanifest
├── src/
│   ├── environments/           # environment.ts and generated environment.production.ts
│   ├── styles.scss             # Global theme variables, light/dark modes, NG-ZORRO overrides
│   ├── tailwind.css            # Tailwind v4 entrypoint and semantic token mapping
│   └── app/
│       ├── app.config.ts       # Root providers, HTTP interceptors, Ant Design icons, router
│       ├── app.routes.ts       # Route definitions and auth/guest guards
│       ├── core/               # Auth, theme, HTTP cache, API clients, context, guards, storage
│       ├── features/
│       │   ├── auth/           # Login, register, forgot-password, reset-password
│       │   ├── builder/        # Collection and custom field schema editor
│       │   ├── collection/     # Table, cards, toolbar, filter drawer, presets, summary view
│       │   ├── dashboard/      # Tracker overview, insights, search, sorting, collection cards
│       │   ├── import/         # CSV/Excel parsing and field mapping workflow
│       │   ├── public-view/    # Read-only shared link view and collaborator invite acceptance
│       │   ├── records/        # Record drawer and dynamic typed form fields
│       │   ├── settings/       # Appearance, color theme, and account preferences
│       │   ├── share-target/   # PWA Web Share Target handler
│       │   └── shell/          # Fixed application header, collection switcher, mobile drawer
│       └── shared/             # Reusable dialogs (share, collaboration, cover picker, confirm) and pipes/widgets
├── angular.json                # Angular CLI build and dev-server configuration
├── ngsw-config.json            # Angular Service Worker caching configuration
├── proxy.conf.js               # Development /api proxy target configuration
├── set-env.js                  # Generates environment.production.ts from API_URL
└── package.json
```

### Shared styling

`src/styles.scss` owns the global color, surface, typography, and NG-ZORRO
tokens and overrides. `src/tailwind.css` maps those semantic tokens to Tailwind
and provides shared page and card classes such as `app-page-shell`,
`app-page-title`, `app-section-title`, and `surface-card`. Prefer these shared
primitives and Tailwind utilities in feature templates; keep component styles
for layout or visuals that are specific to that feature.
Figtree is the default UI font; Bricolage Grotesque is reserved for larger
page titles via `app-page-title`.

## Prerequisites

- Node.js (LTS recommended, supporting `--env-file`)
- npm
- Running Personal Tracker backend API (defaults to `http://localhost:5080`)

## Configuration

### Development (`proxy.conf.js` & `.env`)

The `start` script loads `.env` using Node's `--env-file=.env` flag. During development, `ng serve` proxies `/api` requests using `proxy.conf.js`:

- `API_URL` (optional): Backend base URL for `/api` proxy requests. Defaults to `http://localhost:5080`.
- `src/environments/environment.ts` points `apiUrl` to `http://localhost:5080` by default.

Example `.env` file in `frontend/`:

```env
API_URL=http://localhost:5080
```

### Production (`set-env.js`)

Running `npm run build:prod` executes `node set-env.js` before `ng build --configuration production` to write `src/environments/environment.production.ts` from `process.env.API_URL` (defaulting to `http://localhost:5010` if unset):

```bash
API_URL=https://api.example.com npm run build:prod
```

## Getting Started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Start the development server:

   ```bash
   npm start
   ```

   The application is served at `http://localhost:4200`.

## Available Scripts

| Script | Command | Description |
| :--- | :--- | :--- |
| `npm start` | `node --env-file=.env node_modules/@angular/cli/bin/ng.js serve` | Starts the dev server with `.env` loaded and `/api` proxied |
| `npm run build` | `ng build --configuration development` | Compiles an unoptimized development bundle with source maps |
| `npm run build:prod` | `node set-env.js && ng build --configuration production` | Generates `environment.production.ts` and builds the production PWA bundle into `dist/` |
| Type check | `npx tsc --noEmit` | Runs TypeScript type checking without emitting build artifacts |

## Frontend update notifications

The Angular service worker is registered only in production builds. The app checks
for a new worker version at startup, every five minutes, and when a hidden tab
becomes visible. When Angular reports a ready version, a non-blocking notification
lets the user update immediately or continue using the current version. Updating
activates the new worker before reloading the page.

Deployments must publish `index.html`, `ngsw.json`, and `ngsw-worker.js` together
with the matching fingerprinted assets. Configure the hosting layer to revalidate
`index.html`, `ngsw.json`, and `ngsw-worker.js` on each use (for example,
`Cache-Control: no-cache, must-revalidate`). Fingerprinted JavaScript and CSS can
use long-lived immutable caching (for example,
`Cache-Control: public, max-age=31536000, immutable`). These are hosting settings;
the Angular service worker's normal offline asset caching should remain enabled.

## Routing Overview

| Path | Access | Description |
| :--- | :--- | :--- |
| `/login` | Guest only | User sign in |
| `/register` | Guest only | New account registration |
| `/forgot-password` | Guest only | Request password reset email |
| `/reset-password` | Public | Complete password reset using recovery token |
| `/view/:token` | Public | Read-only shared collection view |
| `/invite/accept` | Public | Accept a collection collaborator invitation |
| `/` | Authenticated | Trackers dashboard |
| `/collections/new` | Authenticated | Create a new tracker and define fields |
| `/collections/:id` | Authenticated | Collection record table / card view |
| `/collections/:id/summary` | Authenticated | Collection field summary and aggregations |
| `/collections/:id/edit` | Authenticated | Edit tracker metadata, cover, and fields |
| `/collections/:id/import` | Authenticated | Import CSV or Excel records into the tracker |
| `/share-target` | Authenticated | Receive OS share intents via PWA `share_target` |
| `/settings` | Authenticated | Theme, accent color, and account settings |
