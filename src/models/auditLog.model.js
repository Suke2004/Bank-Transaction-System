const mongoose = require("mongoose");

/**
 * auditLog.model.js — Immutable audit trail
 *
 * In regulated financial environments (PCI-DSS, RBI guidelines, SOX),
 * every sensitive action must be logged in an append-only, tamper-evident log.
 * This is not optional — it's required for compliance and forensic investigation.
 *
 * Design decisions:
 * - Immutable: same hooks as ledger.model.js — updates/deletes throw errors
 * - TTL: 90 days default (configurable via AUDIT_LOG_RETENTION_DAYS)
 * - metadata: Mixed type — flexible enough to store context per action type
 * - ip + userAgent: required for forensic analysis after a breach
 * - requestId: links to the Morgan/Winston HTTP log for the same request
 */

const AUDIT_ACTIONS = [
  "USER_REGISTER",
  "USER_REGISTER_INITIATED",
  "USER_EMAIL_VERIFIED",
  "USER_LOGIN",
  "USER_LOGIN_OTP_SENT",
  "USER_LOGIN_SUCCESS",
  "USER_LOGOUT",
  "TOKEN_REFRESH",
  "ACCOUNT_LOCKED_OUT",
  "USER_PASSWORD_CHANGED",
  "USER_NAME_CHANGED",
  "FORGOT_PASSWORD_REQUESTED",
  "USER_PASSWORD_RESET_SUCCESS",
  "OTP_SENT",
  "OTP_RESENT",
  "PIN_SETUP_SUCCESS",
  "PIN_CHANGED_SUCCESS",
  "PIN_CHANGE_OTP_SENT",
  "SESSION_REVOKED",
  "ALL_OTHER_SESSIONS_REVOKED",
  "NOTIFICATION_PREFERENCES_UPDATED",
  "ACCOUNT_CREATED",
  "ACCOUNT_NICKNAME_UPDATED",
  "ACCOUNT_CLOSED",
  "TRANSACTION_INITIATED",
  "TRANSACTION_COMPLETED",
  "TRANSACTION_FAILED",
  "INITIAL_FUNDS_ADDED",
  "BENEFICIARY_ADDED",
  "BENEFICIARY_DELETED",
  "USER_SUSPENDED",
  "USER_UNSUSPENDED",
  "USER_ROLE_CHANGED",
  "ACCOUNT_FROZEN",
  "ACCOUNT_UNFROZEN",
  "ACCOUNT_CLOSED_BY_ADMIN",
  "ACCOUNT_LIMIT_CHANGED",
  "ACCOUNT_FUNDED",
  "TRANSACTION_FLAGGED",
  "TRANSACTION_REVERSED",
  "CONFIG_UPDATED",
  "DEPOSIT_COMPLETED",
  "TOTP_ENABLED",
  "TOTP_DISABLED",
];

const auditLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      index: true,
      // nullable for failed login attempts where user may not exist
    },
    action: {
      type: String,
      required: [true, "Audit action is required"],
      enum: AUDIT_ACTIONS,
      index: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    ip: {
      type: String,
    },
    userAgent: {
      type: String,
    },
    requestId: {
      type: String,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Compound index for efficient queries: "all transactions for user X"
auditLogSchema.index({ userId: 1, action: 1, createdAt: -1 });

// Optional TTL retention only when explicitly configured (> 0 days);
// financial audit logs should be retained permanently unless retention is opted in.
const retentionDays = parseInt(process.env.AUDIT_LOG_RETENTION_DAYS || "0", 10);
if (Number.isFinite(retentionDays) && retentionDays > 0) {
  auditLogSchema.index(
    { createdAt: 1 },
    { expireAfterSeconds: retentionDays * 24 * 60 * 60 }
  );
}

auditLogSchema.pre("save", function () {
  if (!this.isNew) {
    throw new Error("Audit log entries are immutable and cannot be modified");
  }
});

function preventMutation() {
  throw new Error("Audit log entries are immutable and cannot be updated or deleted");
}

auditLogSchema.pre("updateOne", preventMutation);
auditLogSchema.pre("updateMany", preventMutation);
auditLogSchema.pre("findOneAndUpdate", preventMutation);
auditLogSchema.pre("deleteOne", preventMutation);
auditLogSchema.pre("deleteMany", preventMutation);
auditLogSchema.pre("findOneAndDelete", preventMutation);

const AuditLogModel = mongoose.model("auditLog", auditLogSchema);

module.exports = { AuditLogModel, AUDIT_ACTIONS };
