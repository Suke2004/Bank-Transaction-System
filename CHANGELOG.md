# Changelog — Repository Audit & Remediation

This document summarizes the defects identified across the Bank Ledger backend, frontend, seed/tooling configuration, and test suite, along with the implemented fixes.

---

## 3. UI Redesign, SEO & Seeding (v2.1)

- **Institutional Banking UI Redesign (`globals.css`, `layout.tsx`, `AuthLayout.module.css`, `Navbar.module.css`, `AdminSidebar.module.css`, `dashboard/page.module.css`, `AccountCard.module.css`, `MonthlyChartInner.tsx`, `TrendChartInner.tsx`, `OtpInput.module.css`, `PinInput.module.css`):**
  - Replaced dark-mode glassmorphism with a light-first institutional palette (`#F6F7F9` alabaster, `#FFFFFF` cards, `#0B4F3A` Sovereign Emerald, `#0F2942` Sovereign Navy) and `Plus Jakarta Sans` + `Instrument Serif` + `IBM Plex Mono` typography.
  - Fixed missing `.formGroup` / `.formLabel` / `.formInput` classes in `AuthLayout.module.css` affecting auth pages.
  - Added `skipAuthRefresh: true` on public auth endpoints in `frontend/src/lib/api/auth.ts` and guarded public-route redirects in `AuthContext.tsx`.
- **SEO Foundation (`frontend/src/app/page.tsx`, `layout.tsx`, `robots.ts`, `sitemap.ts`):**
  - Added a server-rendered landing page at `/v2` with `FinancialService` JSON-LD, OpenGraph/Twitter metadata, `robots.txt`, and `sitemap.xml`.
- **Admin & Super Admin Seeding (`seed_test_data.js`):**
  - Added dedicated `admin@bankledger.com` (`role: "admin"`) and `superadmin@bankledger.com` (`role: "superAdmin"`) accounts with preconfigured 6-digit PINs.

---

## 1. Backend Fixes

### Financial Integrity & Double-Entry Concurrency
- **Concurrent balance / double-spend protection (`src/models/account.model.js`, `src/controllers/transaction.controller.js`, `src/controllers/admin.controller.js`):**
  - Added `txSeq` on `accountSchema`, session-aware `getBalance(session)`, and batched `getBalancesMap(accountIds, session)`.
  - `createTransaction` and `reverseTransaction` now acquire a WiredTiger document write lock (`findOneAndUpdate` incrementing `txSeq`) on the debited account inside the MongoDB session before evaluating daily transfer limits and ledger balances.
  - Added currency equality verification (`fromUserAccount.currency === toUserAccount.currency`) before executing transfers.
- **Idempotency ordering (`src/controllers/transaction.controller.js`, `src/controllers/admin.controller.js`):**
  - Moved `idempotencyKey` lookup in `createTransaction` to execute *before* PIN verification, high-value OTP dispatch, and balance checks (and scoped key ownership checks to the caller).
  - Added idempotency pre-checks to `createInitialFundsTransaction` and replaced `Date.now()` in `fundAccount` with `crypto.randomUUID()`.
- **Admin transaction & account serialization (`src/utils/serializers.js`, `src/controllers/admin.controller.js`, `src/controllers/account.controller.js`):**
  - Extracted shared `serializeTransaction` and `serializeAccount` helpers.
  - Fixed `ReferenceError: serializeTransaction is not defined` in `getTransactionAdmin`.
  - Converted `dailyLimit` from paise to rupees on all account read/write responses (resolving the 100x limit corruption bug in Admin Accounts Control) and serialized `fundAccount` / `flagTransaction` / `reverseTransaction` responses in rupees.
  - Eliminated N+1 balance queries in `getUserAccountsController`, `getAccountSummaryController`, `getUserDetail`, and `listAllAccounts` using `accountModel.getBalancesMap`.

### Authentication, OTP, PIN & RBAC Security
- **Separated public vs. authenticated OTP flows (`src/routes/auth.routes.js`, `src/controllers/auth.controller.js`):**
  - Restricted `POST /api/v1/auth/resend-otp` to public purposes (`LOGIN`, `REGISTER`, `FORGOT_PASSWORD`) with validation.
  - Added `POST /api/v1/auth/send-otp` protected by `authMiddleware` for authenticated operations (`CHANGE_PASSWORD`, `CHANGE_PIN`, `ADD_BENEFICIARY`, `CLOSE_ACCOUNT`, `HIGH_VALUE_TRANSFER`).
- **Privacy & lockout hardening (`src/controllers/auth.controller.js`, `src/services/otp.service.js`, `src/services/pin.service.js`):**
  - Removed `userId` leakage and user enumeration from `POST /api/v1/auth/forgot-password`; updated `POST /api/v1/auth/reset-password` to accept `email` or `userId`.
  - Gated raw OTP console logging behind `NODE_ENV === "development"` and fixed `crypto.randomInt(100000, 1000000)` to include `999999`.
  - Replaced non-atomic read-modify-write attempt counters in `otpService.verifyOtp`, `pinService.verifyPin`, and `userLoginController` with atomic `$inc` updates.
  - Reordered `changePasswordController`, `changePinController`, and `closeAccountController` to validate current credentials/zero balance *before* consuming OTPs.
  - Decoded JWT / refresh session in `userLogoutController` so logout audit logs record `userId`.
