import type { Metadata, Viewport } from "next";

import "leaflet/dist/leaflet.css";
import "./globals.css";
import "./map.css";
import "./mobile.css";
import "./mobile-desktop.css";

import PWARegister from "./PWARegister";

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
      <body
        style={{
          "--font-dm-sans": "Arial, Helvetica, sans-serif",
          "--font-manrope": "Arial, Helvetica, sans-serif",
        } as React.CSSProperties}
      >
        <PWARegister />
        {children}
      </body>
    </html>
  );
}
