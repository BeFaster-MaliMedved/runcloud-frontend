# runcloud-frontend

Web client of [RunCloud – AI Running Coach](https://github.com/BeFaster-MaliMedved/runcloud-infrastructure).

> **Status: Milestone 1 (foundation).** A development landing page with RunCloud branding, a
> navigation placeholder and a live backend connectivity panel. Sign-in, plans, calendar,
> statistics and the AI coach arrive in later milestones.

## Tech

React 19 · TypeScript (strict) · Vite · Tailwind CSS 4 · React Router · Vitest + Testing Library · ESLint

## Structure

```
src/
├── api/          # gateway client (client.ts), service list, health checks
├── components/   # layout, navigation, status cards
├── hooks/        # useBackendStatus
├── pages/        # route-level pages (HomePage, NotFoundPage)
├── types/        # shared TypeScript types
├── test/         # test setup and fetch helpers
├── App.tsx       # routing
├── config.ts     # VITE_* configuration
└── main.tsx
```

The frontend talks **only to the Kong gateway** (`VITE_API_BASE_URL`), never to individual
services. The home page calls `GET <gateway>/api/<service>/health/ready` for all five services
and shows *Operational*, *Not ready* (service up, a dependency down) or *Unreachable*.

## Development

Requires Node.js ≥ 22.12.

```bash
npm ci
cp .env.example .env.local     # optional; defaults to http://localhost:8000
npm run dev                    # http://localhost:5173 (needs the stack's Kong running)
```

| Command | Purpose |
|---|---|
| `npm run dev` | Vite dev server with hot reload on port 5173 |
| `npm run lint` | ESLint (type-aware) |
| `npm run typecheck` | TypeScript project check |
| `npm test` | Component and API tests (Vitest, jsdom); no backend needed |
| `npm run build` | Type check and production build to `dist/` |

Kong allows CORS from `http://localhost:5173` and `http://localhost:3000`.

## Docker

```bash
docker build --build-arg VITE_API_BASE_URL=http://localhost:8000 -t runcloud/frontend:dev .
docker run --rm -p 3000:8080 runcloud/frontend:dev
```

The image serves the static build with unprivileged nginx on port 8080. In the full stack
(`runcloud-infrastructure`), it is published on http://localhost:3000.

## CI

`.github/workflows/ci.yml`: lint, type check, tests and build on pull requests and pushes to
`main`/`develop`, followed by a Docker build.
