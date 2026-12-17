import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Instrument_Serif, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

import { AuthProvider } from "@/lib/context/AuthContext";
import { NotificationProvider } from "@/lib/context/NotificationContext";
import { PrivacyProvider } from "@/lib/context/PrivacyContext";
import { Toast } from "@/components/ui/Toast";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3001/v2";

export const viewport: Viewport = {
  themeColor: "#0B4F3A",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Bank Ledger — Institutional Double-Entry Banking & Treasury",
    template: "%s | Bank Ledger",
  },
  description:
    "Precision double-entry banking platform with real-time settlement, multi-factor OTP and PIN verification, CSV audit statements, and institutional treasury controls.",
  applicationName: "Bank Ledger",
  category: "finance",
  keywords: [
    "double-entry banking",
    "corporate treasury",
    "digital ledger",
    "real-time settlement",
    "financial audit trail",
    "commercial banking platform",
    "account statements",
  ],
  authors: [{ name: "Bank Ledger Financial Systems" }],
  creator: "Bank Ledger",
  publisher: "Bank Ledger",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: "/",
    siteName: "Bank Ledger",
    title: "Bank Ledger — Institutional Double-Entry Banking & Treasury",
    description:
      "Precision double-entry bookkeeping, instant verified transfers, and full auditability built for modern banking.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Bank Ledger — Institutional Double-Entry Banking & Treasury",
    description:
      "Precision double-entry bookkeeping, instant verified transfers, and full auditability built for modern banking.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${instrumentSerif.variable} ${ibmPlexMono.variable}`}
    >
      <body className="antialiased">
        <AuthProvider>
          <PrivacyProvider>
            <NotificationProvider>
              {children}
              <Toast />
            </NotificationProvider>
          </PrivacyProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
