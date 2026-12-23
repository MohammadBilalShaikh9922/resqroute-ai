
"use client";

import { useEffect } from "react";

export default function PWARegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) {
      return;
    }

    let refreshing = false;

    // Remember whether this page was already controlled
    // by an active service worker before registration.
    const hadController = Boolean(
      navigator.serviceWorker.controller
    );

    const handleControllerChange = () => {
      // Do not reload on the first-ever service worker installation.
      if (!hadController || refreshing) {
        return;
      }

      refreshing = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener(
      "controllerchange",
      handleControllerChange
    );

    const registerServiceWorker = async () => {
      try {
        const registration =
          await navigator.serviceWorker.register("/sw.js", {
            updateViaCache: "none",
          });

        // Check whether a newer version is available.
        await registration.update();

        // Check again whenever the installed app becomes visible.
        const handleVisibilityChange = async () => {
          if (document.visibilityState === "visible") {
            try {
              await registration.update();
            } catch (error) {
              console.error(
                "PWA update check failed:",
                error
              );
            }
          }
        };

        document.addEventListener(
          "visibilitychange",
          handleVisibilityChange
        );

        return () => {
          document.removeEventListener(
            "visibilitychange",
            handleVisibilityChange
          );
        };
      } catch (error) {
        console.error(
          "PWA service worker registration failed:",
          error
        );
      }
    };

    let removeVisibilityListener:
      | (() => void)
      | undefined;

    registerServiceWorker().then((cleanup) => {
      removeVisibilityListener = cleanup;
    });

    return () => {
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        handleControllerChange
      );

      removeVisibilityListener?.();
    };
  }, []);

  return null;
}
