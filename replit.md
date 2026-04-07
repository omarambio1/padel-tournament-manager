# Padel Tournament Manager

## Project Overview

Full-stack padel tournament management web application for club organizers. Built as a pnpm monorepo with TypeScript throughout.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5 + Pino logger
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec → React Query hooks + Zod schemas)
- **Frontend**: React + Vite, wouter routing, Tailwind CSS v4, shadcn/ui
- **Auth**: Session-based (express-session)

## Project Structure

```
artifacts/
  api-server/       - Express 5 REST API server
  padel-app/        - React + Vite frontend
  mockup-sandbox/   - Component preview sandbox
lib/
  db/               - PostgreSQL schema (Drizzle ORM) + seed data
  api-client-react/ - Generated React Query hooks (Orval)
  api-spec/         - OpenAPI 3.0 spec (source of truth for codegen)
  api-zod/          - Generated Zod schemas (Orval)
```

## Authentication

- Session-based via `express-session`
- Demo credentials: `admin / admin123` (admin role), `operador / op123` (operator role)
- Session secret: `SESSION_SECRET` env var (set to `padel-salt-2024`)

## Features Implemented

- **Auth**: Login/logout with session, role-based (admin/operator/public)
- **Dashboard**: Summary stats, recent results, pending matches by category
- **Tournaments**: Full CRUD, status management (draft/registration/in_progress/finished)
- **Categories**: Per-tournament categories with configurable formats (round_robin, short_cross)
- **Pairs**: Registration with player names, phone, seed, status
- **Groups**: Automatic generation with snake-seed distribution, configurable pairs/group
- **Matches**: Round-robin generation per group, result entry with set validation
- **Standings**: Automatic recalculation on result submit, tiebreakers: pts → set diff → game diff → head-to-head
- **Bracket**: Automatic generation from group qualifiers (1A vs 2B crossover), result entry, champion tracking

## Key Commands

- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/db run seed` — reseed the database with demo data

## API Routes

All routes prefixed with `/api/`:
- `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`
- `GET /dashboard/summary`, `GET /dashboard/recent-results`, `GET /dashboard/pending-matches`
- `GET|POST /tournaments`, `GET|PUT|DELETE /tournaments/:id`
- `GET|POST /tournaments/:id/categories`, `GET|PUT|DELETE /tournaments/:id/categories/:id`
- `GET|POST /tournaments/:t/categories/:c/pairs`, `GET|PUT|DELETE .../pairs/:id`
- `GET /tournaments/:t/categories/:c/groups`, `POST .../groups/generate`, `POST .../groups/:g/matches/generate`
- `GET /tournaments/:t/categories/:c/matches`, `PUT .../matches/:id/result`
- `GET /tournaments/:t/categories/:c/standings`
- `GET /tournaments/:t/categories/:c/bracket`, `POST .../bracket/generate`, `PUT .../bracket/matches/:id/result`

## Design

- Emerald green primary color (`hsl(158 64% 42%)`)
- Dark navy sidebar
- Light background with card-based content areas
- Responsive: mobile sidebar overlay + desktop sidebar
