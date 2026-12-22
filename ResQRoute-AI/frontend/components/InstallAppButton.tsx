
"use client";

import { useEffect, useRef, useState } from "react";
import { Download, CheckCircle2, LoaderCircle } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
}

const INSTALL_KEY = "resqroute-pwa-installed";

export default function InstallAppButton() {
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  const [installed, setInstalled] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  const installTimeout = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  useEffect(() => {
    const isStandalone = () =>
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean })
        .standalone === true;

    const checkInstalled = () => {
      if (isStandalone()) {
        localStorage.setItem(INSTALL_KEY, "true");
        setInstalled(true);
        setInstalling(false);
        return;
      }

      setInstalled(localStorage.getItem(INSTALL_KEY) === "true");
    };

    checkInstalled();

    const userAgent = navigator.userAgent;

    setIsIOS(
      /iPad|iPhone|iPod/.test(userAgent) ||
        (navigator.platform === "MacIntel" &&
          navigator.maxTouchPoints > 1)
    );

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      localStorage.setItem(INSTALL_KEY, "true");
      setInstalled(true);
      setInstalling(false);
      setInstallPrompt(null);

      if (installTimeout.current) {
        clearTimeout(installTimeout.current);
        installTimeout.current = null;
      }
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) checkInstalled();
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === INSTALL_KEY) checkInstalled();
    };

    window.addEventListener(
      "beforeinstallprompt",
      handleBeforeInstall
    );
    window.addEventListener("appinstalled", handleInstalled);
    window.addEventListener("focus", checkInstalled);
    window.addEventListener("storage", handleStorage);

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstall
      );
      window.removeEventListener("appinstalled", handleInstalled);
      window.removeEventListener("focus", checkInstalled);
      window.removeEventListener("storage", handleStorage);

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );

      if (installTimeout.current) {
        clearTimeout(installTimeout.current);
      }
    };
  }, []);

  async function handleInstall() {
    if (installed || installing) return;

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

    if (!installPrompt) {
      window.alert(
        "To install ResQRoute AI, open Chrome's menu and select Install app."
      );
      return;
    }

    setInstalling(true);

    try {
      await installPrompt.prompt();

      const choice = await installPrompt.userChoice;

      setInstallPrompt(null);

      if (choice.outcome === "dismissed") {
        setInstalling(false);
        return;
      }

      installTimeout.current = setTimeout(() => {
        setInstalling(false);
        installTimeout.current = null;
      }, 60000);
    } catch (error) {
      console.error("Installation request failed:", error);
      setInstalling(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleInstall}
      disabled={installed || installing}
      aria-label={
        installed
          ? "ResQRoute AI is installed"
          : installing
            ? "Installation in progress"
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
        background:
          installed || installing
            ? "rgba(65, 210, 132, 0.10)"
            : "linear-gradient(135deg, #087b50, #075e40)",
        color: "#ffffff",
        fontSize: "13px",
        fontWeight: 700,
        cursor:
          installed || installing ? "not-allowed" : "pointer",
        opacity: installed || installing ? 0.85 : 1,
        whiteSpace: "nowrap",
      }}
    >
      {installed ? (
        <CheckCircle2 size={17} />
      ) : installing ? (
        <LoaderCircle size={17} />
      ) : (
        <Download size={17} />
      )}

      {installed
        ? "App Installed"
        : installing
          ? "Installing..."
          : "Install App"}
    </button>
  );
}
