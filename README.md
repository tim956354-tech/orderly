# ![Logo](public/logo.svg) Orderly

A staff console for a small shop, covering sales, inventory and fulfillment.

[**Open the live app →**](https://orderly-tim956354.netlify.app/)

The live store requires a staff account. The owner creates staff accounts. When deploying a separate store, run the private owner bootstrap against an empty database before signing in. Keep credentials out of source control.

[**Open the interactive demo →**](https://tim956354-tech.github.io/orderly/)

The GitHub Pages edition runs in your browser using sample data and IndexedDB. Changes stay on this device. Use Reset to start over. Try placing an order and downloading its invoice. The demo does not create live employee accounts.

Build this edition with `npm run build:pages`. The default build below uses the full Express API and PostgreSQL.

![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-database-336791)

![Desktop session](docs/screenshots/1366.png)

[Phone](docs/screenshots/375.png) · [Tablet](docs/screenshots/768.png) · [Wide desktop](docs/screenshots/1920.png)

## Features

Use the overview to explore monthly sales with Recharts, review stock warnings, place orders, advance fulfillment and inspect the history. Manage customers, products, categories, promotions and staff. Download CSV reports and individual PDF invoices. The seed contains 100 products, 200 fictional customers and 500 orders across twelve calendar months.

## Stack

React, React Router, TanStack Query, React Hook Form, Zod, Lucide, Vite, Tailwind CSS, Express 5, TypeScript, PostgreSQL and Prisma 7.

## Architecture

One origin serves the browser client and REST API. [Request flow](docs/architecture.md) · [Schema](prisma/schema.prisma)

```mermaid
erDiagram
  User ||--o{ Session : opens
  Category ||--o{ Product : groups
  Customer ||--o{ Sale : places
  Product ||--o{ Line : supplies
  Sale ||--|{ Line : includes
  Sale ||--o{ Change : records
```

## Local demo

Run **docker compose up --build** from this folder with Docker Compose v2. Open [http://127.0.0.1:4413](http://127.0.0.1:4413) and choose **Explore demo**. The first start creates isolated credentials and persistent volumes. Use **docker compose down** to stop. Never expose the demo to a public network.

## Native development

Use Node 24.12+ and an empty local PostgreSQL database. Copy .env.example to .env. Set DATABASE_URL to your connection string and ORIGIN to the exact browser origin without a trailing slash. PORT must match it. For local fixtures only set DEMO=true and generate a unique DEMO_PASSWORD of at least 12 characters. Set PW_CHANNEL=chrome to use installed Chrome.

```sh
npm ci
npm run generate
npm run migrate
npm run seed
npm run build
npm start
```

Rebuild the client after edits. Use npm run dev to watch the API. The seed command is for demo mode only.

## API and tests

[API notes](docs/api.md) · [OpenAPI](docs/openapi.json) · [Deployment](docs/deployment.md)

Use a disposable demo database for tests. Tests insert data. Run npm run lint, npm run check, npm test, npm run build, npx playwright install chromium and npm run e2e. Playwright starts the server if needed. Stop older local instances before testing server changes.

## Decisions

Prices use integer USD cents. Each sale snapshots unit prices and the discount. Conditional stock decrements run in a transaction with consistent product ordering. Cancellation transitions require a matching prior state so stock returns once. The server groups non-cancelled orders by UTC month.

## Known limitations

This console assumes one store and currency. Store staff can access customer data. Listings paginate on the client and work best with small catalogs. The UI creates single-line orders. The API accepts multiple lines. No settlement, tax engine or carrier integration.

## Roadmap

Add keyset pagination, tax rules and additional currencies.

## Netlify deployment

The production build runs `npm run generate` and `npm run build:cloud` with Node 24. The publish directory is `dist-cloud`. Netlify Functions forwards `/api/*` to Express. Each site has a separate managed PostgreSQL database. The function uses the platform-provided `NETLIFY_DB_URL` and canonical site URL, with demo sign-in disabled.

Deploy a clean checkout with `netlify deploy --prod` after linking the correct site. Keep database changes in sync between Prisma and `netlify/database/migrations`. Check `/api/health` and `/api/config` after deployment. GitHub Pages builds the independent browser demo.
