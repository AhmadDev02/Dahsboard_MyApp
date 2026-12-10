# Vercel Control Center

Personal developer operations dashboard built with **Next.js App Router, TypeScript, Tailwind CSS, Recharts, and `@vercel/blob`** based on the `Vercel Control Center` design specification.

## Key Features

- **Profile-Gated Login Flow:** On initial load, no Vercel data is queried or displayed. Clicking **Sign In** on the profile button in the header opens the login dialog. Once authenticated via Dashboard Password (unlocking server `VERCEL_ACCESS_TOKEN`) or a Vercel Access Token (encrypted inside an `HttpOnly` AES-256-GCM cookie), live Vercel data is fetched.
- **Active Applications & Deployments:** Monitors projects, production domains, frameworks, deployment states (`READY`, `BUILDING`, `QUEUED`, `ERROR`, `CANCELED`), daily deployment charts, and build event logs.
- **Vercel Blob Inventory:** Scans connected `@vercel/blob` stores on demand and calculates current file counts and byte totals (clearly separated from billing GB-month usage).
- **Usage & Billing Transparency:** Queries `GET /v1/billing/charges` for Team scopes when permitted, and explicitly marks personal Hobby scopes or restricted endpoints as unavailable instead of inventing metrics.
- **Light & Dark Mode + Mobile-First Layout:** Follows the white-and-cobalt light theme and deep-navy dark theme with responsive drawer/bottom navigation on mobile.

## Vercel REST API Endpoints Used

| Endpoint | Purpose |
|---|---|
| `GET /v2/user` | Verify token and load authenticated profile info |
| `GET /v2/teams` | List accessible teams for scope switching |
| `GET /v9/projects` | List projects, frameworks, and production targets |
| `GET /v9/projects/{idOrName}` | Project build configuration and metadata |
| `GET /v9/projects/{idOrName}/domains` | Project domains and verification state |
| `GET /v6/deployments` | Filterable deployments list and chart series |
| `GET /v13/deployments/{idOrUrl}` | Single deployment metadata and regions |
| `GET /v2/deployments/{idOrUrl}/events` | Deployment build log events |
| `GET /v1/billing/charges` | FOCUS v1.3 billing charges (Team scope) |
| `@vercel/blob` (`list`) | Paginated Blob inventory calculation |

## Local Setup

1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Fill in at least `SESSION_SECRET` (`openssl rand -hex 32`). Optionally set `VERCEL_ACCESS_TOKEN`, `DASHBOARD_LOGIN_PASSWORD`, and `BLOB_READ_WRITE_TOKEN`.
3. Install dependencies and run the dev server:
   ```bash
   npm install
   npm run dev
   ```

## Push to GitHub & Deploy to Vercel

```bash
git init
git add .
git commit -m "first commit"
git branch -M main
git remote add origin https://github.com/AhmadDev02/Dahsboard_MyApp.git
git push -u origin main
```

In Vercel Project Settings -> Environment Variables, add `SESSION_SECRET`, and optionally `VERCEL_ACCESS_TOKEN`, `DASHBOARD_LOGIN_PASSWORD`, and `BLOB_READ_WRITE_TOKEN` before deploying.
