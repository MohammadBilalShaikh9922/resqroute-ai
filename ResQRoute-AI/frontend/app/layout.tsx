
import type { Metadata, Viewport } from "next";
import { DM_Sans, Manrope } from "next/font/google";

import "leaflet/dist/leaflet.css";
import "./globals.css";
import "./map.css";
import "./mobile.css";

import PWARegister from "./PWARegister";

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ResQRoute AI | Emergency Coordination",
  description:
    "A prototype for smart ambulance coordination in Pune.",
  applicationName: "ResQRoute AI",
  manifest: "/manifest.webmanifest",

  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
  },

  appleWebApp: {
    capable: true,
    title: "ResQRoute AI",
    statusBarStyle: "default",
  },

  other: {
    "mobile-web-app-capable": "yes",
  },

  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#07130e",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${dmSans.variable} ${manrope.variable}`}>
        <PWARegister />
        {children}
      </body>
    </html>
  );
}
