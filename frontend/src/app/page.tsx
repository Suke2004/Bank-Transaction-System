import type { Metadata } from "next";
import Link from "next/link";
import styles from "./page.module.css";
import {
  Landmark,
  ShieldCheck,
  ArrowRight,
  Lock,
  FileSpreadsheet,
  BookOpenCheck,
  Activity,
  Users,
  CheckCircle2,
  KeyRound,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Bank Ledger — Institutional Double-Entry Banking & Treasury",
  description:
    "Open and manage verified bank accounts on an immutable double-entry ledger. Protected by Argon2id, OTP verification, 6-digit transaction PINs, and real-time audit logs.",
  alternates: {
    canonical: "/",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "FinancialService",
  name: "Bank Ledger",
  description:
    "Institutional double-entry digital banking platform with real-time settlement, multi-factor OTP and PIN verification, and verifiable audit trails.",
  serviceType: "Digital Banking & Treasury Ledger",
  areaServed: "IN",
  currenciesAccepted: "INR",
  hasOfferCatalog: {
    "@type": "OfferCatalog",
    name: "Banking Services",
    itemListElement: [
      {
        "@type": "Offer",
        itemOffered: {
          "@type": "Service",
          name: "Savings & Current Accounts",
          description: "Real-time INR accounts backed by ACID double-entry bookkeeping.",
        },
      },
      {
        "@type": "Offer",
        itemOffered: {
          "@type": "Service",
          name: "PIN-Verified Instant Transfers",
          description: "Idempotent peer-to-peer and beneficiary transfers with email OTP and PIN security.",
        },
      },
      {
        "@type": "Offer",
        itemOffered: {
          "@type": "Service",
          name: "Audit-Ready CSV Statements",
          description: "Downloadable itemized account statements and monthly cash-flow analytics.",
        },
      },
    ],
  },
};

export default function HomePage() {
  return (
    <div className={styles.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Top Navigation */}
      <header className={styles.header}>
        <div className={`${styles.headerInner} container`}>
          <Link href="/" className={styles.brand}>
            <span className={styles.brandMark}>
              <Landmark size={20} strokeWidth={2} />
            </span>
            <span className={styles.brandText}>Bank Ledger</span>
          </Link>

          <nav aria-label="Primary navigation" className={styles.navLinks}>
            <a href="#capabilities">Capabilities</a>
            <a href="#architecture">Ledger Architecture</a>
            <a href="#security">Security</a>
          </nav>

          <div className={styles.navActions}>
            <Link href="/login" className={styles.signInLink}>
              Sign In
            </Link>
            <Link href="/register" className={styles.openAccountBtn}>
              Open Account
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className={styles.hero}>
          <div className={`${styles.heroInner} container`}>
            <div className={styles.heroCopy}>
              <div className={styles.eyebrow}>
                <ShieldCheck size={14} />
                <span>Double-Entry Core • Real-Time Settlement</span>
              </div>

              <h1 className={styles.heroTitle}>
                Private-grade banking built on{" "}
                <em className={styles.heroTitleSerif}>verifiable</em>{" "}
                double-entry ledgers.
              </h1>

              <p className={styles.heroSubtitle}>
                Every rupee is accounted for with balanced debit and credit
                entries, idempotent transfer keys, hardware-grade Argon2id
                hashing, and instant CSV statements. Designed for clarity,
                control, and audit readiness.
              </p>

              <div className={styles.heroCtas}>
                <Link href="/register" className={styles.primaryCta}>
                  Open an Account
                  <ArrowRight size={16} />
                </Link>
                <Link href="/login" className={styles.secondaryCta}>
                  Access Client Portal
                </Link>
              </div>

              <dl className={styles.trustBar}>
                <div className={styles.trustItem}>
                  <dt>Ledger Model</dt>
                  <dd>ACID Double-Entry</dd>
                </div>
                <div className={styles.trustItem}>
                  <dt>Authentication</dt>
                  <dd>Password + OTP + PIN</dd>
                </div>
                <div className={styles.trustItem}>
                  <dt>Precision</dt>
                  <dd>Paise-Exact Integers</dd>
                </div>
              </dl>
            </div>

            {/* Institutional Ledger Preview Card */}
            <aside
              className={styles.ledgerPreview}
              aria-label="Sample double-entry ledger statement"
            >
              <div className={styles.previewHeader}>
                <div>
                  <span className={styles.previewLabel}>TREASURY ACCOUNT</span>
                  <div className={styles.previewAccountNo}>
                    AC-4920 •••• 8814
                  </div>
                </div>
                <span className={styles.verifiedPill}>
                  <CheckCircle2 size={13} />
                  Balanced
                </span>
              </div>

              <div className={styles.previewBalanceBlock}>
                <span className={styles.previewBalanceLabel}>
                  Available Ledger Balance
                </span>
                <div className={`${styles.previewBalance} mono-amount`}>
                  ₹14,82,450.00
                </div>
              </div>

              <div className={styles.journalTable}>
                <div className={styles.journalHeader}>
                  <span>Journal Entry</span>
                  <span>Debit</span>
                  <span>Credit</span>
                </div>
                <div className={styles.journalRow}>
                  <div>
                    <strong>RTGS Settlement #9042</strong>
                    <small>Idempotency key verified</small>
                  </div>
                  <span className="mono-amount">—</span>
                  <span className={`${styles.creditText} mono-amount`}>
                    +₹2,50,000.00
                  </span>
                </div>
                <div className={styles.journalRow}>
                  <div>
                    <strong>Vendor Payroll Disbursement</strong>
                    <small>6-digit PIN authorized</small>
                  </div>
                  <span className={`${styles.debitText} mono-amount`}>
                    -₹84,200.00
                  </span>
                  <span className="mono-amount">—</span>
                </div>
                <div className={styles.journalRow}>
                  <div>
                    <strong>Treasury Yield Credit</strong>
                    <small>System reserve posting</small>
                  </div>
                  <span className="mono-amount">—</span>
                  <span className={`${styles.creditText} mono-amount`}>
                    +₹12,650.00
                  </span>
                </div>
              </div>

              <div className={styles.previewFooter}>
                <span>Audit Hash: 0x9f4a…c812</span>
                <span>Zero Discrepancy</span>
              </div>
            </aside>
          </div>
        </section>

        {/* Capabilities Section */}
        <section id="capabilities" className={styles.section}>
          <div className="container">
            <div className={styles.sectionHeader}>
              <span className={styles.sectionKicker}>CORE CAPABILITIES</span>
              <h2 className={styles.sectionTitle}>
                Everything required for disciplined money movement.
              </h2>
              <p className={styles.sectionDesc}>
                Built from the ground up without bloat—focused on accurate
                balances, transparent cash flow, and rapid reconciliation.
              </p>
            </div>

            <div className={styles.featureGrid}>
              <article className={styles.featureCard}>
                <div className={styles.featureIcon}>
                  <BookOpenCheck size={20} />
                </div>
                <h3>Double-Entry Bookkeeping</h3>
                <p>
                  Balances are never mutated blindly. Every transfer writes
                  paired debit and credit ledger entries inside atomic database
                  transactions.
                </p>
              </article>

              <article className={styles.featureCard}>
                <div className={styles.featureIcon}>
                  <KeyRound size={20} />
                </div>
                <h3>Multi-Layer Authorization</h3>
                <p>
                  Sign-ins require email OTP verification, and every outbound
                  transfer is guarded by a dedicated 6-digit transaction PIN.
                </p>
              </article>

              <article className={styles.featureCard}>
                <div className={styles.featureIcon}>
                  <FileSpreadsheet size={20} />
                </div>
                <h3>Instant CSV Statements</h3>
                <p>
                  Filter transaction history by date, status, or counterparty
                  and export audit-ready CSV statements in a single click.
                </p>
              </article>

              <article className={styles.featureCard}>
                <div className={styles.featureIcon}>
                  <Users size={20} />
                </div>
                <h3>Saved Beneficiaries</h3>
                <p>
                  Maintain a verified recipient directory with custom labels and
                  one-click transfer pre-fill to eliminate manual entry errors.
                </p>
              </article>

              <article className={styles.featureCard}>
                <div className={styles.featureIcon}>
                  <Activity size={20} />
                </div>
                <h3>Cash-Flow Analytics</h3>
                <p>
                  Monitor monthly inflows, outflows, net liquidity deltas, and
                  multi-month trends with clear, tabular financial reporting.
                </p>
              </article>

              <article className={styles.featureCard}>
                <div className={styles.featureIcon}>
                  <Lock size={20} />
                </div>
                <h3>RBAC Governance</h3>
                <p>
                  Role-based administration for tellers, managers, and
                  super-admins with immutable audit logs and account freeze
                  controls.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Architecture & Security Band */}
        <section id="architecture" className={styles.darkBand}>
          <div className={`${styles.bandInner} container`}>
            <div className={styles.bandCopy}>
              <span className={styles.bandKicker}>INSTITUTIONAL ARCHITECTURE</span>
              <h2 className={styles.bandTitle}>
                Zero floating-point drift. Full idempotency.
              </h2>
              <p className={styles.bandDesc}>
                Financial systems fail when rounding errors or duplicate
                requests slip through. Bank Ledger stores every monetary value
                in integer paise and enforces unique idempotency keys on every
                transfer.
              </p>
            </div>

            <div id="security" className={styles.checklist}>
              <div className={styles.checkItem}>
                <CheckCircle2 size={18} />
                <div>
                  <strong>Argon2id Credential &amp; PIN Hashing</strong>
                  <span>Memory-hard password and PIN protection at rest.</span>
                </div>
              </div>
              <div className={styles.checkItem}>
                <CheckCircle2 size={18} />
                <div>
                  <strong>HTTP-Only Rotating Refresh Tokens</strong>
                  <span>Short-lived access tokens with automatic rotation.</span>
                </div>
              </div>
              <div className={styles.checkItem}>
                <CheckCircle2 size={18} />
                <div>
                  <strong>Automated Fraud Flagging &amp; Reversals</strong>
                  <span>Role-gated reversals with complete audit history.</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className={styles.footer}>
        <div className={`${styles.footerInner} container`}>
          <div className={styles.footerBrand}>
            <Landmark size={18} />
            <span>Bank Ledger</span>
            <span className={styles.footerDivider}>•</span>
            <span className={styles.footerNote}>
              Double-Entry Banking Platform
            </span>
          </div>
          <div className={styles.footerLinks}>
            <Link href="/login">Client Sign In</Link>
            <Link href="/register">Open Account</Link>
            <Link href="/forgot-password">Recover Access</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
