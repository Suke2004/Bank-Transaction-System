"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "../../lib/context/AuthContext";
import { useNotifications } from "../../lib/context/NotificationContext";
import { usePrivacy } from "../../lib/context/PrivacyContext";
import { NotificationMetadata } from "../../lib/api/notifications";
import { CommandPalette } from "./CommandPalette";
import styles from "./Navbar.module.css";
import {
  Bell,
  ChevronDown,
  LogOut,
  User,
  Wallet,
  Send,
  Users,
  BarChart3,
  Shield,
  LayoutDashboard,
  Menu,
  X,
  Search,
  Eye,
  EyeOff,
} from "lucide-react";
import { relativeTime } from "../../lib/utils/date";
import { markAllNotificationsRead } from "../../lib/api/notifications";

export const Navbar: React.FC = () => {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { notifications, unreadCount, refreshNotifications, readNotification } = useNotifications();
  const { hideBalances, toggleHideBalances } = usePrivacy();

  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  // Ctrl+K / Cmd+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (notifOpen && notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileOpen && profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [notifOpen, profileOpen]);

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      void refreshNotifications();
    } catch (err) {
      console.error("Failed to mark all as read", err);
    }
  };

  const handleNotifClick = async (id: string, metadata?: NotificationMetadata) => {
    await readNotification(id);
    setNotifOpen(false);

    if (metadata?.txId) {
      router.push(`/transactions/${metadata.txId}`);
    } else if (metadata?.accountId) {
      router.push(`/accounts/${metadata.accountId}`);
    } else {
      router.push("/notifications");
    }
  };

  const menuItems = [
    { label: "Dashboard", href: "/dashboard", icon: <LayoutDashboard size={16} /> },
    { label: "Accounts", href: "/accounts", icon: <Wallet size={16} /> },
    { label: "Transfers", href: "/transfer", icon: <Send size={16} /> },
    { label: "Beneficiaries", href: "/beneficiaries", icon: <Users size={16} /> },
    { label: "Analytics", href: "/analytics", icon: <BarChart3 size={16} /> },
  ];

  const isAdmin = user && ["teller", "manager", "admin", "superAdmin"].includes(user.role);

  return (
    <>
      <nav className={styles.navbar}>
        <div className={`${styles.navContainer} container`}>
          <div className={styles.brandGroup}>
            <button
              type="button"
              className={styles.mobileToggle}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>

            <Link href="/dashboard" className={styles.logo}>
              <Wallet className={styles.logoIcon} size={24} />
              <span>BANK LEDGER</span>
            </Link>
          </div>

          <ul className={styles.menuList}>
            {menuItems.map((item) => {
              const isActive = pathname.startsWith(item.href);
              return (
                <li
                  key={item.href}
                  className={`${styles.menuItem} ${isActive ? styles.activeMenu : ""}`}
                >
                  <Link href={item.href}>{item.label}</Link>
                </li>
              );
            })}
          </ul>

          <div className={styles.actionsSection}>
            {/* Quick Command Button */}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className={styles.cmdButton}
              title="Quick Command (Ctrl+K)"
            >
              <Search size={14} />
              <span className={styles.cmdLabel}>Quick Search</span>
              <kbd className={styles.cmdKbd}>⌘K</kbd>
            </button>

            {/* Balance Privacy Toggle */}
            <button
              type="button"
              onClick={toggleHideBalances}
              className={styles.bellButton}
              title={hideBalances ? "Show balances" : "Hide balances"}
              aria-label={hideBalances ? "Show balances" : "Hide balances"}
            >
              {hideBalances ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>

            {isAdmin && (
              <Link href="/admin" className={styles.adminBadge}>
                Admin
              </Link>
            )}

            {/* Notifications bell */}
            <div ref={notifRef} className={styles.dropdownWrapper}>
              <button
                onClick={() => {
                  setNotifOpen(!notifOpen);
                  setProfileOpen(false);
                }}
                className={styles.bellButton}
                aria-label="Notifications"
              >
                <Bell size={20} />
                {unreadCount > 0 && <span className={styles.unreadBadge}>{unreadCount}</span>}
              </button>

              {notifOpen && (
                <div className={styles.dropdownMenu}>
                  <div className={styles.dropdownHeader}>
                    <span>Notifications</span>
                    {unreadCount > 0 && (
                      <button onClick={handleMarkAllRead} className={styles.clearAllBtn}>
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className={styles.notificationList}>
                    {notifications.length === 0 ? (
                      <div className={styles.emptyNotif}>No new notifications</div>
                    ) : (
                      notifications.map((item) => (
                        <div
                          key={item._id}
                          onClick={() => void handleNotifClick(item._id, item.metadata)}
                          className={styles.notificationItem}
                        >
                          {!item.read && <div className={styles.unreadDot} />}
                          <div className={styles.notifTitle}>{item.title}</div>
                          <div className={styles.notifBody}>{item.body}</div>
                          <div className={styles.notifTime}>{relativeTime(item.createdAt)}</div>
                        </div>
                      ))
                    )}
                  </div>

                  <Link
                    href="/notifications"
                    onClick={() => setNotifOpen(false)}
                    className={styles.viewAllBtn}
                  >
                    View All Notifications
                  </Link>
                </div>
              )}
            </div>

            {/* User profile avatar dropdown */}
            {user && (
              <div ref={profileRef} className={styles.dropdownWrapper}>
                <div
                  onClick={() => {
                    setProfileOpen(!profileOpen);
                    setNotifOpen(false);
                  }}
                  className={styles.profileTrigger}
                >
                  <div className={styles.avatar}>
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <span className={styles.username}>
                    {user.name.split(" ")[0]}
                  </span>
                  <ChevronDown size={14} className={styles.chevron} />
                </div>

                {profileOpen && (
                  <div className={`${styles.dropdownMenu} ${styles.profileDropdown}`}>
                    <div className={styles.profileInfo}>
                      <div className={styles.profileName}>{user.name}</div>
                      <div className={styles.profileEmail}>{user.email}</div>
                    </div>

                    <Link
                      href="/profile"
                      onClick={() => setProfileOpen(false)}
                      className={styles.profileLink}
                    >
                      <User size={16} />
                      My Profile
                    </Link>

                    <Link
                      href="/security"
                      onClick={() => setProfileOpen(false)}
                      className={styles.profileLink}
                    >
                      <Shield size={16} />
                      Security Settings
                    </Link>

                    <button
                      onClick={async () => {
                        setProfileOpen(false);
                        await logout();
                      }}
                      className={`${styles.profileLink} ${styles.logoutBtn}`}
                    >
                      <LogOut size={16} />
                      Logout
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {mobileMenuOpen && (
          <div className={styles.mobileDrawer}>
            {menuItems.map((item) => {
              const isActive = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`${styles.mobileLink} ${isActive ? styles.activeMobileLink : ""}`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              );
            })}
            {isAdmin && (
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className={styles.mobileLink}
              >
                <Shield size={16} />
                <span>Admin Panel</span>
              </Link>
            )}
          </div>
        )}
      </nav>

      <CommandPalette isOpen={cmdOpen} onClose={() => setCmdOpen(false)} />
    </>
  );
};
