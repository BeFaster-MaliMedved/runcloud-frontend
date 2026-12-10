# runcloud-frontend

Web client of [RunCloud – AI Running Coach](https://github.com/BeFaster-MaliMedved/runcloud-infrastructure).

> **Status: Milestone 5 (AI Coach).** The **AI Coach** page (`/coach`, `/coach/:id`): conversation
> list, new conversation, history, a thinking state, errors with **Retry** (same idempotency key),
> context chips (race, week, plan version, unavailable sources), links to referenced workouts, and
> **proposal cards** with the validated before/after schedule, warnings, explicit **Accept /
> Reject**, stale/expired handling ("Ask again with my current plan") and links to the plan and
> version history; **post-run feedback** (RPE, how it felt, comments) on activity pages.
>
> Milestone 4 (training plans): everything from Milestones 2–3 (sign-in,
> onboarding, preferences, availability, Garmin/demo connection, activities) plus the **training
> plan**: race goal setup (training days come from the user's preferences), plan generation with
> live job progress, warnings, errors and retry, **draft preview** with explicit accept/discard
> (and confirmation before replacing an active plan), a **week/month calendar** with workout
> types and states, **workout editing** (date, type, title, distance, pace) with a dry-run review
> of warnings before saving and clear handling of version conflicts, manual completion, removal
> with confirmation, **plan history** with comparison and restore confirmation, and **suggested
> activity matches** to confirm or reject. Progress remains a placeholder.

## Tech

React 19 · TypeScript (strict) · Vite · Tailwind CSS 4 · React Router · MSAL React/Browser 5 · Vitest + Testing Library · ESLint

## Structure

```
src/
├── api/          # gateway client (client.ts: bearer token, error envelope), users, activities, training and coach APIs, health
├── auth/         # AuthContext (app-facing), MSAL adapter, MSAL config, ProtectedRoute
├── components/   # layout, navigation, forms, feedback states, status cards; training/ (calendar,
│                 # generation panel, match suggestions); coach/ (proposal card,
│                 # context chips, feedback form)
├── domain/       # service types, formatting (distance, duration, pace) and client-side validation
├── hooks/        # useAsync, useUsersApi, useActivitiesApi, useTrainingApi, useCoachApi, useBackendStatus
├── pages/        # Landing, Dashboard, Onboarding, Settings, Availability, Garmin, Activities,
│                 # ActivityDetail, ManualActivity, TrainingPlan, RaceGoal, Draft, Workout,
│                 # PlanHistory, Coach, placeholders
├── test/         # setup, fake auth, fake User, Activity, Training Plan and AI Coach Service backends
├── routes.tsx    # route tree (public + protected)
├── config.ts     # VITE_* configuration
└── main.tsx      # MSAL initialization, then render
```

The frontend talks **only to the Kong gateway** (`VITE_API_BASE_URL`), never to individual
services. The home page calls `GET <gateway>/api/<service>/health/ready` for all five services
and shows *Operational*, *Not ready* (service up, a dependency down) or *Unreachable*.

## Authentication

Sign-in uses **Microsoft Entra External ID** with MSAL React: Authorization Code Flow with PKCE
via full-page redirects. The app never sees the user's password: the Entra-hosted page collects
credentials. Components use the `AuthContext` abstraction (`useAuth()`), never MSAL directly.

| Action | Implementation |
|---|---|
| Sign in | `loginRedirect` with `openid profile offline_access <API scope>` |
| Create account | `loginRedirect` with `prompt: "create"` (opens the sign-up page of the user flow) |
| Sign out | `logoutRedirect`, back to `/` |
| API calls | `acquireTokenSilent` for the API scope → `Authorization: Bearer …`; on `InteractionRequiredAuthError`, `acquireTokenRedirect` |
| Token cache | `sessionStorage` (cleared when the tab session ends) |

Routes under `/dashboard`, `/onboarding`, `/settings`, `/availability`, `/garmin`,
`/activities`, `/activities/new`, `/activities/:id` (and the placeholders) are protected.
The Garmin Personal API key is typed into a password field, sent once to
`POST /api/activities/v1/connection` and never stored or shown by the frontend. New users are sent to onboarding until they finish or skip it.

| Variable | Example |
|---|---|
| `VITE_ENTRA_CLIENT_ID` | Application (client) ID of the *RunCloud Web* SPA registration |
| `VITE_ENTRA_AUTHORITY` | `https://<tenant-subdomain>.ciamlogin.com/` |
| `VITE_ENTRA_API_SCOPE` | `api://<RunCloud API client ID>/RunCloud.Access` |

These are public identifiers (no secrets). If any is empty, the app runs with sign-in shown as
*not configured*. Setup steps: `runcloud-infrastructure/docs/authentication/entra-external-id-setup.md`.
The redirect URI is the app origin with a trailing slash (`http://localhost:3000/` in the stack).

### Development sign-in (no Entra tenant)

For local testing before the Entra tenant exists, `make up-devauth` in `runcloud-infrastructure`
builds the frontend with `VITE_DEV_AUTH_URL=http://localhost:8099`. *Sign in* then opens
`/dev-sign-in`, where any username gets a token from the local **test** identity provider (the
same username always maps to the same profile). A red banner marks this mode.

Safeguards:
- the URL must be `http://localhost` or `http://127.0.0.1`, and the page must be opened on
  localhost;
- the mode is ignored when `VITE_ENTRA_*` is configured;
- the services trust these tokens only when they run with `APP_ENV=test`, which only the test
  overlays set.

`make up` returns to Entra mode.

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
| `npm test` | Component, auth and API tests (Vitest, jsdom); MSAL and the backend are mocked |
| `npm run build` | Type check and production build to `dist/` |

Kong allows CORS from `http://localhost:5173` and `http://localhost:3000`.

## Docker

```bash
docker build --build-arg VITE_API_BASE_URL=http://localhost:8000 \
  --build-arg VITE_ENTRA_CLIENT_ID=<spa-client-id> \
  --build-arg VITE_ENTRA_AUTHORITY=https://<subdomain>.ciamlogin.com/ \
  --build-arg VITE_ENTRA_API_SCOPE=api://<api-client-id>/RunCloud.Access \
  -t runcloud/frontend:dev .
docker run --rm -p 3000:8080 runcloud/frontend:dev
```

The image serves the static build with unprivileged nginx on port 8080. In the full stack
(`runcloud-infrastructure`), it is published on http://localhost:3000.

## CI

`.github/workflows/ci.yml`: lint, type check, tests and build on pull requests and pushes to
`main`/`develop`, followed by a Docker build.
