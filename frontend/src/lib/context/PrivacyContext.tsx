"use client";

import React, { createContext, useContext, useState, useCallback } from "react";

interface PrivacyContextType {
  hideBalances: boolean;
  toggleHideBalances: () => void;
  maskValue: (formatted: string) => string;
}

const PrivacyContext = createContext<PrivacyContextType | undefined>(undefined);

export const PrivacyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hideBalances, setHideBalances] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem("bank_ledger_hide_balances") === "true";
  });

  const toggleHideBalances = useCallback(() => {
    setHideBalances((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        localStorage.setItem("bank_ledger_hide_balances", String(next));
      }
      return next;
    });
  }, []);

  const maskValue = useCallback(
    (formatted: string) => {
      return hideBalances ? "₹ ••••••" : formatted;
    },
    [hideBalances]
  );

  return (
    <PrivacyContext.Provider value={{ hideBalances, toggleHideBalances, maskValue }}>
      {children}
    </PrivacyContext.Provider>
  );
};

export const usePrivacy = () => {
  const ctx = useContext(PrivacyContext);
  if (!ctx) {
    throw new Error("usePrivacy must be used within a PrivacyProvider");
  }
  return ctx;
};
