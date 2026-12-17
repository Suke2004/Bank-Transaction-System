"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/Modal";
import { useAuth } from "@/lib/context/AuthContext";
import { usePrivacy } from "@/lib/context/PrivacyContext";
import {
  Search,
  LayoutDashboard,
  Wallet,
  Send,
  Users,
  BarChart3,
  Shield,
  User,
  Bell,
  Eye,
  EyeOff,
  FileText,
} from "lucide-react";

interface CommandItem {
  id: string;
  label: string;
  hint: string;
  icon: React.ReactNode;
  action: () => void;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ isOpen, onClose }) => {
  const router = useRouter();
  const { user } = useAuth();
  const { hideBalances, toggleHideBalances } = usePrivacy();
  const [query, setQuery] = useState<string>("");

  const isAdmin = Boolean(user && ["teller", "manager", "admin", "superAdmin"].includes(user.role));

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => setQuery(""), 0);
    return () => clearTimeout(timer);
  }, [isOpen]);

  const items: CommandItem[] = useMemo(() => {
    const base: CommandItem[] = [
      {
        id: "nav-dashboard",
        label: "Go to Dashboard",
        hint: "Overview & Net Worth",
        icon: <LayoutDashboard size={16} />,
        action: () => router.push("/dashboard"),
      },
      {
        id: "nav-transfer",
        label: "New Money Transfer",
        hint: "Send funds with PIN & MFA",
        icon: <Send size={16} />,
        action: () => router.push("/transfer"),
      },
      {
        id: "nav-accounts",
        label: "Account Ledgers",
        hint: "View balances & statements",
        icon: <Wallet size={16} />,
        action: () => router.push("/accounts"),
      },
      {
        id: "nav-transactions",
        label: "Transaction History",
        hint: "Filter & export CSV",
        icon: <FileText size={16} />,
        action: () => router.push("/transactions"),
      },
      {
        id: "nav-beneficiaries",
        label: "Saved Beneficiaries",
        hint: "Manage payees",
        icon: <Users size={16} />,
        action: () => router.push("/beneficiaries"),
      },
      {
        id: "nav-analytics",
        label: "Financial Insights",
        hint: "Weekly & 6-month trends",
        icon: <BarChart3 size={16} />,
        action: () => router.push("/analytics"),
      },
      {
        id: "nav-notifications",
        label: "Notifications",
        hint: "Security & transfer alerts",
        icon: <Bell size={16} />,
        action: () => router.push("/notifications"),
      },
      {
        id: "nav-security",
        label: "Security Center",
        hint: "Password, PIN & sessions",
        icon: <Shield size={16} />,
        action: () => router.push("/security"),
      },
      {
        id: "nav-profile",
        label: "Profile & Preferences",
        hint: "Display name & email policies",
        icon: <User size={16} />,
        action: () => router.push("/profile"),
      },
      {
        id: "act-privacy",
        label: hideBalances ? "Show Account Balances" : "Hide Account Balances",
        hint: "Toggle privacy mode",
        icon: hideBalances ? <Eye size={16} /> : <EyeOff size={16} />,
        action: () => toggleHideBalances(),
      },
    ];

    if (isAdmin) {
      base.push({
        id: "nav-admin",
        label: "Open Admin Operations Center",
        hint: "Users, ledgers, audit logs",
        icon: <Shield size={16} />,
        action: () => router.push("/admin"),
      });
    }

    return base;
  }, [router, hideBalances, toggleHideBalances, isAdmin]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) => i.label.toLowerCase().includes(q) || i.hint.toLowerCase().includes(q)
    );
  }, [items, query]);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Quick Command (Ctrl+K)">
      <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", background: "rgba(6, 9, 19, 0.8)", border: "1px solid var(--border)", padding: "10px 14px", borderRadius: "10px" }}>
          <Search size={16} style={{ color: "var(--text-secondary)" }} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a page or action (e.g. transfer, privacy, security)..."
            autoFocus
            style={{ background: "none", border: "none", color: "var(--text-primary)", fontSize: "14px", width: "100%" }}
          />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "6px", maxHeight: "320px", overflowY: "auto" }}>
          {filtered.length === 0 ? (
            <p style={{ textAlign: "center", color: "var(--text-secondary)", padding: "24px 0", fontSize: "13px" }}>
              No matching commands found.
            </p>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.action();
                  onClose();
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "10px 12px",
                  borderRadius: "8px",
                  background: "rgba(255, 255, 255, 0.02)",
                  border: "1px solid transparent",
                  textAlign: "left",
                  transition: "background 0.15s ease, border-color 0.15s ease",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "rgba(59, 130, 246, 0.1)";
                  e.currentTarget.style.borderColor = "rgba(59, 130, 246, 0.25)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "rgba(255, 255, 255, 0.02)";
                  e.currentTarget.style.borderColor = "transparent";
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px", color: "var(--text-primary)", fontSize: "14px", fontWeight: 500 }}>
                  <span style={{ color: "var(--accent-blue)", display: "flex" }}>{item.icon}</span>
                  <span>{item.label}</span>
                </div>
                <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>{item.hint}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
};
