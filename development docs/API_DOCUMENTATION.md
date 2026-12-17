# Bank Ledger API Documentation v2.0

## Base URL
The API is exposed under `/v2/api/v1` for the frontend client, which Next.js proxies to the Express backend at `http://localhost:3000/api/v1`.

All JSON endpoints require `Content-Type: application/json`.
All authenticated endpoints require a valid JWT access token (via `token` HttpOnly cookie or `Authorization: Bearer <token>` header).

---

## Authentication (`/api/v1/auth`)

### `POST /auth/register`
Register a new customer account. Password must be at least 8 characters and contain at least one number.
- **Body:** `{ name, email, password }`
- **Returns:** `{ message, userId, pendingOtp: true }`

### `POST /auth/verify-email`
Verify registration email OTP and issue login session cookies.
- **Body:** `{ userId, otp }`
- **Returns:** `{ message, user, token }`

### `POST /auth/login`
Authenticate credentials and trigger a login MFA OTP.
- **Body:** `{ email, password }`
- **Returns:** `{ message, userId, pendingOtp: true }`

### `POST /auth/verify-login-otp`
Verify login OTP and issue access/refresh session tokens.
- **Body:** `{ userId, otp }`
- **Returns:** `{ user, token }`

### `POST /auth/refresh`
Rotate the access token using the `refreshToken` HttpOnly cookie.
- **Returns:** `{ token }`

### `POST /auth/logout`
Blacklist the access token, revoke the refresh session, and clear auth cookies.
- **Returns:** `{ message }`

### `GET /auth/me` *(Authenticated)*
Get the current authenticated user profile and PIN setup status.
- **Returns:** `{ user: { _id, email, name, role, createdAt, notificationPreferences }, hasPinSetup }`

### `POST /auth/forgot-password`
Initiate password recovery. Sends a `FORGOT_PASSWORD` OTP if the email exists and always returns a uniform message without leaking account existence or `userId`.
- **Body:** `{ email }`
- **Returns:** `{ message }`

### `POST /auth/reset-password`
Reset password with a valid `FORGOT_PASSWORD` OTP (accepts `email` or `userId`). Password must be at least 8 characters and contain at least one number.
- **Body:** `{ email?, userId?, otp, newPassword }`
- **Returns:** `{ message }`

### `POST /auth/resend-otp`
Resend OTP for public authentication flows only (`LOGIN`, `REGISTER`, `FORGOT_PASSWORD`) with a 60-second cooldown.
- **Body:** `{ userId?, email?, purpose }`
- **Returns:** `{ message }`

### `POST /auth/send-otp` *(Authenticated)*
Send a verification OTP for authenticated security operations (`CHANGE_PASSWORD`, `CHANGE_PIN`, `ADD_BENEFICIARY`, `CLOSE_ACCOUNT`, `HIGH_VALUE_TRANSFER`) with a 60-second cooldown.
- **Body:** `{ purpose }`
- **Returns:** `{ message }`

### `PATCH /auth/change-password` *(Authenticated)*
Verify `currentPassword` first, then verify `CHANGE_PASSWORD` OTP and rotate password.
- **Body:** `{ currentPassword, newPassword, otp }`
- **Returns:** `{ message }`

### `PATCH /auth/change-name` *(Authenticated)*
Update display name after verifying current password.
- **Body:** `{ name, password }`
- **Returns:** `{ message, user }`

### `POST /auth/pin/setup` | `POST /auth/pin/verify` | `PUT /auth/pin/change` | `POST /auth/pin/send-otp` *(Authenticated)*
Manage the 6-digit Argon2id-hashed transaction PIN.

### `GET /auth/sessions` | `DELETE /auth/sessions/:id` | `DELETE /auth/sessions` *(Authenticated)*
List or revoke active device sessions.

### `PATCH /auth/notifications` *(Authenticated)*
Update `emailOnLogin`, `emailOnTransaction`, and `emailOnSuspicious` preferences.

---

## Accounts (`/api/v1/accounts`) *(Authenticated)*

### `POST /accounts`
Open a new active ledger account (enforces `MAX_ACCOUNTS_PER_USER` from `systemConfig`, default `5`).
- **Body:** `{ nickname? }`
- **Returns:** `{ account }`

### `GET /accounts`
List all non-closed accounts for the current user with live balances (`balance`, `balancePaise`) and `dailyLimit` in rupees.
- **Returns:** `{ accounts }`

### `GET /accounts/summary`
Get combined total balance and per-account summary.
- **Returns:** `{ totalBalance, accounts }`

