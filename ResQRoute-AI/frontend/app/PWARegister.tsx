
"use client";

import { useEffect } from "react";

export default function PWARegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) {
      return;
    }

    let refreshing = false;

    const hadController = Boolean(
      navigator.serviceWorker.controller
    );

    // Hide the previous page during a full-page refresh.
    const handleBeforeUnload = () => {
      document.documentElement.style.backgroundColor = "#ffffff";
      document.body.style.backgroundColor = "#ffffff";
      document.body.style.visibility = "hidden";
    };

    window.addEventListener(
      "beforeunload",
      handleBeforeUnload
    );

    const handleControllerChange = () => {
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

    let removeVisibilityListener:
      | (() => void)
      | undefined;

    const registerServiceWorker = async () => {
      try {
        const registration =
          await navigator.serviceWorker.register("/sw.js", {
            updateViaCache: "none",
          });

        await registration.update();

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

    registerServiceWorker().then((cleanup) => {
      removeVisibilityListener = cleanup;
    });

    return () => {
      window.removeEventListener(
        "beforeunload",
        handleBeforeUnload
      );

      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        handleControllerChange
      );

      removeVisibilityListener?.();
    };
  }, []);

  return null;
}
