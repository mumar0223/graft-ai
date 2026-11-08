import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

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

export const metadata: Metadata = {
  title: "GRAFT // Revive — Autonomous Nightly Codebase Resurrection",
  description:
    "AST deprecation detection, deterministic codemods, and nightly Inngest cron fan-outs—bringing dead tech back to life without regressions.",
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