### `GET /accounts/:accountId` | `GET /accounts/balance/:accountId` | `PATCH /accounts/:accountId/nickname`
Inspect account details, fetch balance, or update nickname.

### `GET /accounts/:accountId/statement`
Get paginated statement ledger entries with running balances and full-range credit/debit totals (all amounts in rupees).
- **Query:** `?from=&to=&page=1&limit=20`
- **Returns:** `{ entries, summary: { totalCredit, totalDebit }, pagination }`

### `GET /accounts/:accountId/statement/csv`
Download the filtered account statement as a sanitized CSV file.

### `POST /accounts/:accountId/close`
Close an account after verifying the balance is `0` and validating the `CLOSE_ACCOUNT` OTP.
- **Body:** `{ otp }`
- **Returns:** `{ message, account }`

---

## Transactions (`/api/v1/transaction`) *(Authenticated)*

### `POST /transaction`
Execute an atomic double-entry transfer. Enforces idempotency first, verifies PIN, requires `HIGH_VALUE_TRANSFER` OTP when `amount >= HIGH_VALUE_THRESHOLD_PAISE` (default ₹10,000), locks the sender account inside a MongoDB transaction, and verifies daily limits and balance atomically.
- **Body:** `{ fromAccount, toAccount, amount, pin, idempotencyKey, description?, otpToken? }`
- **Returns:** `{ pendingOtp: true, thresholdRupees, message }` or `{ message, transaction }`

### `GET /transaction`
List paginated transaction history with filters (`status`, `direction`, `from`, `to`, `search`).
- **Returns:** `{ transactions, pagination }`

### `GET /transaction/export/csv`
Download filtered transactions as a sanitized CSV file.

### `GET /transaction/:id`
Get full details of a transaction owned by the user.

### `POST /transaction/system/initial-funds` *(System/Staff)*
Seed initial funds into an active account idempotently.

---

## Beneficiaries (`/api/v1/beneficiaries`) & Analytics (`/api/v1/analytics`) & Notifications (`/api/v1/notifications`)

- `GET /beneficiaries`, `POST /beneficiaries` (requires `ADD_BENEFICIARY` OTP), `DELETE /beneficiaries/:id` (requires `pin`).
- `GET /analytics/monthly` (`?year=&month=`) — returns `totalCredit`, `totalDebit`, `netSavings`, `weeklyBreakdown`, and `accountBreakdown`.
- `GET /analytics/trend` (`?months=6`) — returns monthly credit/debit/net series.
- `GET /notifications`, `PATCH /notifications/read`, `PATCH /notifications/:id/read`.

---

## Admin Panel (`/api/v1/admin`) *(RBAC Protected)*

| Endpoint | Min Role | Notes |
| --- | --- | --- |
| `GET /admin/users` | `teller` | Search by name, email, or exact ObjectId |
| `GET /admin/users/:id` | `teller` | Returns `{ user, accounts, sessions, auditLogs }` |
| `PATCH /admin/users/:id/suspend` | `admin` | Suspends user, freezes `ACTIVE` accounts, revokes sessions |
| `PATCH /admin/users/:id/unsuspend` | `admin` | Restores user and unfreezes `FROZEN` accounts |
| `PATCH /admin/users/:id/role` | `superAdmin` | Updates user role (`customer`..`superAdmin`) |
| `GET /admin/accounts` & `GET /admin/accounts/:id` | `teller` | Returns `balance` & `dailyLimit` in rupees |
| `PATCH /admin/accounts/:id/freeze` / `unfreeze` / `close` / `limit` | `manager` | Controls account lifecycle & daily limit (rupees) |
| `POST /admin/accounts/:id/fund` | `admin` | Credits an active account atomically |
| `GET /admin/transactions` & `GET /admin/transactions/:id` | `teller` | Lists or inspects transactions (serialized in rupees) |
| `PATCH /admin/transactions/:id/flag` | `manager` | Flags transaction and notifies parties |
| `POST /admin/transactions/:id/reverse` | `manager` | Atomic double-entry reversal inside locked Mongo session |
| `GET /admin/system/audit-logs` & `/export` | `admin` | Paginated audit logs and sanitized CSV export |
| `GET /admin/system/health` | `admin` | DB & host diagnostics |
| `GET /admin/system/config` & `PUT /admin/system/config` | `admin` | Reads/updates global `systemConfig` rules |

---
*For product specifications and technical design details, refer to `PRD.md` and `TRD.md` in this folder.*
