# runcloud-frontend

Part of **RunCloud – AI Running Coach**. Web client for runners.

## Tech
React · TypeScript · Tailwind CSS · Vite · nginx (container) · AKS

## Structure
```
src/
├── api/          # API clients (all calls go through Kong)
├── components/   # reusable UI components
├── pages/        # route-level pages
├── hooks/        # custom React hooks
├── context/      # global state (auth, user)
├── types/        # shared TypeScript types
└── lib/          # utilities
public/           # static assets
.github/workflows/
```

## Status
Project structure only – implementation pending.
