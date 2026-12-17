# Bank Ledger

> **Institutional double-entry digital banking & treasury platform** with multi-factor OTP/PIN security, ACID-compliant ledger accounting, role-based administration, and audit-ready CSV statements.

![License](https://img.shields.io/badge/license-ISC-blue.svg)
![Version](https://img.shields.io/badge/version-2.1.0-0B4F3A.svg)
![Node](https://img.shields.io/badge/node-%3E%3D%2020.0.0-0F2942.svg)
![Next.js](https://img.shields.io/badge/next.js-16%20App%20Router-black.svg)
![Express](https://img.shields.io/badge/express-5.x-lightgrey.svg)
![MongoDB](https://img.shields.io/badge/mongodb-mongoose%209-47A248.svg)

Bank Ledger is a full-stack financial application built around **verifiable double-entry bookkeeping**. Every rupee is stored in integer paise (`1 INR = 100 paise`) to eliminate floating-point drift, and every transfer writes paired `DEBIT` and `CREDIT` ledger entries inside atomic MongoDB transactions guarded by WiredTiger document write locks and unique idempotency keys.

---

## Visual Tour

### Institutional Landing Page (`/v2`)
Server-rendered landing page with `FinancialService` JSON-LD structured data, OpenGraph/Twitter metadata, `robots.txt`, and `sitemap.xml`.

![Bank Ledger Landing Page](docs/images/landing.png)

### Multi-Factor Authentication (`/v2/login` & `/v2/register`)
Clean institutional split-panel authentication with password strength metering, Email OTP verification, and mandatory 6-digit Transaction PIN onboarding.

| Client Sign In | Account Registration |
| :---: | :---: |
| ![Client Sign In](docs/images/login.png) | ![Account Registration](docs/images/register.png) |

### Customer Banking Portal (`/v2/dashboard`, `/v2/accounts`, `/v2/transfer`)
Real-time combined liquidity overview, privacy balance masking, `⌘K` command palette, multi-account ledger management, and 4-step PIN-verified fund transfers.

| Executive Dashboard | Account Ledgers |
| :---: | :---: |
| ![Customer Dashboard](docs/images/dashboard.png) | ![Account Ledgers](docs/images/accounts.png) |

| Guided Fund Transfer |
| :---: |
| ![Transfer Funds](docs/images/transfer.png) |

---

## Architecture Overview

```mermaid
flowchart LR
  U["Browser / Client\n(Next.js 16 at /v2)"] -->|"Proxy /v2/api/* -> :3000/api/*"| API["Express 5 REST API\n(Port 3000)"]
  API --> AUTH["Argon2id + JWT + Refresh Rotation\nEmail OTP + 6-Digit PIN"]
  API --> TX["Double-Entry Engine\nWiredTiger txSeq Lock + Idempotency"]
  API --> RBAC["RBAC & Governance\ncustomer | teller | manager | admin | superAdmin"]
  TX --> DB[("MongoDB Replica Set\nACID Sessions")]
  RBAC --> DB
  API --> SMTP["Nodemailer Gmail / Dev Console OTP Fallback"]
```

---

## Core Capabilities

### 1. Double-Entry Ledger & Financial Integrity
- **Paired Ledger Entries**: Every transfer creates an immutable `DEBIT` entry on the source account and a matching `CREDIT` entry on the destination account inside a MongoDB ACID session.
- **Paise-Exact Integer Storage**: All balances, limits, and transaction amounts are stored as integer paise (`src/utils/currency.js`) and serialized to rupees at the API boundary (`src/utils/serializers.js`).
- **Concurrency & Idempotency**: Debited accounts increment `txSeq` via `findOneAndUpdate` inside the transaction session to serialize concurrent withdrawals, while unique `idempotencyKey` UUIDs prevent duplicate transfers.
- **Currency & Limit Enforcement**: Validates matching account currencies and per-account `dailyLimit` thresholds before settlement.

### 2. 4-Layer Security & Authentication
- **Password + Email OTP + 6-Digit PIN + High-Value OTP**:
  - Registration and Login require Email OTP verification (`POST /api/v1/auth/verify-email`, `/verify-login-otp`).
  - First-time users configure a 6-digit Transaction PIN (`/v2/setup-pin`).
  - Transfers above the high-value threshold require an additional `HIGH_VALUE_TRANSFER` OTP.
- **Argon2id Cryptography**: Both passwords and 6-digit PINs are hashed with Argon2id (`memoryCost: 65536`, `timeCost: 3`, `parallelism: 4`).
- **Rotating HTTP-Only Sessions**: Short-lived JWT access tokens paired with rotating HTTP-only `refreshToken` cookies, active session listing, and remote session revocation.
- **Lockout & Rate Limiting**: Atomic `$inc` failure counters for login, OTP, and PIN attempts with configurable lockout windows, plus Express rate limiting on global and auth routes.

### 3. Customer Portal Features (`/v2/*`)
- **Dashboard (`/v2/dashboard`)**: Combined liquidity hero card, monthly inflow/outflow summary, quick-send payee pills, privacy mode toggle (`Hide`/`Show` balances), and `Ctrl+K` / `⌘K` Command Palette.
- **Accounts (`/v2/accounts`, `/v2/accounts/[id]`)**: Open new ledger accounts, edit nicknames, copy account IDs, view itemized statements, export CSVs, and close zero-balance accounts with OTP verification.
- **Transfers (`/v2/transfer`)**: 4-step guided transfer flow with saved beneficiary selection or raw account ID entry, memo support, and PIN verification.
- **Transactions (`/v2/transactions`, `/v2/transactions/[id]`)**: Paginated, filterable ledger history with status badges, detail receipts, and formula-injection-safe CSV export.
- **Beneficiaries (`/v2/beneficiaries`)**: Manage saved payees with OTP-verified additions.
- **Analytics (`/v2/analytics`)**: Monthly credit/debit bar charts and multi-month cash-flow trend visualizations via Chart.js.
- **Notifications, Profile & Security (`/v2/notifications`, `/v2/profile`, `/v2/security`)**: Real-time alerts, notification preferences, name/password/PIN updates, and active session management.

### 4. Admin & RBAC Governance (`/v2/admin/*`)
- **Role Hierarchy**: `customer` < `teller` < `manager` < `admin` < `superAdmin`.
- **Operations & Oversight**:
  - `/v2/admin`: Executive metrics (total users, active ledgers, transfers, flagged accounts).
  - `/v2/admin/users` & `/v2/admin/users/[id]`: Inspect users, suspend/unsuspend accounts, and manage roles.
  - `/v2/admin/accounts`: Freeze/unfreeze accounts, adjust daily limits, and issue system reserve funding.
  - `/v2/admin/transactions`: Flag suspicious transactions, execute atomic double-entry reversals, and export CSVs.
  - `/v2/admin/audit-logs`: Immutable audit trail with CSV export (`admin`, `superAdmin`).
  - `/v2/admin/system` & `/v2/admin/health`: Dynamic runtime system configuration (`MAX_ACCOUNTS_PER_USER`, `OTP_EXPIRY_MINUTES`, `PIN_LOCKOUT_MINUTES`, `LOGIN_LOCKOUT_MINUTES`, etc.) and live health/memory telemetry.

### 5. SEO & Frontend Architecture
- **Server-Rendered Landing Page (`/v2`)**: Semantic HTML5, `FinancialService` JSON-LD schema, canonical links, OpenGraph, and Twitter cards.
- **Crawl Control**: Dynamic `robots.txt` (`/v2/robots.txt`) and `sitemap.xml` (`/v2/sitemap.xml`) keeping authenticated `/dashboard` and `/admin` routes out of search indexes.
- **Institutional Design System**: Alabaster (`#F6F7F9`) & white (`#FFFFFF`) surfaces, Sovereign Emerald (`#0B4F3A`) & Sovereign Navy (`#0F2942`) accents, and `Plus Jakarta Sans` + `Instrument Serif` + `IBM Plex Mono` typography.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js `16.2.9` (App Router, Turbopack), React `19.2.4`, TypeScript `5`, CSS Modules, Chart.js `4.5`, Lucide React |
| **Backend** | Node.js `20+`, Express `5.2.1`, Mongoose `9.6.3`, Argon2 `0.44`, JSONWebToken `9.0`, Express Validator `7.3`, Fast-CSV `5.0`, Nodemailer `8.0`, Winston `3.19`, Helmet `8.2` |
| **Database** | MongoDB (Replica Set required for ACID transactions) |
| **Testing & QA** | Jest `30.4` + Supertest `7.2` (backend unit tests), ESLint `9`, TypeScript `tsc --noEmit` |

---

## Project Structure

```text
bank-ledger/
├── server.js                      # Express entry point & graceful shutdown
├── seed_test_data.js              # Database seeder (Customer, Admin, Super Admin, System Pool)
├── docs/images/                   # UI screenshots embedded in README
├── development docs/
│   ├── API_DOCUMENTATION.md       # Complete REST API reference (v2.0)
│   ├── PRD.md                     # Product Requirements Document
│   └── TRD.md                     # Technical Requirements Document
├── src/
│   ├── app.js                     # Express middleware, rate limiters & route mounting
│   ├── config/                    # MongoDB connection, env validation, auto-seeding
│   ├── controllers/               # auth, account, transaction, beneficiary, notification, analytics, admin
│   ├── middleware/                # auth, rbac, requestId, errorHandler, validate
│   ├── models/                    # user, account, ledger, transaction, transactionPin, otp, session, auditLog, systemConfig, etc.
│   ├── routes/                    # /api/v1/* route definitions
│   ├── services/                  # otp, pin, email, analytics, notification, csvExport
│   └── utils/                     # currency (paise/INR), serializers, audit, config, logger, regex, asyncHandler
├── tests/unit/                    # Jest unit test suites (43 tests)
└── frontend/
    ├── next.config.ts             # basePath: "/v2" & /api/* -> :3000/api/* rewrites
    └── src/
        ├── app/                   # Landing, robots.ts, sitemap.ts, (auth), (dashboard), (admin)
        ├── components/            # banking/, layout/, ui/
        └── lib/                   # api/ client & modules, context/ (Auth, Notification, Privacy), utils/
```

---

## Getting Started

### Prerequisites
- **Node.js** `v20+` and **pnpm** (or `npm`)
- **MongoDB** (Atlas or local replica set for ACID transactions)

### 1. Environment Configuration
1. Copy `.env.example` to `.env` in the repository root and configure:
   - `MONGO_URI`
   - `JWT_SECRET`, `REFRESH_TOKEN_SECRET`
   - `ALLOWED_ORIGIN=http://localhost:3001`
   - Optional SMTP/OAuth2 variables (`EMAIL_USER`, `EMAIL_PASS` or `CLIENT_ID`, `CLIENT_SECRET`, `REFRESH_TOKEN`). In development, if SMTP fails or isn't configured, OTP codes are printed directly to the backend console (`🔑 [DEV FALLBACK] OTP sent...`).
   - Optional `AUDIT_LOG_RETENTION_DAYS` (audit logs are retained permanently unless set to a positive integer).

### 2. Install & Run

**Start the Backend API (Port `3000`):**
```bash
npm install
npm run dev
```

**Start the Frontend Application (Port `3001`, served at `http://localhost:3001/v2`):**
```bash
cd frontend
npm install
npm run dev
```

### 3. Seed Test, Admin & Super Admin Credentials
Run the seeder script from the repository root to populate customers, an initial ₹50,000.00 balance, **Admin**, **Super Admin**, and **System Reserve** accounts:

```bash
node seed_test_data.js
```

| Role | Email | Password | Transaction PIN | Access |
| :--- | :--- | :--- | :--- | :--- |
| **Super Admin** | `superadmin@bankledger.com` | `SuperAdmin@123` | `123456` | Full platform + `/v2/admin` (Audit Logs, System Config, Health, Users, Accounts, Transactions) |
| **Admin** | `admin@bankledger.com` | `Admin@123` | `123456` | `/v2/admin` (Users, Accounts, Transactions, Audit Logs, System Config, Health) |
| **Customer 1** | `alice@bankledger.com` | `Password123` | `123456` | Customer portal (`/v2/dashboard`, seeded with ₹50,000.00) |
| **Customer 2** | `bob@bankledger.com` | `Password123` | `123456` | Customer portal (`/v2/dashboard`) |
| **System Pool** | `reserve@bankledger.com` | `ReservePassword123` | — | System reserve account (`systemUser: true`) |

> **Development OTP Tip**: When signing in as any seeded user in development without live SMTP, check the backend terminal for `🔑 [DEV FALLBACK] OTP sent to ...` and enter that 6-digit code on `/v2/login/otp`.

---

## Verification & Testing

```bash
# Backend unit tests (Jest — 6 suites, 43 tests)
npm test

# Frontend TypeScript, ESLint, and production build
cd frontend
npx tsc --noEmit
npm run lint
npm run build
```

---

## Additional Documentation
- **[API Documentation](./development%20docs/API_DOCUMENTATION.md)** — Detailed REST API endpoints, request/response schemas, and error codes.
- **[Changelog](./CHANGELOG.md)** — Audit remediation log and recent UI/SEO updates.
- **[Product Requirements (PRD)](./development%20docs/PRD.md)** — Business rules, personas, and user flows.
- **[Technical Requirements (TRD)](./development%20docs/TRD.md)** — Data models, security architecture, and system design.
