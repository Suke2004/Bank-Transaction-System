"use client";

import React, { useState, useEffect, useRef } from "react";
import styles from "./PinInput.module.css";

interface PinInputProps {
  onComplete: (pin: string) => void;
  isError?: boolean;
  lockedUntil?: string | null;
}

export const PinInput: React.FC<PinInputProps> = ({ onComplete, isError = false, lockedUntil = null }) => {
  const [pinValue, setPinValue] = useState<string>("");
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const inputRef = useRef<HTMLInputElement>(null);

  const lockDiff = lockedUntil ? new Date(lockedUntil).getTime() - nowMs : 0;
  const lockRemaining =
    lockDiff > 0
      ? `${Math.floor(lockDiff / 60000)
          .toString()
          .padStart(2, "0")}:${Math.floor((lockDiff % 60000) / 1000)
          .toString()
          .padStart(2, "0")}`
      : null;

  // Tick timer only while locked out
  useEffect(() => {
    if (!lockedUntil) return;
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [lockedUntil]);

  // Clear PIN value cleanly via microtask when an error occurs
  useEffect(() => {
    if (!isError) return;
    const timer = setTimeout(() => {
      setPinValue("");
    }, 300);
    return () => clearTimeout(timer);
  }, [isError]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (lockRemaining) return;
    const value = e.target.value;
    if (isNaN(Number(value))) return;

    setPinValue(value);
    if (value.length === 6) {
      onComplete(value);
    }
  };

  const handleDotsRowClick = () => {
    if (lockRemaining) return;
    inputRef.current?.focus();
  };

  useEffect(() => {
    if (!lockRemaining) {
      inputRef.current?.focus();
    }
  }, [lockRemaining]);

  return (
    <div className={styles.pinWrapper}>
      {lockRemaining ? (
        <div className={styles.lockoutText}>
          PIN is locked. Try again in {lockRemaining}
        </div>
      ) : (
        <>
          <input
            ref={inputRef}
            type="password"
            maxLength={6}
            value={pinValue}
            onChange={handleInputChange}
            className={styles.hiddenInput}
            pattern="\d*"
            inputMode="numeric"
            autoFocus
          />

          <div
            onClick={handleDotsRowClick}
            className={`${styles.dotsRow} ${isError ? styles.shake : ""}`}
          >
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className={`${styles.dot} ${
                  index < pinValue.length ? styles.dotActive : ""
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};
