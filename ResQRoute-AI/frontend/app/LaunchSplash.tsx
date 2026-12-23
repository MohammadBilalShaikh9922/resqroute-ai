"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

const isMobileBuild =
  process.env.NEXT_PUBLIC_APP_MODE === "mobile";

export default function LaunchSplash() {
  // Visible immediately on the first render — no waiting for useEffect.
  const [visible, setVisible] = useState(isMobileBuild);

  useEffect(() => {
    if (!isMobileBuild) return;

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
