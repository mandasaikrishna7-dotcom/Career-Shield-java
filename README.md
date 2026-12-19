# Career Shield — Intelligent Career, Resume & Job Recommendation Platform

**Career Shield** is a full-stack career intelligence web application built with **Next.js (App Router, React, TypeScript)**, **Tailwind CSS v4**, **Prisma ORM + PostgreSQL**, and a dedicated **Python FastAPI** microservice for NLP resume parsing, explainable job matching, and personalized learning roadmaps.

---

## 1. Architecture & Folder Structure

```text
career-shield/
├── prisma/
│   ├── schema.prisma              # 12 relational models (Users, StudentProfiles, RecruiterProfiles, Companies, Resumes, ExtractedSkills, Jobs, JobSkills, Applications, SavedJobs, LearningResources, Notifications)
│   ├── migrations/0001_init/      # Initial PostgreSQL DDL migration
│   └── seed.ts                    # Realistic sample accounts, companies, jobs, resumes & learning resources
├── ai-service/                    # Python FastAPI AI & Resume Processing Service
│   ├── app/
│   │   ├── main.py                # FastAPI endpoints (/health, /parse-resume, /match-jobs, /skill-gap, /analyze-job)
│   │   ├── nlp_engine.py          # PDF/DOCX extraction + LLM integration + deterministic NLP fallback
│   │   └── matcher.py             # Explainable 0–100 job matching & skill-gap roadmap engine
│   ├── tests/test_ai_service.py   # Pytest suite (6 tests)
│   ├── pyproject.toml
│   └── requirements.txt
├── src/
│   ├── app/
│   │   ├── page.tsx               # Landing Page (syntra-hero.tsx template + live PostgreSQL stats)
│   │   ├── login/student/         # Student & Admin Login
│   │   ├── register/student/      # Student Registration
│   │   ├── login/recruiter/       # Recruiter Login
│   │   ├── register/recruiter/    # Recruiter Registration
│   │   ├── student/               # dashboard, resume, jobs, skill-gap, roadmap, saved-jobs, applications
│   │   ├── recruiter/             # dashboard, jobs/new, jobs/[id]/edit, applicants
│   │   ├── admin/                 # dashboard, users, jobs
│   │   ├── settings/              # Role-aware Profile Settings
│   │   └── api/                   # REST API routes (auth, stats, notifications, student/*, recruiter/*, admin/*)
│   ├── components/
│   │   ├── ui/                    # shadcn-style components including syntra-hero.tsx
│   │   ├── layout/DashboardShell.tsx
│   │   └── recruiter/JobForm.tsx
│   ├── lib/
│   │   ├── auth.ts                # bcryptjs hashing, jose JWT HTTP-only cookies, requireRole()
│   │   ├── prisma.ts              # Prisma client singleton
│   │   ├── validation.ts          # Zod schemas & PDF/DOCX magic-byte signature validation
│   │   ├── matching.ts            # Deterministic TypeScript matching & skill-gap engine
│   │   ├── ai-client.ts           # FastAPI bridge with automatic fallback
│   │   └── utils.ts               # cn() helper (clsx + tailwind-merge)
│   └── middleware.ts              # Role-based route protection
├── components.json                # shadcn CLI configuration
├── .env.example
└── package.json
```

---

## 2. Template & shadcn `/components/ui` Integration Notes

- **Component Location (`src/components/ui/syntra-hero.tsx`)**:
  Keeping shared UI primitives and templates inside `src/components/ui/` (configured via `components.json` with `"ui": "@/components/ui"`) ensures consistent shadcn CLI resolution, clean imports (`@/components/ui/syntra-hero`), and separation between domain/business components and reusable UI blocks.
- **Dependencies**:
  - `motion` (`motion/react`), `lucide-react`, `clsx`, `tailwind-merge` (plus `"cn": ["./src/lib/utils.ts"]` path mapping in `tsconfig.json` so `import { cn } from 'cn'` resolves cleanly).
  - Tailwind CSS v4 (`@tailwindcss/postcss`) and TypeScript are configured in `postcss.config.mjs`, `src/app/globals.css`, and `tsconfig.json`.
- **Props & State Design (`CoreHero`)**:
  - `CoreHero` works with zero props (`<CoreHero />`) or customized Career Shield props (`brandName`, `headline`, `accentWord`, `body`, `primaryCtaHref`, `secondaryCtaHref`, live `metrics`, `navLinks`, `stages`).
  - Interactive isometric core uses local Framer Motion (`motion/react`) springs for cursor tilt and stage-card expansion with `prefers-reduced-motion` support.

---

## 3. Prerequisites & Local Installation

Ensure the following are installed locally:
1. **Node.js 20+** and **npm**
2. **PostgreSQL 15+**
3. **Python 3.10+** and **`uv`** (or `pip`)

### Step 1: Configure Environment Variables

```bash
cp .env.example .env
```

Edit `.env` with your PostgreSQL connection string and strong `JWT_SECRET`.
- To enable LLM-powered resume enhancement, set `AI_API_KEY`, `AI_MODEL`, and `AI_BASE_URL`.
- Leave `AI_API_KEY=""` to use the built-in deterministic NLP rule-based analyzer.

### Step 2: Install Node Dependencies & Setup Database

```bash
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run db:seed
```

### Step 3: Start the Python FastAPI AI Service

```bash
cd ai-service
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

### Step 4: Start the Next.js Web Application

In a second terminal from the project root:

```bash
npm run dev
```

Visit `http://localhost:3000`.

---

## 4. Seeded Demo Accounts

After running `npm run db:seed` (password for all seeded accounts: `CareerShield@123`):

| Role | Email | Portal |
| --- | --- | --- |
| **Student** | `student@careershield.ai` | `/login/student` |
| **Recruiter** | `recruiter@apexcloud.com` | `/login/recruiter` |
| **Admin** | `admin@careershield.ai` | `/login/student` |

---

## 5. Testing

### Python FastAPI AI & Resume Parser Tests

```bash
cd ai-service
uv run pytest -v
```

### TypeScript Unit Tests & Typecheck

```bash
npm run typecheck
npm test
```

---

## 6. Deployment Instructions

1. **PostgreSQL**: Provision a managed Postgres database (Neon, Supabase, or AWS RDS) and set `DATABASE_URL`. Run `npx prisma migrate deploy` and `npm run db:seed`.
2. **Python AI Service (`ai-service/`)**: Deploy on Render, Railway, or Fly.io with start command:
   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port $PORT
   ```
3. **Next.js App**: Deploy to Vercel (or Docker/Node server). Set `DATABASE_URL`, `JWT_SECRET`, `AI_SERVICE_URL` (pointing to your deployed FastAPI URL), and optional `AI_API_KEY`. Never expose `AI_API_KEY` or `JWT_SECRET` with `NEXT_PUBLIC_`.
