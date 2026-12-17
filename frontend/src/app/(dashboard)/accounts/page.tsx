"use client";

import React, { useEffect, useState, useCallback } from "react";
import { getAccounts, createAccount, depositToAccount, Account } from "@/lib/api/accounts";
import { getErrorMessage } from "@/lib/api/client";
import { AccountCard } from "@/components/banking/AccountCard";
import { Skeleton } from "@/components/ui/Skeleton";
import { Modal } from "@/components/ui/Modal";
import { showToast } from "@/lib/utils/toast";
import { Plus, ShieldAlert, ArrowDownToLine } from "lucide-react";

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [nickname, setNickname] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Self-service deposit modal state
  const [depositOpen, setDepositOpen] = useState<boolean>(false);
  const [depositAccountId, setDepositAccountId] = useState<string>("");
  const [depositAmount, setDepositAmount] = useState<string>("");
  const [depositRail, setDepositRail] = useState<"UPI" | "NETBANKING" | "IMPS">("UPI");
  const [depositMemo, setDepositMemo] = useState<string>("");
  const [depositing, setDepositing] = useState<boolean>(false);

  const loadAccounts = useCallback(async () => {
    try {
      const res = await getAccounts();
      setAccounts(res.accounts || []);
    } catch (err: unknown) {
      showToast(getErrorMessage(err, "Failed to load accounts"), "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await getAccounts();
        if (active) setAccounts(res.accounts || []);
      } catch (err: unknown) {
        if (active) showToast(getErrorMessage(err, "Failed to load accounts"), "error");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleOpenAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await createAccount(nickname.trim() || undefined);
      showToast("Account ledger created successfully", "success");
      setNickname("");
      setModalOpen(false);
      await loadAccounts();
    } catch (err: unknown) {
      showToast(getErrorMessage(err, "Could not open new account"), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const openDepositModal = () => {
    const activeAccs = accounts.filter((a) => a.status === "ACTIVE");
    if (activeAccs.length > 0 && !depositAccountId) {
      setDepositAccountId(activeAccs[0]._id);
    }
    setDepositOpen(true);
  };

  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = depositAccountId || accounts.find((a) => a.status === "ACTIVE")?._id || "";
    const amt = Number(depositAmount);
    if (!targetId) {
      showToast("Please select an active account", "warning");
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast("Please enter a valid deposit amount", "warning");
      return;
    }
    try {
      setDepositing(true);
      await depositToAccount(targetId, {
        amount: amt,
        rail: depositRail,
        description: depositMemo.trim() || undefined,
      });
      showToast(`₹${amt.toLocaleString("en-IN")} deposited via ${depositRail}`, "success");
      setDepositAmount("");
      setDepositMemo("");
      setDepositOpen(false);
      await loadAccounts();
    } catch (err: unknown) {
      showToast(getErrorMessage(err, "Deposit failed"), "error");
    } finally {
      setDepositing(false);
    }
  };

  return (
    <div style={{ animation: "slideUp var(--transition-normal)", display: "flex", flexDirection: "column", gap: "32px" }}>
      {/* Header section */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "16px" }}>
        <div>
          <h1 style={{ fontSize: "28px", fontWeight: 700, marginBottom: "4px" }}>Account Ledgers</h1>
          <p style={{ color: "var(--text-secondary)" }}>Manage your multiple active balances and credit accounts.</p>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={openDepositModal}
            className="btn btn-secondary"
            disabled={loading || accounts.filter((a) => a.status === "ACTIVE").length === 0}
          >
            <ArrowDownToLine size={18} />
            <span>Add Funds</span>
          </button>

          <button
            onClick={() => setModalOpen(true)}
            className="btn btn-primary"
            disabled={loading || accounts.length >= 5}
          >
            <Plus size={18} />
            <span>Open New Ledger</span>
          </button>
        </div>
      </div>

      {/* Account cards grid */}
      {loading ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "20px" }}>
          <Skeleton height="160px" />
          <Skeleton height="160px" />
          <Skeleton height="160px" />
        </div>
      ) : accounts.length === 0 ? (
        <div className="glass-card" style={{ padding: "60px 20px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: "16px" }}>
          <ShieldAlert size={48} style={{ color: "var(--text-secondary)" }} />
          <h2 style={{ fontSize: "20px", fontWeight: 600 }}>No Accounts Found</h2>
          <p style={{ color: "var(--text-secondary)", maxWidth: "400px", margin: "0 auto 16px auto", textAlign: "center" }}>
            You do not have any active ledger accounts. Open a new ledger account to start sending and receiving funds.
          </p>
          <button onClick={() => setModalOpen(true)} className="btn btn-primary">
            Open Your First Account
          </button>
        </div>
      ) : (
        <div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "24px" }}>
            {accounts.map((acc) => (
              <AccountCard key={acc._id} account={acc} onRefresh={loadAccounts} />
            ))}
          </div>

          {accounts.length >= 5 && (
            <div style={{ marginTop: "24px", padding: "16px", background: "rgba(255, 77, 106, 0.08)", border: "1px solid rgba(255, 77, 106, 0.3)", borderRadius: "8px", display: "flex", alignItems: "center", gap: "12px", color: "var(--error)", fontSize: "14px" }}>
              <ShieldAlert size={18} />
              <span>You have reached the maximum limit of 5 active ledger accounts per customer.</span>
            </div>
          )}
        </div>
      )}

      {/* Modal for opening account */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Open Account Ledger">
        <p style={{ color: "var(--text-secondary)", fontSize: "14px", marginBottom: "20px" }}>
          Give your new ledger account a nickname for easy identification (e.g. &quot;Savings Account&quot;, &quot;Business Vault&quot;).
        </p>

        <form onSubmit={handleOpenAccount} className="form">
          <div className="form-group">
            <label className="form-label">Account Nickname (Optional)</label>
            <input
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="e.g. Expense Pool"
              maxLength={50}
              className="form-input"
              autoFocus
            />
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "24px" }}>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn btn-secondary"
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? "Opening Ledger..." : "Open Account"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Self-service Deposit Modal */}
      <Modal
        isOpen={depositOpen}
        onClose={() => !depositing && setDepositOpen(false)}
        title="Add Funds (Self-Service Deposit)"
      >
        <form onSubmit={handleDeposit} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Destination Account</label>
            <select
              className="form-input"
              value={depositAccountId}
              onChange={(e) => setDepositAccountId(e.target.value)}
              required
            >
              {accounts
                .filter((a) => a.status === "ACTIVE")
                .map((acc) => (
                  <option key={acc._id} value={acc._id}>
                    {acc.nickname || "Savings Account"} — ₹{(acc.balance || 0).toLocaleString("en-IN")}
                  </option>
                ))}
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Funding Rail</label>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px" }}>
              {(["UPI", "NETBANKING", "IMPS"] as const).map((rail) => (
                <button
                  key={rail}
                  type="button"
                  onClick={() => setDepositRail(rail)}
                  style={{
                    padding: "10px 8px",
                    borderRadius: "8px",
                    fontSize: "13px",
                    fontWeight: 600,
                    border: depositRail === rail ? "1.5px solid var(--accent-primary)" : "1px solid var(--border)",
                    background: depositRail === rail ? "rgba(11, 79, 58, 0.08)" : "#ffffff",
                    color: depositRail === rail ? "var(--accent-primary)" : "var(--text-secondary)",
                  }}
                >
                  {rail === "NETBANKING" ? "NetBanking" : rail}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Amount (INR)</label>
            <input
              type="number"
              min="1"
              max="1000000"
              step="0.01"
              value={depositAmount}
              onChange={(e) => setDepositAmount(e.target.value)}
              placeholder="e.g. 25000"
              className="form-input mono-amount"
              required
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Reference Note (Optional)</label>
            <input
              type="text"
              value={depositMemo}
              onChange={(e) => setDepositMemo(e.target.value)}
              placeholder="e.g. Treasury top-up"
              maxLength={120}
              className="form-input"
            />
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "8px" }}>
            <button
              type="button"
              onClick={() => setDepositOpen(false)}
              className="btn btn-secondary"
              disabled={depositing}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={depositing}>
              {depositing ? "Crediting Funds..." : "Deposit Funds"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
