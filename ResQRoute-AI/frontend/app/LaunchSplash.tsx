
"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

export default function LaunchSplash() {
  // Render immediately so an installed PWA can show the splash
  // on its first paint. CSS hides it in normal browsers.
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const isInstalledPWA =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean })
        .standalone === true;

    if (!isInstalledPWA) {
      setVisible(false);
      return;
    }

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
