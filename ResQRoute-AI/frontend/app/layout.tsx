import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ResQRoute AI | Emergency Coordination",
  description: "A prototype for smart ambulance coordination in Pune.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
