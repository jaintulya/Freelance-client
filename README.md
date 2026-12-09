# FreelanceFlow — Freelance Project & Client Management Platform

**FreelanceFlow** is a full-stack solo-freelancer command center built with **Next.js 15 App Router**, **TypeScript**, **MongoDB + Mongoose**, **Auth.js v5**, **Tailwind CSS v4**, **shadcn/ui**, **Recharts**, **`@dnd-kit`**, and **Framer Motion**.

Manage clients, contracted projects, Kanban tasks and milestones, deliverable review timelines, manual payment ledgers, live financial dashboards, and filterable CSV reports inside a multi-tenant isolated workspace.

---

## Tech Stack

- **Framework:** Next.js 15.5 (`App Router`, Server Components, Server Actions, Route Handlers)
- **Language:** TypeScript (strict mode)
- **Database:** MongoDB Atlas / MongoDB with Mongoose (`lib/db.ts` serverless cached connection)
- **Auth & Security:** Auth.js v5 (`next-auth@beta`, Credentials provider + `bcryptjs`, JWT sessions), route protection via `middleware.ts`, strict server-side `userId` tenant scoping on all queries and mutations
- **Forms & Validation:** `react-hook-form` + `@hookform/resolvers` + shared `zod` schemas (`schemas/`)
- **UI & Visualization:** Tailwind CSS v4, `shadcn/ui` primitives, `lucide-react`, `sonner` toasts, `next-themes` dark/light mode, Framer Motion (`MotionConfig` with `reducedMotion="user"`), `recharts`, and `@dnd-kit`

---

## Architecture & Folder Structure

```text
├── actions/                  # Tenant-scoped Server Actions returning { success, data?, error? }
│   ├── auth.ts
│   ├── client.ts
│   ├── project.ts
│   ├── task.ts
│   ├── deliverable.ts
│   └── payment.ts
├── app/
│   ├── (auth)/               # Public login & register routes + skeletons/error boundaries
│   ├── (dashboard)/          # Auth-guarded workspace routes + loading.tsx & error.tsx per route
│   │   ├── dashboard/        # MongoDB aggregations, Recharts, 7-day deadlines, studio nudges
│   │   ├── clients/          # Directory + [id] billing profile & cascade deletion
│   │   ├── projects/         # Hub (card/list toggle, URL filters) + [id] 5-tab workspace
│   │   ├── payments/         # Project-wise earnings, pending ledger & multi-filter table
│   │   └── reports/          # Filterable project reports, totals footer & CSV download
│   └── api/
│       ├── auth/[...nextauth]/
│       └── reports/csv/      # Auth-protected RFC-4180 CSV export Route Handler
├── components/
│   ├── charts/               # Recharts BarChart & PieChart client wrappers
│   ├── clients/              # Client CRUD dialogs & table/card view
│   ├── dashboard/            # Quick action modals
│   ├── deliverables/         # Deliverable cards, status change dialog & history timeline
│   ├── layout/               # Sidebar, topbar, dark mode toggle, skip-link & error fallback
│   ├── payments/             # Payment dialogs, overpayment warning & project/global views
│   ├── projects/             # Project workspace, badges, card/list hub
│   ├── reports/              # Search-param filter bar & totals table
│   ├── tasks/                # @dnd-kit Kanban board & Upcoming/Overdue views
│   └── ui/                   # Reusable shadcn/ui primitives
├── lib/                      # DB connection, Auth.js config, aggregation & domain helpers
├── models/                   # Mongoose schemas (User, Client, Project, Task, Deliverable, Payment)
├── schemas/                  # Shared Zod validation schemas (client + server)
├── scripts/
│   └── seed.ts               # Idempotent seed script (5 clients, 10 projects + tasks/deliverables/payments)
├── types/                    # Shared DTOs & ActionResult interfaces
└── middleware.ts             # Edge-safe session guard protecting dashboard routes
```

---

## Implemented Modules

### 1. Authentication & Studio Shell
- Credentials registration & login (`/register`, `/login`) with `bcryptjs` password hashing and JWT sessions carrying `user.id`.
- `middleware.ts` enforces authentication across `/dashboard`, `/clients`, `/projects`, `/payments`, and `/reports`.
- Collapsible desktop sidebar, mobile navigation Sheet drawer, dark/light theme switcher, skip-to-content keyboard landmark, Framer Motion route transitions (honoring `prefers-reduced-motion`), and dedicated `loading.tsx` + `error.tsx` boundaries on every route.

### 2. Clients (`/clients`, `/clients/[id]`)
- Create, search, balance-filter, edit, and delete clients with duplicate-email prevention per user.
- Table & Card layout toggle plus `/clients/[id]` profile page displaying contact info, notes, linked projects, payment history, and Billed / Paid / Outstanding totals.
- Cascade deletion warning when a client has linked projects (cleaning up projects, tasks, deliverables, and payments).

### 3. Projects & Workspace (`/projects`, `/projects/[id]`)
- Create/edit projects linked to an owned client with budget, agreed fee, `startDate <= deadline` validation, status (`Planning`, `In Progress`, `On Hold`, `Completed`, `Cancelled`), and priority (`Low`, `Medium`, `High`, `Urgent`).
- Card & List view toggle, live status distribution strip, and URL search-param filters (`search`, `status`, `client`, `priority`).
- Tabbed Project Workspace (`/projects/[id]`) with Overview, Tasks, Deliverables, Payments, Activity Log & Comments, **Download Invoice (PDF)**, and **AI Proposal / Progress Summary**.

