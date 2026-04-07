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
- **Validation**: Zod, `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec → React Query hooks + Zod schemas)
- **Frontend**: React + Vite, wouter routing, Tailwind CSS v4, shadcn/ui
- **Auth**: Session-based (express-session)
- **Object Storage**: Replit Object Storage (GCS-backed) for payment proof uploads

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
- Session secret: `SESSION_SECRET` env var

## Features Implemented

### Core Tournament Management
- **Auth**: Login/logout with session, role-based (admin/operator/public)
- **Dashboard**: Summary stats, recent results, pending matches by category
- **Tournaments**: Full CRUD, status management (draft/registration/in_progress/finished)
- **Categories**: Per-tournament categories with configurable formats (round_robin, short_cross)
- **Pairs**: Registration with player names, phone, seed, status
- **Groups**: Automatic generation with snake-seed distribution, configurable pairs/group
- **Matches**: Round-robin generation per group, result entry with set validation
- **Standings**: Automatic recalculation on result submit, tiebreakers: pts → set diff → game diff → head-to-head
- **Bracket**: Automatic generation from group qualifiers (1A vs 2B crossover), result entry, champion tracking

### Public Registration System (New)
- **Public tournament listing**: `/torneos` - pagina pública con torneos abiertos a inscripción
- **Tournament detail page**: `/torneos/:slug` - información completa + datos bancarios + categorías con cupos
- **Registration form**: `/torneos/:slug/inscripcion?categoria=:id` - formulario de inscripción para pareja
  - Datos de jugador 1 y jugador 2 (nombre, email, teléfono)
  - Selección de categoría
  - Upload de comprobante de pago via presigned URL a Object Storage
- **Admin registration panel**: `/admin/inscripciones` - gestión completa de solicitudes
  - Tabla con filtros por estado, torneo, búsqueda
  - Estadísticas: total, pendientes, pagos por verificar, aprobados
  - Dialog de detalle con acciones: aprobar, rechazar, poner en lista de espera, verificar/rechazar pago
  - Aprobación automáticamente crea la pareja en el torneo

### Global Payment Settings (admin panel)
- Nueva tabla `admin_payment_settings` (singleton, id=1) con los mismos campos bancarios del torneo
- Página `/admin/configuracion` para editar la cuenta bancaria global del administrador
- API: `GET /admin/settings/payment`, `PUT /admin/settings/payment`
- Un torneo puede usar la cuenta global o una cuenta personalizada según `paymentConfigMode`

### Tournament Registration Config (per-tournament fields)
- `slug` - URL amigable para acceso público
- `publicRegistrationEnabled` - habilita la página pública
- `registrationOpenAt / registrationCloseAt` - período de inscripción
- `registrationInstructions` - instrucciones para inscribirse
- `paymentConfigMode` - `default_admin_account` | `custom_tournament_account` (nuevo)
- `bankAccountEnabled / bankName / accountType / accountNumber / accountHolderName / accountHolderRut / transferEmail / transferPhone / transferInstructions` - datos bancarios propios del torneo (usados solo si paymentConfigMode=custom_tournament_account)

### Category Registration Config (per-category fields)
- `isPublicRegistrationEnabled` - habilita inscripción para esa categoría
- `maxPairs` - cupo máximo
- `allowWaitlist` - permite lista de espera cuando cupo lleno
- `entryFee` - costo de inscripción
- `registrationVisibleOrder` - orden de visualización en la página pública

## Database Schema (Key Tables)

### New Tables
- `admin_payment_settings` - configuración bancaria global (singleton row id=1)
- `registration_requests` - solicitudes de inscripción de parejas
  - Status: pending, approved, rejected, waitlist, cancelled
  - Payment status: pending, under_review, verified, rejected, not_required
- `registration_payment_proofs` - comprobantes de pago subidos (objectPath en Object Storage)

## Key Commands

- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/db run seed` — reseed the database with demo data

## API Routes

All routes prefixed with `/api/`:

### Auth
- `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`

### Dashboard
- `GET /dashboard/summary`, `GET /dashboard/recent-results`, `GET /dashboard/pending-matches`

### Tournament Management (admin)
- `GET|POST /tournaments`, `GET|PUT|DELETE /tournaments/:id`
- `GET|POST /tournaments/:id/categories`, `GET|PUT|DELETE /tournaments/:id/categories/:id`
- `GET|POST /tournaments/:t/categories/:c/pairs`, `GET|PUT|DELETE .../pairs/:id`
- `GET /tournaments/:t/categories/:c/groups`, `POST .../groups/generate`, `POST .../groups/:g/matches/generate`
- `GET /tournaments/:t/categories/:c/matches`, `PUT .../matches/:id/result`
- `GET /tournaments/:t/categories/:c/standings`
- `GET /tournaments/:t/categories/:c/bracket`, `POST .../bracket/generate`, `PUT .../bracket/matches/:id/result`

### Public Registration
- `GET /public/tournaments` - list open tournaments
- `GET /public/tournaments/:slug` - tournament detail + categories
- `POST /public/tournaments/:slug/register` - submit registration request
- `POST /storage/uploads/request-url` - get presigned upload URL for payment proof

### Admin Registration Management
- `GET /admin/registration-requests` - list all requests (with filters)
- `GET /admin/registration-requests/:id` - request detail
- `POST /admin/registration-requests/:id/approve` - approve (creates pair)
- `POST /admin/registration-requests/:id/reject` - reject (requires adminNotes)
- `POST /admin/registration-requests/:id/waitlist` - put on waitlist
- `POST /admin/registration-requests/:id/verify-payment` - verify payment proof
- `POST /admin/registration-requests/:id/reject-payment` - reject payment proof
- `GET /admin/registration-requests/proof-file` - serve payment proof from Object Storage

## Design

- Emerald green primary color (`hsl(158 64% 42%)`)
- Dark navy sidebar
- Light background with card-based content areas
- Responsive: mobile sidebar overlay + desktop sidebar

## Demo Data

Seeded tournament: "Campus semana santa" (slug: `campus-semana-santa-2025`)
- Bank: Banco Estado, account 1234567-8, holder: Club Padel Santiago
- Categories: Tercera ($25.000, max 16 pairs), Cuarta ($20.000, max 12 pairs)
- Sample registrations: 1 approved, 1 under_review, 1 pending
