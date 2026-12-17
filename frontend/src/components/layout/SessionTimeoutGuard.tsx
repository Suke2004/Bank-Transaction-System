"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { useAuth } from "@/lib/context/AuthContext";
import { Modal } from "@/components/ui/Modal";
import { Clock, LogOut } from "lucide-react";

const IDLE_WARN_MS = 14 * 60 * 1000; // 14 minutes
const IDLE_LOGOUT_MS = 15 * 60 * 1000; // 15 minutes

export const SessionTimeoutGuard: React.FC = () => {
  const { user, logout } = useAuth();
  const [warnOpen, setWarnOpen] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(60);

  const warnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const logoutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearAllTimers = useCallback(() => {
    if (warnTimerRef.current) clearTimeout(warnTimerRef.current);
    if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current);
    if (countdownRef.current) clearInterval(countdownRef.current);
  }, []);

  const scheduleTimers = useCallback(() => {
    if (!user) return;
    clearAllTimers();

    warnTimerRef.current = setTimeout(() => {
      setWarnOpen(true);
      setSecondsLeft(60);
      countdownRef.current = setInterval(() => {
        setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }, IDLE_WARN_MS);

    logoutTimerRef.current = setTimeout(() => {
      clearAllTimers();
      setWarnOpen(false);
      void logout();
    }, IDLE_LOGOUT_MS);
  }, [user, clearAllTimers, logout]);

  const handleStaySignedIn = useCallback(() => {
    setWarnOpen(false);
    setSecondsLeft(60);
    scheduleTimers();
  }, [scheduleTimers]);

  useEffect(() => {
    if (!user) {
      clearAllTimers();
      return;
    }

    scheduleTimers();
    const events: Array<keyof WindowEventMap> = ["mousemove", "keydown", "click", "scroll"];
    const onActivity = () => {
      if (!warnOpen) {
        scheduleTimers();
      }
    };

    events.forEach((ev) => window.addEventListener(ev, onActivity, { passive: true }));
    return () => {
      clearAllTimers();
      events.forEach((ev) => window.removeEventListener(ev, onActivity));
    };
  }, [user, warnOpen, scheduleTimers, clearAllTimers]);

  if (!user) return null;

  return (
    <Modal isOpen={warnOpen} onClose={handleStaySignedIn} title="Session Timeout Warning">
      <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px 14px", borderRadius: "10px", background: "rgba(180, 83, 9, 0.08)", border: "1px solid rgba(180, 83, 9, 0.25)", color: "var(--gold)" }}>
          <Clock size={20} />
          <span style={{ fontSize: "14px", fontWeight: 600 }}>
            For your security, your banking session will expire in {secondsLeft}s due to inactivity.
          </span>
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
          <button type="button" className="btn btn-secondary" onClick={() => void logout()}>
            <LogOut size={15} />
            Sign Out Now
          </button>
          <button type="button" className="btn btn-primary" onClick={handleStaySignedIn}>
            Stay Signed In
          </button>
        </div>
      </div>
    </Modal>
  );
};