- **Consistent validation & system config enforcement (`src/middleware/validate.middleware.js`, `src/routes/*.js`, `src/utils/config.js`):**
  - Exported and wired `runValidation` and `validateObjectIdParam` across `auth.routes.js`, `admin.routes.js`, `beneficiary.routes.js`, and `notification.routes.js`.
  - Injected `purpose: "CLOSE_ACCOUNT"` in `accounts.routes.js` for `POST /:accountId/close`.
  - Unified password policy (`>= 8` chars + 1 digit) and email normalization (`trim().toLowerCase()`) across `user.model.js` and `validate.middleware.js`.
  - Wired `systemConfig` lookups (`getConfigValue`) into `account.controller.js` (`MAX_ACCOUNTS_PER_USER`), `otp.service.js` (`OTP_EXPIRY_MINUTES`), `pin.service.js` (`PIN_LOCKOUT_MINUTES`), and `auth.controller.js` (`LOGIN_LOCKOUT_MINUTES`).
  - Fixed `validateSystemConfig` so numeric `0` values are accepted.

### Data Models, CSV Exports, HTTP Layer & Seeding
- **Schema & audit integrity (`src/models/ledger.model.js`, `src/models/auditLog.model.js`):**
  - Fixed `ledgerSchema.account` `ref` from `"Account"` to `"account"`.
  - Synchronized `AUDIT_ACTIONS` with all controller audit events and made `AuditLog` TTL deletion opt-in when `AUDIT_LOG_RETENTION_DAYS > 0`.
  - Added `auditLogs` to `admin.controller.js` `getUserDetail` and account freeze/unfreeze on `suspendUser`/`unsuspendUser`.
