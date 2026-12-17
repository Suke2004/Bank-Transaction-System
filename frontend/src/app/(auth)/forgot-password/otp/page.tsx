"use client";

import React, { useEffect, Suspense } from "react";
import { useRouter } from "next/navigation";
import styles from "@/components/layout/AuthLayout.module.css";
import { Wallet } from "lucide-react";
import { OtpInput } from "@/components/ui/OtpInput";
import { resendOtp } from "@/lib/api/auth";
import { getErrorMessage } from "@/lib/api/client";
import { showToast } from "@/lib/utils/toast";

function ForgotPasswordOtpContent() {
  const router = useRouter();
  const email = typeof window !== "undefined" ? sessionStorage.getItem("reset_email") : null;

  useEffect(() => {
    if (!email) {
      showToast("Recovery context missing. Please start over.", "error");
      router.push("/forgot-password");
    }
  }, [email, router]);

  const handleOtpComplete = (otp: string) => {
    if (!email) return;
    sessionStorage.setItem("reset_otp", otp);
    showToast("OTP code entered. Please set your new password.", "success");
    router.push("/forgot-password/reset");
  };

  const handleResendOtp = async () => {
    if (!email) return;
    try {
      await resendOtp({ email, purpose: "FORGOT_PASSWORD" });
      showToast("Recovery code resent to email", "success");
    } catch (err: unknown) {
      showToast(getErrorMessage(err, "Failed to resend code"), "error");
    }
  };

  return (
    <div className={styles.authContainer}>
      <div className={styles.brandSection}>
        <div className={styles.brandAccent} />
        <div className={styles.brandLogo}>
          <Wallet className={styles.brandLogoIcon} size={28} />
          <span>BANK LEDGER</span>
        </div>
        <div className={styles.brandContent}>
          <h1 className={styles.tagline}>
            Clearance<br />
            <span className={styles.taglineHighlight}>Verification</span>
          </h1>
          <p className={styles.description}>
            Enter the 6-digit recovery OTP code sent to your email to verify ownership. Once cleared, you will be permitted to set a new security credential.
          </p>
        </div>
        <div className={styles.brandFooter}>
          © 2026 Bank Ledger Inc. All rights reserved. Secure connection guaranteed.
        </div>
      </div>

      <div className={styles.formSection}>
        <div className="glass-card" style={{ width: "100%", maxWidth: "420px", padding: "40px", display: "flex", flexDirection: "column", gap: "28px", alignItems: "center" }}>
          <div className={styles.formHeader} style={{ alignItems: "center", textAlign: "center" }}>
            <h2 className={styles.formTitle}>Verification</h2>
            <p className={styles.formSubtitle}>
              Please enter the 6-digit recovery code.
            </p>
          </div>

          <OtpInput
            onComplete={handleOtpComplete}
            onResend={handleResendOtp}
          />

          <button
            onClick={() => router.push("/forgot-password")}
            className={styles.linkText}
            style={{ marginTop: "20px", fontSize: "14px", background: "none", border: "none" }}
          >
            Back
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ForgotPasswordOtpPage() {
  return (
    <Suspense fallback={<div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh", backgroundColor: "var(--bg-deep)", color: "var(--text-primary)" }}>Loading verification...</div>}>
      <ForgotPasswordOtpContent />
    </Suspense>
  );
}