### 4. Tasks & Milestones (`/projects/[id]?tab=tasks`)
- Drag-and-drop Kanban board (`To Do`, `In Progress`, `Completed`) powered by `@dnd-kit` with optimistic updates and persisted `status` + `order`.
- Distinguishes standard tasks from milestone items (`Flag` icon + left accent), auto-recalculates `Project.progress` (`completed / total`), and provides an **Upcoming & Overdue** view highlighting overdue items in red.

### 5. Deliverables & Status History (`/projects/[id]?tab=deliverables`)
- Clickable **counts per status** filter strip (`All`, `Pending`, `Submitted`, `Approved`, `Revision Required`).
- Deliverable cards displaying status badge, auto-stamped submission dates, validated HTTP/HTTPS inline add/remove attachment links, a **Status Change Dialog** with optional notes, and a chronological **Status History Timeline**.

### 6. Payments & Project-Wise Earnings (`/projects/[id]?tab=payments`, `/payments`)
- Record, edit, and delete manual payments (`advance`, `milestone`, `final`, `other`) with server-derived `clientId` and collection progress bars.
- Live **Overpayment Warning** both inside the payment modal preview and as a top banner when cumulative payments exceed a project's agreed amount.
- Global `/payments` ledger aggregating project-wise earnings, pending amounts, settled/overpaid badges, and chronological history filterable by search, client, balance state, project status, payment type, and date range.

### 7. Dashboard & Reports (`/dashboard`, `/reports`, `/api/reports/csv`)
- **Dashboard:** Server Component backed by MongoDB aggregation pipelines (`$facet`, `$lookup`, `$group`) powering metric cards, Recharts **Monthly Earnings Bar Chart** and **Project Status Pie Chart**, **Upcoming Deadlines (Next 7 Days)**, **Needs a Nudge** alerts, and quick-action dialogs.
- **Reports & CSV Export:** URL search-param filterable report (`client`, `status`, deadline `from`/`to`), `TableFooter` **Totals Row**, and an authenticated `/api/reports/csv` Route Handler returning UTF-8 RFC-4180 CSV files matching active filters.

### 8. Optional Enhancements (9a–9d)
- **PDF Invoice (`GET /api/projects/[id]/invoice`):** Generates a downloadable PDF invoice (`@react-pdf/renderer`) containing freelancer & client billing details, project scope, agreed fee, itemized payment history, and paid/outstanding balance. Triggered via **Download invoice** inside Project Workspace & Payments tab.
- **Activity Log & Comments (`/projects/[id]?tab=activity`):** `Activity` collection (`models/Activity.ts`) auto-logging project creation, status changes, payment add/edit/delete events, and deliverable additions/status updates alongside manual freelancer comments.
- **AI Proposal & Progress Summary (`actions/ai.ts`):** Server-side LLM calls (configured via `OPENAI_API_KEY` or `GEMINI_API_KEY`) validated strictly with Zod (`schemas/ai.ts`) to turn client requirements into structured proposals (scope, milestones, timeline, price range) and synthesize project progress updates — always flagged with **"Review before sending"**.
- **Deadline Reminder Cron (`GET /api/cron/reminders`, `vercel.json`):** Vercel Cron job querying incomplete tasks due within 2 days and emailing digest reminders via Resend, guarded by `CRON_SECRET` (`Authorization: Bearer <CRON_SECRET>` or `x-cron-secret`).

---

## Setup & Local Development

### 1. Prerequisites
- Node.js `20+`
- A MongoDB database (local MongoDB or MongoDB Atlas connection string)

### 2. Environment Variables
Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

```env
MONGODB_URI=mongodb://127.0.0.1:27017/freelanceflow
AUTH_SECRET=replace-with-openssl-rand-base64-32
AUTH_URL=http://localhost:3000

# Optional AI features (9c)
OPENAI_API_KEY=
GEMINI_API_KEY=

# Optional Cron Reminders (9d)
RESEND_API_KEY=
RESEND_FROM_EMAIL="FreelanceFlow <onboarding@resend.dev>"
CRON_SECRET=replace-with-random-cron-secret
```

Generate a strong secret on macOS/Linux/Git Bash with:
```bash
openssl rand -base64 32
```

### 3. Install & Seed Demo Data
The idempotent seed script resets and populates data for the demo freelancer account (**`riya@freelanceflow.dev`** / **`Freelance123!`**) with **5 clients**, **10 projects**, tasks & milestones, deliverables with review history, and multi-month payments:

```bash
npm install
npm run seed
```

### 4. Run Locally

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) and sign in with **`riya@freelanceflow.dev`** / **`Freelance123!`** (or use the **"Fill demo credentials"** shortcut on `/login`), or register a fresh isolated freelancer account at `/register`.

---

## Available Scripts

| Script | Description |
| :--- | :--- |
| `npm run dev` | Start Next.js development server with Turbopack |
| `npm run build` | Create optimized production build |
| `npm run start` | Run the production server |
| `npm run lint` | Run Next.js ESLint checks |
| `npm run typecheck` | Run TypeScript strict check (`tsc --noEmit`) |
| `npm run seed` | Seed MongoDB with demo user, 5 clients, 10 projects, tasks, deliverables, and payments |

---

## Deployment (Vercel)

1. Push your repository to GitHub (`.env.local` is gitignored — never commit secrets).
2. Import the repository into [Vercel](https://vercel.com/).
3. Configure `MONGODB_URI`, `AUTH_SECRET`, and `AUTH_URL` (your production `https://...` URL) under Vercel **Project Settings -> Environment Variables**.
4. Ensure your MongoDB Atlas **Network Access** allows connections from Vercel (or configured IP allowlist), then deploy.
