# Pulse — Team Task Manager

A polished, full-stack team collaboration app.

- **Frontend**: React + Vite + TypeScript + Tailwind + shadcn/ui + framer-motion + wouter
- **Backend**: Express 5 + TypeScript + Drizzle ORM
- **Database**: PostgreSQL
- **Auth**: Replit OIDC (works out of the box on Replit; see notes below for local-only auth)
- **API contract**: OpenAPI → React Query hooks + Zod schemas (Orval codegen)
- **Monorepo**: pnpm workspaces

## Features

- Dashboard with live stats, recent activity, upcoming deadlines, team workload
- Projects with members, color-coded cards, progress bars
- Project detail with Kanban board (Todo / In Progress / Done)
- All Tasks / My Tasks with filters (project, assignee, status, "mine only")
- Team directory with per-member workload breakdown
- Task detail dialog with comments, assignment, due dates, priority
- Role-based UI: first user becomes admin, everyone else is a member

---

## Running locally in VSCode

### Prerequisites

- **Node.js 24+** — [download](https://nodejs.org/)
- **pnpm 10+** — install with `npm install -g pnpm`
- **PostgreSQL 14+** — local install or a hosted DB (e.g. [Neon](https://neon.tech/), [Supabase](https://supabase.com/), [Railway](https://railway.app/))
- **VSCode** with the following recommended extensions:
  - ESLint (`dbaeumer.vscode-eslint`)
  - Prettier (`esbenp.prettier-vscode`)
  - Tailwind CSS IntelliSense (`bradlc.vscode-tailwindcss`)

### 1. Install dependencies

```bash
pnpm install
```

### 2. Set up the database

Create a Postgres database (locally or on a hosted provider) and grab its connection URL.

### 3. Create a `.env` file in the project root

```env
# Required
DATABASE_URL=postgresql://user:password@host:5432/your_db
SESSION_SECRET=any-long-random-string-at-least-32-chars

# For Replit Auth (only works on Replit — see "Auth notes" below)
REPL_ID=your-repl-id
ISSUER_URL=https://replit.com/oidc

# Ports (optional — defaults are 8080 for api, 18810 for web)
PORT=8080
```

> **Tip**: load env vars in each terminal with `set -a && source .env && set +a` (macOS/Linux) or use a launcher like [`dotenv-cli`](https://www.npmjs.com/package/dotenv-cli).

### 4. Push the database schema

```bash
pnpm --filter @workspace/db run push
```

This creates all the tables (users, projects, tasks, comments, sessions, etc.).

### 5. Generate the API client (already committed, but re-run if you change the OpenAPI spec)

```bash
pnpm --filter @workspace/api-spec run codegen
```

### 6. Run the API server

```bash
PORT=8080 pnpm --filter @workspace/api-server run dev
```

The API will start at `http://localhost:8080`.

### 7. Run the frontend (in a separate terminal)

```bash
PORT=18810 pnpm --filter @workspace/task-manager run dev
```

Open `http://localhost:18810` — but note: the frontend expects `/api/*` routes to be on the **same origin**, so you'll need a small proxy. Easiest option: edit `artifacts/task-manager/vite.config.ts` and add a `server.proxy` block:

```ts
server: {
  port: Number(process.env.PORT) || 18810,
  host: "0.0.0.0",
  proxy: {
    "/api": "http://localhost:8080",
  },
},
```

Then restart the dev server.

### 8. Useful scripts

```bash
pnpm run typecheck            # full typecheck
pnpm run typecheck:libs       # build composite libs
pnpm --filter @workspace/api-spec run codegen   # regen API hooks
pnpm --filter @workspace/db run push            # push schema
```

### VSCode tips

- Open the project root as a workspace (`File → Open Folder`).
- The integrated terminal works best for running the two dev servers in split panes.
- TypeScript: select "Use Workspace Version" when prompted (uses `node_modules/typescript`).
- Hit `Cmd/Ctrl + Shift + B` to run the typecheck task if you set one up in `.vscode/tasks.json`.

---

## Auth notes

This project uses **Replit Auth** (OpenID Connect). The OIDC issuer (`https://replit.com/oidc`) requires a valid `REPL_ID` registered with Replit, so the auth flow only works when the app runs on Replit.

**For local development**, you have two options:

1. **Easiest**: develop the UI/business logic locally and test the auth flow on Replit.
2. **Stub the auth middleware**: edit `artifacts/api-server/src/middlewares/authMiddleware.ts` to inject a fake `req.user` for local development:

   ```ts
   if (process.env.NODE_ENV === "development") {
     req.user = {
       id: "dev-user-1",
       email: "you@example.com",
       firstName: "Dev",
       lastName: "User",
       profileImageUrl: null,
     };
     req.isAuthenticated = (() => true) as Request["isAuthenticated"];
     return next();
   }
   ```

   Then create a corresponding row in the `users` table so foreign keys resolve:

   ```sql
   INSERT INTO users (id, email, first_name, last_name)
   VALUES ('dev-user-1', 'you@example.com', 'Dev', 'User');
   ```

   The first profile created automatically becomes admin.

---

## Project structure

```
pulse-task-manager/
  frontend/          React + Vite app (deploy to Vercel, Netlify, Cloudflare Pages…)
  backend/           Express API     (deploy to Render, Railway, Fly.io, Heroku…)
  lib/
    db/              Drizzle schema and DB client  (used by backend)
    api-spec/        OpenAPI source of truth
    api-zod/         Generated Zod schemas         (used by backend)
    api-client-react/ Generated React Query hooks  (used by frontend)
    replit-auth-web/ Browser-side useAuth() hook   (used by frontend)
  scripts/           Shared utility scripts
```

### Deploying frontend (e.g. Vercel)

1. Import the repo and set the **root directory** to `frontend`.
2. Framework preset: **Vite**.
3. Add env var: `VITE_API_URL=https://your-backend-url` (if you want to override the API base).
4. Deploy — Vercel will run `pnpm install && pnpm run build` automatically.

### Deploying backend (e.g. Render / Railway)

1. Import the repo and set the **root directory** to `backend`.
2. Build command: `pnpm run build`
3. Start command: `pnpm run start`
4. Add env vars: `DATABASE_URL`, `SESSION_SECRET`, `REPL_ID`, `PORT` (Render sets PORT automatically).
5. Add a **PostgreSQL** add-on — copy its connection string to `DATABASE_URL`.
6. After first deploy, run the DB migration once: `pnpm --filter @workspace/db run push`.

> Note: Because this project uses a pnpm monorepo, Vercel and Render both support monorepo deployments natively when you point them at the right sub-folder.

## License

Personal portfolio project. Use freely.
