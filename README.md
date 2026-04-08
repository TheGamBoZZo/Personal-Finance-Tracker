# FinanceIQ — AI-Powered Personal Finance Tracker

A full-stack personal finance tracker that reads your monthly bank statement PDFs,
categorises every transaction using Claude AI, and gives you a detailed breakdown of
your spending habits with actionable recommendations.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15 (App Router) + TypeScript |
| UI Components | Shadcn UI + Tailwind CSS + Recharts |
| Auth | Better Auth (email/password) |
| Backend | Python FastAPI |
| Database | PostgreSQL 16 |
| ORM (frontend) | Prisma (Better Auth tables) |
| ORM (backend) | SQLAlchemy + Alembic |
| PDF Parsing | pdfplumber |
| AI Analysis | Anthropic Claude API |
| Container | Docker + Docker Compose |

---

## Architecture

```
Browser
  │
  ▼
Next.js (port 3000)
  ├── /api/auth/[...all]  ← Better Auth handles sessions
  ├── /api/proxy/[...path] ← Authenticated proxy to FastAPI
  ├── /dashboard/*         ← Protected pages
  └── /login, /register    ← Public auth pages
         │
         │ x-service-secret + x-user-id headers
         ▼
FastAPI (port 8000)
  ├── POST /api/v1/statements       ← Upload & parse PDF
  ├── GET  /api/v1/statements       ← List statements
  ├── GET  /api/v1/transactions     ← List & filter transactions
  └── GET  /api/v1/analysis/{id}    ← Get AI analysis
         │
         ▼
PostgreSQL (port 5432)
  ├── user, session, account, verification  ← Better Auth
  ├── bank_statements
  ├── transactions
  └── statement_analyses
```

**Security model:** The browser never talks directly to FastAPI. Every request goes
through the Next.js proxy which validates the Better Auth session, then forwards the
request to FastAPI with a shared service secret + the authenticated user ID. FastAPI
trusts this secret — it never issues its own tokens.

---

## Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (recommended)
- OR: Node.js 22+, Python 3.12+, PostgreSQL 16
- An [Anthropic API key](https://console.anthropic.com/)

---

## Quick Start (Docker — recommended)

### 1. Clone and configure

```bash
git clone <repo-url>
cd finance-tracker
cp .env.example .env
```

### 2. Fill in `.env`

Open `.env` and set:

```env
# Generate secure secrets:
#   openssl rand -base64 32   → BETTER_AUTH_SECRET
#   openssl rand -hex 32      → SERVICE_SECRET
#   choose a strong password  → POSTGRES_PASSWORD

POSTGRES_PASSWORD=your_secure_db_password
BETTER_AUTH_SECRET=<32-char-secret>
SERVICE_SECRET=<hex-secret>
ANTHROPIC_API_KEY=sk-ant-your_key_here
```

### 3. Start all services

```bash
docker compose up --build
```

This will:
1. Start PostgreSQL and wait for it to be healthy
2. Run Alembic migrations on the backend database
3. Run Prisma migrations for Better Auth tables
4. Start the FastAPI backend on port 8000
5. Start the Next.js frontend on port 3000

### 4. Open the app

Visit **http://localhost:3000** — register an account and upload a bank statement PDF.

---

## Local Development (without Docker)

### Step 1: Start PostgreSQL

```bash
# Using Docker just for the database:
docker run -d \
  --name finance_postgres \
  -e POSTGRES_USER=finance_user \
  -e POSTGRES_PASSWORD=finance_pass \
  -e POSTGRES_DB=finance_tracker \
  -p 5432:5432 \
  postgres:16-alpine
```

### Step 2: Backend setup

```bash
cd backend

# Create virtual environment
python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Create .env file
cat > .env << EOF
DATABASE_URL=postgresql://finance_user:finance_pass@localhost:5432/finance_tracker
SERVICE_SECRET=dev_secret_change_in_prod
ANTHROPIC_API_KEY=sk-ant-your_key_here
ENVIRONMENT=development
EOF

# Run database migrations
alembic upgrade head

# Start backend
uvicorn app.main:app --reload --port 8000
```

Backend API docs available at: **http://localhost:8000/docs**

### Step 3: Frontend setup

```bash
cd frontend

# Install dependencies
npm install

# Create .env.local file
cat > .env.local << EOF
DATABASE_URL=postgresql://finance_user:finance_pass@localhost:5432/finance_tracker
BETTER_AUTH_SECRET=dev_secret_minimum_32_characters_long
BETTER_AUTH_URL=http://localhost:3000
NEXT_PUBLIC_APP_URL=http://localhost:3000
INTERNAL_API_URL=http://localhost:8000
SERVICE_SECRET=dev_secret_change_in_prod
ANTHROPIC_API_KEY=sk-ant-your_key_here
EOF

# Push Prisma schema (creates Better Auth tables)
npx prisma generate
npx prisma db push

# Start frontend
npm run dev
```

Frontend available at: **http://localhost:3000**

---

## Project Structure

```
finance-tracker/
├── docker-compose.yml
├── init.sql                          # PostgreSQL extensions
├── .env.example
│
├── backend/
│   ├── Dockerfile
│   ├── alembic.ini
│   ├── requirements.txt
│   ├── alembic/
│   │   ├── env.py
│   │   └── versions/
│   │       └── 001_initial.py        # Initial DB migration
│   └── app/
│       ├── main.py                   # FastAPI app entrypoint
│       ├── config.py                 # Settings via pydantic-settings
│       ├── database.py               # SQLAlchemy engine + session
│       ├── models/
│       │   └── statement.py          # BankStatement, Transaction, Analysis models
│       ├── schemas/
│       │   └── statement.py          # Pydantic request/response schemas
│       ├── middleware/
│       │   └── auth.py               # Service-secret validation
│       ├── routers/
│       │   ├── statements.py         # Upload, list, get, delete
│       │   └── transactions.py       # Transactions + analysis endpoints
│       └── services/
│           ├── pdf_parser.py         # pdfplumber PDF extraction
│           ├── categorizer.py        # Claude AI transaction categorization
│           └── analyzer.py           # Statistics + Claude AI insights
│
└── frontend/
    ├── Dockerfile
    ├── next.config.ts
    ├── tailwind.config.ts
    ├── middleware.ts                  # Route protection
    ├── prisma/
    │   └── schema.prisma             # Better Auth tables
    ├── lib/
    │   ├── auth.ts                   # Better Auth server config
    │   ├── auth-client.ts            # Better Auth client hooks
    │   ├── api.ts                    # Typed API client
    │   └── utils.ts                  # cn(), formatCurrency(), etc.
    ├── app/
    │   ├── layout.tsx                # Root layout
    │   ├── page.tsx                  # Redirect to /dashboard or /login
    │   ├── globals.css               # Tailwind + CSS variables
    │   ├── api/
    │   │   ├── auth/[...all]/        # Better Auth handler
    │   │   └── proxy/[...path]/      # Authenticated FastAPI proxy
    │   ├── (auth)/
    │   │   ├── layout.tsx            # Auth pages layout
    │   │   ├── login/page.tsx
    │   │   └── register/page.tsx
    │   └── dashboard/
    │       ├── layout.tsx            # Dashboard shell (sidebar + topbar)
    │       ├── page.tsx              # Overview with recent statements
    │       ├── upload/page.tsx       # PDF upload page
    │       ├── statements/page.tsx   # Statements list
    │       ├── transactions/page.tsx # Transaction browser with filters
    │       └── analysis/page.tsx     # Charts + AI insights
    └── components/
        ├── layout/
        │   ├── Sidebar.tsx
        │   └── TopBar.tsx
        └── dashboard/
            ├── StatCard.tsx
            ├── CategoryChart.tsx     # Recharts donut chart
            ├── DailySpendingChart.tsx
            ├── SpendingScore.tsx     # SVG ring gauge
            └── UploadZone.tsx        # react-dropzone upload
```

---

## How It Works

### PDF Upload Flow

```
User drops PDF
    │
    ▼
Next.js /api/proxy (validates session) ──► FastAPI POST /api/v1/statements
    │                                           │
    │  Returns 202 immediately                  ▼
    │                               Background task starts:
    │                               1. pdfplumber extracts tables/text
    │                               2. Transactions saved to DB
    │                               3. Claude categorises transactions (batches of 50)
    │                               4. Statistics computed
    │                               5. Claude generates insights + recommendations
    │                               6. Analysis saved to DB
    ▼
Frontend polls / user refreshes → sees completed analysis
```

### Supported Banks

The PDF parser handles common South African bank statement formats:
- **FNB** (First National Bank)
- **Standard Bank**
- **Nedbank**
- **Absa**
- **Capitec**
- **Investec**
- **Discovery Bank**
- **TymeBank**

For unsupported banks, the regex-based fallback parser will attempt extraction.

### Spending Categories

Claude AI assigns each transaction to one of:
- Groceries, Dining & Restaurants, Fuel & Transport
- Utilities & Bills, Entertainment & Subscriptions
- Healthcare & Pharmacy, Shopping & Retail, Insurance
- Education, Rent & Housing, ATM & Cash
- Transfers & Payments, Savings & Investments
- Income & Salary, Fees & Charges, Travel & Accommodation, Other

---

## Deployment to Production

### Environment variables to update

```env
ENVIRONMENT=production
POSTGRES_PASSWORD=<strong-random-password>
BETTER_AUTH_SECRET=<32-char-secret>
BETTER_AUTH_URL=https://yourdomain.com
NEXT_PUBLIC_APP_URL=https://yourdomain.com
SERVICE_SECRET=<64-char-hex-secret>
ANTHROPIC_API_KEY=sk-ant-...
```

### Deploy with Docker Compose

```bash
# On your server:
git clone <repo> && cd finance-tracker
cp .env.example .env
# Edit .env with production values
docker compose up -d --build
```

### Deploy to Railway / Render

1. Push the repo to GitHub
2. Create a PostgreSQL database (Railway/Render provides one)
3. Deploy the `backend/` directory as a Python service
4. Deploy the `frontend/` directory as a Node.js service
5. Set all environment variables in the platform dashboard

### Deploy to Vercel + Fly.io (recommended for scale)

**Frontend → Vercel:**
```bash
cd frontend
npx vercel --prod
# Set env vars in Vercel dashboard
```

**Backend → Fly.io:**
```bash
cd backend
fly launch
fly secrets set DATABASE_URL="..." SERVICE_SECRET="..." ANTHROPIC_API_KEY="..."
fly deploy
```

---

## Common Issues

### "Analysis still processing" after several minutes
The background task may have failed. Check backend logs:
```bash
docker compose logs backend --tail=50
```

### PDF parse produces 0 transactions
Some bank PDFs use scanned images rather than text. In this case:
- Ensure the PDF is a digital (not scanned) statement
- Download directly from your bank's internet banking portal

### Better Auth "Invalid secret" error
Ensure `BETTER_AUTH_SECRET` is at least 32 characters and matches exactly
in both `frontend/.env.local` and the Docker environment.

### Database connection refused
```bash
# Check PostgreSQL is running:
docker compose ps
# View logs:
docker compose logs postgres
```

---

## Adding New Features

- **Email verification**: Set `requireEmailVerification: true` in `lib/auth.ts` and configure an email provider (Resend/SendGrid) in Better Auth
- **OAuth (Google/GitHub)**: Add social providers to Better Auth config
- **Multi-currency**: Update the `currency` field in the model and add exchange rate API
- **Budget alerts**: Add a `budgets` table and compare monthly actuals against targets
- **Export to CSV**: Add a `/api/v1/statements/{id}/export` endpoint in FastAPI

---

## License

MIT
