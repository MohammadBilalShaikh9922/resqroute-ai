
"use client";

import { useEffect, useState } from "react";
import { Download, CheckCircle2 } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
}

export default function InstallAppButton() {
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  const [installed, setInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const checkInstalled = () => {
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean })
          .standalone === true;

      setInstalled(standalone);
    };

    checkInstalled();

    const userAgent = window.navigator.userAgent;
    const ios =
      /iPad|iPhone|iPod/.test(userAgent) ||
      (navigator.platform === "MacIntel" &&
        navigator.maxTouchPoints > 1);

    setIsIOS(ios);

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        checkInstalled();
      }
    };

    window.addEventListener(
      "beforeinstallprompt",
      handleBeforeInstall
    );

    window.addEventListener("appinstalled", handleInstalled);
    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    window.addEventListener("focus", checkInstalled);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstall
      );

      window.removeEventListener(
        "appinstalled",
        handleInstalled
      );

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );

      window.removeEventListener("focus", checkInstalled);
    };
  }, []);

  async function handleInstall() {
    if (installed) return;

    if (isIOS) {
      window.alert(
        "To install ResQRoute AI on iPhone:\n\n" +
          "1. Open this website in Safari.\n" +
          "2. Tap the Share button.\n" +
          "3. Select Add to Home Screen.\n" +
          "4. Tap Add."
      );
      return;
    }

    if (installPrompt) {
      try {
        await installPrompt.prompt();

        await installPrompt.userChoice;

        // Do not mark installed here.
        // The appinstalled event confirms successful installation.
        setInstallPrompt(null);
      } catch (error) {
        console.error("Installation request failed:", error);
      }

      return;
    }

    window.alert(
      "To install ResQRoute AI, open Chrome's menu and select Install app or Add to Home screen."
    );
  }

  return (
    <button
      type="button"
      onClick={handleInstall}
      disabled={installed}
      aria-label={
        installed
          ? "ResQRoute AI is installed"
          : "Install ResQRoute AI"
      }
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "9px",
        padding: "11px 17px",
        borderRadius: "12px",
        border: "1px solid rgba(65, 210, 132, 0.35)",
        background: installed
          ? "rgba(65, 210, 132, 0.10)"
          : "linear-gradient(135deg, #087b50, #075e40)",
        color: "#ffffff",
        fontSize: "13px",
        fontWeight: 700,
        cursor: installed ? "default" : "pointer",
        opacity: installed ? 0.85 : 1,
        whiteSpace: "nowrap",
      }}
    >
      {installed ? (
        <CheckCircle2 size={17} />
      ) : (
        <Download size={17} />
      )}

      {installed ? "App Installed" : "Install App"}
    </button>
  );
}
