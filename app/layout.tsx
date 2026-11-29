import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { getPublicAppUrl } from "@/lib/http/app-url";

// Unset: Next.js falls back to the Vercel production/preview URL (or localhost in dev).
const appUrl = getPublicAppUrl();

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#09060C",
  colorScheme: "dark",
};

export const metadata: Metadata = {
  metadataBase: appUrl ? new URL(appUrl) : undefined,
  title: {
    default: "GRAFT AI — Autonomous Codebase Modernization & AST Resurrection Engine",
    template: "%s | GRAFT AI",
  },
  description:
    "Autonomous codebase modernization and security resurrection engine. Combines compiler-grade AST deprecation detection, 3D architecture topology maps, Agent Studio multi-agent workflows, verified E2B cloud sandbox compiler repairs, and automated pull request synthesis.",
  applicationName: "GRAFT AI",
  keywords: [
    "codebase modernization",
    "AST codemods",
    "Next.js 16 migration",
    "React 19 upgrades",
    "agent studio",
    "3D codebase map",
    "vulnerability remediation",
    "E2B sandbox repair",
    "autonomous PR synthesis",
  ],
  authors: [{ name: "GRAFT AI Team" }],
  creator: "GRAFT AI",
  publisher: "GRAFT AI",
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/icon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
  },
  openGraph: {
    title: "GRAFT AI — Autonomous Codebase Modernization & AST Resurrection Engine",
    description:
      "Autonomous codebase modernization and security resurrection engine. Combines compiler-grade AST deprecation detection, 3D architecture topology maps, Agent Studio multi-agent workflows, verified E2B cloud sandbox compiler repairs, and automated pull request synthesis.",
    siteName: "GRAFT AI",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "GRAFT AI — Autonomous Modernization & AST Resurrection Engine",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "GRAFT AI — Autonomous Codebase Modernization & AST Resurrection Engine",
    description:
      "Autonomous codebase modernization and security resurrection engine. Combines compiler-grade AST deprecation detection, 3D architecture topology maps, Agent Studio multi-agent workflows, verified E2B cloud sandbox compiler repairs, and automated pull request synthesis.",
    images: ["/og-image.png"],
    creator: "@graft_ai",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#09060C] text-[#F8FAFC] font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
