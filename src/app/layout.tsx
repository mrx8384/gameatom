import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Self-hosted, same font file as the main site (no external CDN).
const vazirmatn = localFont({
  src: "./fonts/Vazirmatn-Variable.woff2",
  variable: "--font-vazirmatn",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "ATOM GAME CLUB", template: "%s | ATOM GAME CLUB" },
  description: "باشگاه گیمینگ آتم",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#FAF9F3" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className={vazirmatn.variable}>
      <body>{children}</body>
    </html>
  );
}
