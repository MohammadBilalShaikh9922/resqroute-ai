
"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

type CapacitorBridge = {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  platform?: string;
};

declare global {
  interface Window {
    Capacitor?: CapacitorBridge;
  }
}

function isNativeCapacitorApp(): boolean {
  if (typeof window === "undefined") return false;

  const capacitor = window.Capacitor;

  if (!capacitor) return false;

  const platform =
    capacitor.getPlatform?.() || capacitor.platform || "";

  return (
    capacitor.isNativePlatform?.() === true ||
    platform === "android" ||
    platform === "ios"
  );
}

export default function LaunchSplash() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Show the splash only inside the native Capacitor app.
    if (!isNativeCapacitorApp()) {
      setVisible(false);
      return;
    }

    setVisible(true);

    const timeout = window.setTimeout(() => {
      setVisible(false);
    }, 2500);

    return () => window.clearTimeout(timeout);
  }, []);

  if (!visible) return null;

  return (
    <div className="launch-splash">
      <div className="launch-splash-content">
        <Image
          src="/icon-512.png"
          alt="ResQRoute AI"
          width={192}
          height={192}
          priority
          className="launch-splash-logo"
        />

        <p className="launch-splash-tagline">
          EVERY SECOND MATTERS
        </p>
      </div>
    </div>
  );
}
