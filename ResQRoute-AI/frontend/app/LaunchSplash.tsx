"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

export default function LaunchSplash() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (process.env.NEXT_PUBLIC_APP_MODE !== "mobile") return;

    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;

    if (!isStandalone) return;

    setVisible(true);

    const timeout = window.setTimeout(() => {
      setVisible(false);
    }, 1800);

    return () => window.clearTimeout(timeout);
  }, []);

  if (!visible) return null;

  return (
    <div className="launch-splash">
      <div className="launch-splash-content">
        <Image
          src="/icon-512.png"
          alt="ResQRoute AI logo"
          width={112}
          height={112}
          priority
          className="launch-splash-logo"
        />

        <p className="launch-splash-tagline">
          HOPE YOU DON'T NEED US
        </p>
      </div>
    </div>
  );
}
