import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Sora } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
});

const sora = Sora({
  subsets: ["latin"],
  variable: "--font-sora",
});

export const metadata: Metadata = {
  title: "TDA Meeting Center",
  description: "Smart Zoom Scheduling & Meeting Management — Tangan Di Atas 9.0",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "TDA Meeting",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#1a5c4a",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body className={`${plusJakarta.variable} ${sora.variable} antialiased`}>{children}</body>
    </html>
  );
}
