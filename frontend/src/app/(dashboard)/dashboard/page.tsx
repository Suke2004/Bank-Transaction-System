"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import styles from "./page.module.css";
import { useAuth } from "@/lib/context/AuthContext";
import { usePrivacy } from "@/lib/context/PrivacyContext";
import { getAccounts, Account } from "@/lib/api/accounts";
import { getMonthlyAnalytics, MonthlyAnalytics } from "@/lib/api/analytics";
import { getTransactions, Transaction } from "@/lib/api/transactions";
import { getBeneficiaries, Beneficiary } from "@/lib/api/beneficiaries";
import { formatRupees } from "@/lib/utils/currency";
import { AccountCard } from "@/components/banking/AccountCard";
import { TransactionRow } from "@/components/banking/TransactionRow";
import { FraudAlertBanner } from "@/components/banking/FraudAlertBanner";
import { MonthlyChart } from "@/components/banking/MonthlyChart";
import { Skeleton } from "@/components/ui/Skeleton";
import { 
  TrendingUp, 
  TrendingDown, 
  Send, 
  PlusCircle, 
  Users, 
  BarChart3,
  Eye,
  EyeOff,
  ArrowUpRight
} from "lucide-react";

export default function DashboardPage() {
  const { user } = useAuth();
  const { hideBalances, toggleHideBalances, maskValue } = usePrivacy();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [analytics, setAnalytics] = useState<MonthlyAnalytics | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const loadData = async () => {
      try {
        const [accsRes, analyticsRes, txRes, benRes] = await Promise.all([
          getAccounts(),
          getMonthlyAnalytics(),
          getTransactions({ limit: 5 }),
          getBeneficiaries().catch(() => ({ beneficiaries: [] }))
        ]);
        setAccounts(accsRes.accounts || []);
        setAnalytics(analyticsRes.analytics || null);
        setTransactions(txRes.transactions || []);
        setBeneficiaries(benRes.beneficiaries || []);
      } catch (err) {
        console.error("Error loading dashboard data:", err);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  const totalBalance = accounts.reduce((acc, curr) => acc + (curr.balance || 0), 0);
  const monthlyCredit = analytics?.totalCredit || 0;
  const monthlyDebit = analytics?.totalDebit || 0;
  const monthlyNet = monthlyCredit - monthlyDebit;

  // Time-based greeting helper
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  };

  return (
    <div className={styles.container}>
      <FraudAlertBanner show={accounts.some(acc => acc.isFlaggedFraud)} />

      {/* Welcome & Greeting */}
      <div className={styles.welcomeSection} style={{ flexWrap: "wrap", gap: "16px" }}>
        <div>
          <h1 className={styles.welcomeHeading}>
            {getGreeting()}, {user?.name || "User"} 👋
          </h1>
          <p className={styles.welcomeSubtitle}>
            Here is your financial ledger overview for today.
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px" }}>
          <span style={{
            fontSize: "12px",
            fontWeight: 600,
            padding: "6px 12px",
            borderRadius: "999px",
            background: "rgba(11, 79, 58, 0.08)",
            color: "var(--accent-primary)",
            border: "1px solid rgba(11, 79, 58, 0.2)",
          }}>
            KYC: {user?.kycStatus || "VERIFIED"}
          </span>
          <Link
            href="/security"
            style={{
              fontSize: "12px",
              fontWeight: 600,
              padding: "6px 12px",
              borderRadius: "999px",
              background: user?.totpEnabled ? "rgba(11, 79, 58, 0.08)" : "var(--surface-elevated)",
              color: user?.totpEnabled ? "var(--accent-primary)" : "var(--text-secondary)",
              border: "1px solid var(--border)",
            }}
          >
            2FA App: {user?.totpEnabled ? "Enabled" : "Not Set"}
          </Link>
          {user?.lastLoginAt && (
            <span style={{
              fontSize: "12px",
              color: "var(--text-secondary)",
              padding: "6px 12px",
              borderRadius: "999px",
              background: "#ffffff",
              border: "1px solid var(--border)",
            }}>
              Last sign-in: {new Date(user.lastLoginAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
              {user.lastLoginIp ? ` (${user.lastLoginIp})` : ""}
            </span>
          )}
        </div>
      </div>

      {/* Bento Hero Overview */}
      <div className={styles.bentoHero}>
        <div className={styles.heroNetWorthCard}>
          <div>
            <div className={styles.heroTopRow}>
              <span className={styles.heroLabel}>Total Combined Liquidity</span>
              <button
                type="button"
                onClick={toggleHideBalances}
                className={styles.privacyBtn}
                aria-label={hideBalances ? "Show balances" : "Hide balances"}
              >
                {hideBalances ? <Eye size={14} /> : <EyeOff size={14} />}
                <span>{hideBalances ? "Show" : "Hide"}</span>
              </button>
            </div>
            <div style={{ marginTop: "12px" }}>
              {loading ? (
                <Skeleton width="220px" height="44px" />
              ) : (
                <div className={`${styles.heroAmount} mono-amount`}>
                  {maskValue(formatRupees(totalBalance))}
                </div>
              )}
            </div>
          </div>

          <div className={styles.heroMetaRow}>
            {!loading && (
              <span
                className={`${styles.netDeltaBadge} ${
                  monthlyNet >= 0 ? styles.netDeltaPos : styles.netDeltaNeg
                } mono-amount`}
              >
                {monthlyNet >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                {monthlyNet >= 0 ? "+" : ""}
                {maskValue(formatRupees(monthlyNet))} this month
              </span>
            )}
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              <Link href="/transfer" className="btn btn-primary" style={{ padding: "9px 16px", fontSize: "13px" }}>
                <Send size={14} />
                <span>Send Money</span>
              </Link>
              <Link href="/transactions" className="btn btn-secondary" style={{ padding: "9px 16px", fontSize: "13px" }}>
                <span>Statements</span>
                <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>
        </div>

        <div className={styles.bentoSideStack}>
          <div className={styles.bentoMiniGrid}>
            <div className={styles.metricCard}>
              <div className={`${styles.iconWrapper} ${styles.iconWrapperEmerald}`}>
                <TrendingUp size={22} />
              </div>
              <div className={styles.metricInfo}>
                <span className={styles.metricLabel}>Monthly Inflow</span>
                {loading ? (
                  <Skeleton width="100px" height="26px" />
                ) : (
                  <span className={`${styles.metricValue} mono-amount`}>
                    {maskValue(formatRupees(monthlyCredit))}
                  </span>
                )}
              </div>
            </div>

            <div className={styles.metricCard}>
              <div className={`${styles.iconWrapper} ${styles.iconWrapperRose}`}>
                <TrendingDown size={22} />
              </div>
              <div className={styles.metricInfo}>
                <span className={styles.metricLabel}>Monthly Outflow</span>
                {loading ? (
                  <Skeleton width="100px" height="26px" />
                ) : (
                  <span className={`${styles.metricValue} mono-amount`}>
                    {maskValue(formatRupees(monthlyDebit))}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className={styles.quickSendCard}>
            <div className={styles.quickSendHeader}>
              <span>Quick Send</span>
              <Link href="/beneficiaries" style={{ color: "var(--accent-blue)", fontSize: "12px" }}>
                Manage Payees
              </Link>
            </div>
            {loading ? (
              <Skeleton width="100%" height="34px" />
            ) : beneficiaries.length === 0 ? (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
                <span style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
                  Save frequent payees for 1-click transfers.
                </span>
                <Link href="/beneficiaries" className="btn btn-secondary" style={{ padding: "6px 12px", fontSize: "12px" }}>
                  Add Payee
                </Link>
              </div>
            ) : (
              <div className={styles.quickSendRow}>
                {beneficiaries.slice(0, 4).map((b) => (
                  <Link
                    key={b._id}
                    href={`/transfer?toAccountId=${b.accountId?._id || ""}`}
                    className={styles.recipientPill}
                    title={`Send to ${b.name}`}
                  >
                    <span className={styles.recipientAvatar}>
                      {b.name.slice(0, 2).toUpperCase()}
                    </span>
                    <span>{b.name}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className={styles.quickActions}>
        <Link href="/transfer" className="btn btn-primary" style={{ flex: 1, minWidth: "150px" }}>
          <Send size={18} />
          <span>Transfer Money</span>
        </Link>
        <Link href="/accounts" className="btn btn-secondary" style={{ flex: 1, minWidth: "150px" }}>
          <PlusCircle size={18} />
          <span>Accounts Control</span>
        </Link>
        <Link href="/beneficiaries" className="btn btn-secondary" style={{ flex: 1, minWidth: "150px" }}>
          <Users size={18} />
          <span>Beneficiaries</span>
        </Link>
        <Link href="/analytics" className="btn btn-secondary" style={{ flex: 1, minWidth: "150px" }}>
          <BarChart3 size={18} />
          <span>Insights</span>
        </Link>
      </div>

      {/* Main Grid: Accounts & Right Panel */}
      <div className={styles.mainGrid}>
        {/* Left Side: Accounts & Graph */}
        <div style={{ display: "flex", flexDirection: "column", gap: "32px" }}>
          <div>
            <h2 className={styles.sectionTitle}>Your Active Ledgers</h2>
            {loading ? (
              <div className={styles.accountsGrid}>
                <Skeleton height="150px" />
                <Skeleton height="150px" />
              </div>
            ) : accounts.length === 0 ? (
              <div className="glass-card" style={{ padding: "40px", textAlign: "center" }}>
                <p style={{ color: "var(--text-secondary)", marginBottom: "20px" }}>
                  You don&apos;t have any active account ledgers yet.
                </p>
                <Link href="/accounts" className="btn btn-primary">
                  Create Ledger Account
                </Link>
              </div>
            ) : (
              <div className={styles.accountsGrid}>
                {accounts.map((acc) => (
                  <AccountCard key={acc._id} account={acc} />
                ))}
              </div>
            )}
          </div>

          <div className="glass-card">
            <h2 className={styles.sectionTitle}>Inflow vs Outflow</h2>
            <div className={styles.chartContainer}>
              {loading ? (
                <Skeleton width="100%" height="240px" />
              ) : (
                <MonthlyChart 
                  chartData={{
                    labels: analytics?.weeklyBreakdown?.length
                      ? analytics.weeklyBreakdown.map((w) => w.week)
                      : ["Monthly Flow"],
                    credits: analytics?.weeklyBreakdown?.length
                      ? analytics.weeklyBreakdown.map((w) => w.credit)
                      : [analytics?.totalCredit || 0],
                    debits: analytics?.weeklyBreakdown?.length
                      ? analytics.weeklyBreakdown.map((w) => w.debit)
                      : [analytics?.totalDebit || 0]
                  }}
                />
              )}
            </div>
          </div>
        </div>

        {/* Right Side: Recent Transactions */}
        <div className={styles.recentSection}>
          <div className={styles.transactionsCard}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
              <h2 className={styles.sectionTitle} style={{ margin: 0 }}>Recent Activity</h2>
              <Link href="/transactions" style={{ fontSize: "14px", color: "var(--accent-blue)", fontWeight: 500 }}>
                View All
              </Link>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              {loading ? (
                <>
                  <div style={{ marginBottom: "8px" }}><Skeleton height="60px" /></div>
                  <div style={{ marginBottom: "8px" }}><Skeleton height="60px" /></div>
                  <Skeleton height="60px" />
                </>
              ) : transactions.length === 0 ? (
                <p className={styles.noDataText}>No recent transactions found.</p>
              ) : (
                transactions.map((tx) => (
                  <TransactionRow key={tx._id} transaction={tx} />
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