- **CSV export & `fast-csv` v5 fix (`src/services/csvExport.service.js`):**
  - Fixed `writeCsv` to return the `fastcsv.writeToString(rows, options)` Promise directly (resolving `fast-csv@5` callback hang).
  - Added `sanitizeCsvCell` to neutralize spreadsheet formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`) and supported `AuditLogModel` (`userId`/`ip`/`metadata`) natively.
- **HTTP, ReDoS & Seeding (`src/app.js`, `src/utils/regex.js`, `src/services/email.service.js`, `seed_test_data.js`, `package.json`):**
  - Removed `type: "*/*"` from `express.json()`, escaped `$regex` search inputs via `escapeRegex`, skipped startup `transporter.verify()` during Jest runs, fixed `seed_test_data.js` double-hashing and `System Reserve` ownership, and made root `npm start` cross-platform on Windows.

---

## 2. Frontend Fixes

### Broken Flows & API Client
- **CSV exports under `/v2` `basePath` (`frontend/src/lib/api/accounts.ts`, `transactions.ts`, `admin.ts`, `accounts/[id]/page.tsx`):** Prefixed CSV URLs with `/v2` (`BASE_PATH`) so browser downloads hit the Next.js rewrite proxy instead of 404ing.
- **Authenticated OTP flows (`accounts/[id]/page.tsx`, `beneficiaries/page.tsx`, `security/page.tsx`, `transfer/page.tsx`):** Switched authenticated OTP requests to `sendAuthOtp` (`POST /api/v1/auth/send-otp`).
- **Token refresh queue & query serialization (`frontend/src/lib/api/client.ts`):** Added rejection propagation for queued 401 refresh subscribers on refresh failure and added `buildQueryString` to omit `undefined`/`null`/`""` query parameters.
- **Auth & PIN UX (`login/otp/page.tsx`, `setup-pin/page.tsx`, `forgot-password/*`):**
  - Updated `LoginOtpPage` to call `refreshUser()` before redirecting so `hasPinSetup` is accurate.
  - Added `key={stage}` to `PinInput` in `SetupPinPage` so Stage 2 starts cleared.
  - Removed OTP from the URL query string in the forgot-password flow (passing recovery email/OTP via `sessionStorage` and clearing after reset).
- **Transfers, Statements & Notifications (`transfer/page.tsx`, `accounts/[id]/page.tsx`, `TransactionRow.tsx`, `NotificationContext.tsx`, `NotificationsPage`):**
  - Fixed recipient prefill query param mismatch (`toAccountId` / `to`), wired `isError` states for `PinInput`/`OtpInput`, and kept users on Step 3 on OTP errors.
  - Displayed backend-computed full-statement totals (`summary.totalCredit` / `summary.totalDebit`) instead of page-sliced sums.
  - Handled self-transfers cleanly in `TransactionRow`.
  - Wired `"notifications-marked-read"` listener in `NotificationContext` and direct `refreshNotifications()` calls so the navbar badge updates immediately.

### Admin Portal & RBAC Alignment
- **Role alignment (`admin/page.tsx`, `admin/users/[id]/page.tsx`):** Gated `adminGetSystemHealth()` and Suspend/Unsuspend controls to `admin`/`superAdmin` matching backend RBAC, and rendered user `auditLogs`.
- **Deep-linking & filters (`admin/transactions/page.tsx`, `admin/audit-logs/page.tsx`, `admin/accounts/page.tsx`):**
  - Added `?id=` query handling in `AdminTransactionsControlPage` to open flagged transaction details directly.
  - Updated `AdminAuditLogsPage` filter options to match backend `AUDIT_ACTIONS`.
  - Fixed `dailyLimit` display/editing in rupees and added `NaN`/negative guards.
- **Analytics (`analytics.service.js`, `analytics.controller.js`, `analytics/page.tsx`, `dashboard/page.tsx`):** Added `weeklyBreakdown` aggregation and rendered weekly credit/debit charts on both Dashboard and Analytics pages.

### Styling, Responsiveness, Tooling & ESLint
- **CSS & Layout (`globals.css`, `Navbar.tsx`, `Navbar.module.css`, `AdminSidebar.module.css`, `AuthLayout.module.css`, `(dashboard)/layout.tsx`):**
  - Fixed literal `"styles.submitBtn"` / `"styles.sendBtn"` `className` bugs across auth pages and `BeneficiaryCard`.
  - Added `.metrics` styling in `AuthLayout.module.css`, fixed `var(--border-color)` → `var(--border)`, removed invalid `textAnchor` CSS styles, added mobile navigation drawer to `Navbar`, and added responsive CSS grid classes (`.responsive-split`, `.responsive-split-even`, `.responsive-split-profile`).
- **Port Configuration & Strict TypeScript/ESLint (`frontend/package.json`, all `frontend/src/**`):**
  - Configured `next dev -p 3001` and `next start -p 3001` to avoid colliding with backend port `3000`.
  - Replaced `any` types with explicit interfaces and error helpers, refactored synchronous `setState` in `useEffect` hooks and `Modal` hydration check (`useSyncExternalStore`), cleaned up unused imports and unescaped JSX entities — bringing ESLint from **178 problems (121 errors, 57 warnings)** to **0 errors and 0 warnings**.

---

## 3. Modern Banking UI Overhaul & Remaining Features

### Design System, Privacy & Navigation
- **Obsidian-slate dark palette & tabular numerals (`frontend/src/app/globals.css`):** Refined `--bg-deep`, `--surface`, `--surface-card`, and `--surface-elevated` tokens, plus `.mono-amount` (`font-variant-numeric: tabular-nums`) for aligned currency figures.
- **Balance Privacy Mode (`frontend/src/lib/context/PrivacyContext.tsx`, `frontend/src/app/layout.tsx`, `Navbar.tsx`):** Added persistent `PrivacyProvider` (`localStorage`) with a one-click `Eye`/`EyeOff` toggle in the top bar and dashboard hero to mask/unmask balances across cards, hero liquidity, and account detail views.
- **`Ctrl+K` / `Cmd+K` Command Palette (`frontend/src/components/layout/CommandPalette.tsx`, `Navbar.tsx`):** Added keyboard-driven quick navigation for pages, privacy mode toggling, and admin portal shortcuts.

### Fintech Bento Dashboard, Cards, Transfers & Analytics
- **Bento Hero Dashboard (`frontend/src/app/(dashboard)/dashboard/page.tsx`, `page.module.css`):** Replaced the flat metric row with a Bento hero featuring Total Combined Liquidity, monthly net cash-flow delta pill, inline privacy toggle, Monthly Inflow/Outflow mini-cards, and 1-click **Quick Send** saved-beneficiary pills.
- **Virtual Ledger Cards (`frontend/src/components/banking/AccountCard.tsx`, `AccountCard.module.css`):** Upgraded account cards with privacy-masked balances, daily limit indicator, and a direct `Send` action (`/transfer?fromAccountId=...`) on `ACTIVE` accounts.
- **Transparent Transfer Wizard (`frontend/src/app/(dashboard)/transfer/page.tsx`):** Added `fromAccountId` query preselection, Saved Payees quick-pick chips in Step 1, transparent `₹0.00 (Instant Ledger)` fee & projected post-transfer balance preview in Step 2, and a **View Official Receipt** button in Step 4.
- **6-Month Trend Area Chart (`frontend/src/components/banking/TrendChart.tsx`, `TrendChartInner.tsx`, `frontend/src/app/(dashboard)/analytics/page.tsx`):** Added an SSR-safe Chart.js multi-series `Line` area chart (credits, debits, and dashed net cash flow) above the 6-month trends table.

### Admin Portal Completion
- **Admin Close Account (`frontend/src/app/(admin)/admin/accounts/page.tsx`):** Wired `adminCloseAccount` (`PATCH /api/v1/admin/accounts/:id/close`) with `ConfirmModal` confirmation for manager+ roles on non-closed accounts.
