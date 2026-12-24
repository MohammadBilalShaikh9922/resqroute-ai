
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Download,
  Smartphone,
  ShieldCheck,
  CheckCircle2,
  ArrowLeft,
  Share,
  MoreVertical,
  PlusSquare,
  ExternalLink,
  Info,
} from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
}

export default function InstallPage() {
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [platform, setPlatform] = useState<
    "android" | "ios" | "desktop" | "other"
  >("other");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const ua = navigator.userAgent;

    const isIOS =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === "MacIntel" &&
        navigator.maxTouchPoints > 1);

    const isAndroid = /Android/i.test(ua);

    setPlatform(
      isIOS ? "ios" : isAndroid ? "android" :
      /Windows|Macintosh|Linux/i.test(ua) ? "desktop" : "other"
    );

    const checkInstalled = () => {
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean })
          .standalone === true;

      setInstalled(standalone);
    };

    checkInstalled();

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
      setMessage("");
    };

    const handleInstalled = () => {
      setInstalled(true);
      setInstalling(false);
      setInstallPrompt(null);
      setMessage("ResQRoute AI has been installed successfully.");
    };

    window.addEventListener(
      "beforeinstallprompt",
      handleBeforeInstall
    );

    window.addEventListener("appinstalled", handleInstalled);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstall
      );
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  async function handleInstall() {
    if (installed || installing) return;

    if (platform === "ios") {
      setMessage(
        "On your iPhone, open this page in Safari, tap Share, choose Add to Home Screen, and tap Add."
      );
      return;
    }

    if (!installPrompt) {
      setMessage(
        "The automatic installation prompt is not available right now. Open your browser menu and look for Install app or Add to Home screen. If that option is missing, check the installation requirements below."
      );
      return;
    }

    setInstalling(true);
    setMessage("");

    try {
      await installPrompt.prompt();

      const result = await installPrompt.userChoice;

      setInstallPrompt(null);
      setInstalling(false);

      if (result.outcome === "accepted") {
        setMessage(
          "Installation accepted. Follow your browser's instructions to finish."
        );
      } else {
        setMessage("Installation was cancelled. You can try again later.");
      }
    } catch (error) {
      console.error("PWA installation failed:", error);
      setInstalling(false);
      setMessage(
        "The installation prompt could not be opened. Please use your browser menu instead."
      );
    }
  }

  return (
    <main className="install-page">
      <div className="install-container">
        <Link href="/" className="back-link">
          <ArrowLeft size={17} />
          Back to ResQRoute AI
        </Link>

        <header className="install-header">
          <div className="brand-mark">
            <Activity size={30} />
          </div>

          <div className="brand-name">
            RESQROUTE <span>AI</span>
            <small>SMART AMBULANCE COORDINATION</small>
          </div>
        </header>

        <section className="install-hero">
          <div className="eyebrow">
            <span className="pulse-dot" />
            MOBILE APP INSTALLATION
          </div>

          <h1>
            Your ResQRoute
            <br />
            <span>experience.</span>
          </h1>

          <p>
            Add ResQRoute AI to your device for convenient
            access through an app-like experience.
          </p>

          <div className="app-preview">
            <div className="preview-glow" />
            <div className="preview-icon">
              <Activity size={45} />
            </div>
            <div className="preview-text">
              <strong>ResQRoute AI</strong>
              <span>Smart coordination platform</span>
              <small>Web application · PWA</small>
            </div>
            <ShieldCheck className="preview-shield" size={25} />
          </div>

          <button
            className={`install-button ${
              installed ? "installed" : ""
            }`}
            onClick={handleInstall}
            disabled={installed || installing}
          >
            {installed ? (
              <CheckCircle2 size={21} />
            ) : (
              <Download size={21} />
            )}

            {installed
              ? "APP INSTALLED"
              : installing
                ? "OPENING INSTALLATION..."
                : "INSTALL RESQROUTE AI"}
          </button>

          {message && (
            <div className="install-message" role="status">
              <Info size={19} />
              <span>{message}</span>
            </div>
          )}

          {installed && (
            <p className="installed-note">
              You can now launch ResQRoute AI from your device's
              home screen or app list.
            </p>
          )}
        </section>

        <section className="instructions">
          <div className="section-heading">
            <span>INSTALLATION GUIDE</span>
            <h2>Choose your device</h2>
            <p>
              Follow the instructions for your browser and device.
            </p>
          </div>

          {(platform === "android" || platform === "desktop") && (
            <div className="instruction-card">
              <div className="instruction-icon">
                <Smartphone size={23} />
              </div>
              <div>
                <h3>Android / Chrome</h3>
                <ol>
                  <li>Open this page in Google Chrome.</li>
                  <li>Tap Install ResQRoute AI above if the prompt is available.</li>
                  <li>
                    Otherwise, open Chrome's three-dot menu.
                  </li>
                  <li>
                    Select Install app or Add to Home screen,
                    if offered.
                  </li>
                  <li>Confirm the installation.</li>
                </ol>
              </div>
              <MoreVertical className="instruction-watermark" size={25} />
            </div>
          )}

          {(platform === "ios" || platform === "desktop" ||
            platform === "other") && (
            <div className="instruction-card">
              <div className="instruction-icon">
                <Share size={23} />
              </div>
              <div>
                <h3>iPhone / iPad</h3>
                <ol>
                  <li>Open this page in Safari.</li>
                  <li>Tap the Share icon.</li>
                  <li>Select Add to Home Screen.</li>
                  <li>Tap Add to confirm.</li>
                </ol>
              </div>
              <PlusSquare
                className="instruction-watermark"
                size={25}
              />
            </div>
          )}

          <div className="requirements-card">
            <ShieldCheck size={21} />
            <div>
              <strong>Installation information</strong>
              <p>
                Installation depends on browser support and
                device eligibility. The automatic prompt may
                not appear in every browser. This is a
                Progressive Web App, not a separately
                distributed Android APK.
              </p>
            </div>
          </div>
        </section>

        <Link href="/" className="open-app-link">
          <ExternalLink size={17} />
          Open ResQRoute AI
        </Link>

        <footer className="install-footer">
          <strong>RESQROUTE AI</strong>
          <span>EVERY SECOND MATTERS</span>
          <small>
            Simulation prototype only. Not an official
            emergency dispatch service.
          </small>
        </footer>
      </div>

      <style jsx>{`
        .install-page {
          min-height: 100vh;
          padding: 32px 18px 45px;
          background:
            radial-gradient(ellipse at 50% 0%, #123c2b 0%, transparent 48%),
            #07110d;
          color: #f4fff8;
          font-family: Arial, sans-serif;
        }

        .install-container {
          width: 100%;
          max-width: 760px;
          margin: 0 auto;
        }

        .back-link {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          color: #a6c8b5;
          text-decoration: none;
          font-size: 13px;
        }

        .install-header {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 13px;
          margin: 42px 0 50px;
        }

        .brand-mark {
          display: grid;
          place-items: center;
          width: 58px;
          height: 58px;
          border: 1px solid #35d88c66;
          border-radius: 17px;
          background: #123a29;
          color: #57e69a;
        }

        .brand-name {
          font-size: 21px;
          font-weight: 900;
          letter-spacing: 1px;
        }

        .brand-name span {
          color: #55e695;
        }

        .brand-name small {
          display: block;
          margin-top: 5px;
          color: #8aa997;
          font-size: 9px;
          letter-spacing: 2px;
        }

        .install-hero {
          position: relative;
          overflow: hidden;
          padding: 38px 28px;
          border: 1px solid #28543e;
          border-radius: 25px;
          background: linear-gradient(145deg, #10271b, #0a1710);
          text-align: center;
          box-shadow: 0 25px 80px #0005;
        }

        .eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          color: #65eaa1;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 2px;
        }

        .pulse-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #4eea94;
          box-shadow: 0 0 14px #4eea94;
        }

        h1 {
          margin: 25px 0 15px;
          font-size: clamp(36px, 7vw, 57px);
          line-height: 1.06;
          letter-spacing: -2px;
        }

        h1 span {
          color: #5ce99d;
        }

        .install-hero > p {
          max-width: 480px;
          margin: 0 auto;
          color: #a6bcae;
          font-size: 14px;
          line-height: 1.8;
        }

        .app-preview {
          position: relative;
          display: flex;
          align-items: center;
          gap: 17px;
          max-width: 390px;
          margin: 32px auto;
          padding: 18px;
          border: 1px solid #315541;
          border-radius: 17px;
          background: #0b1c12;
          text-align: left;
        }

        .preview-glow {
          position: absolute;
          inset: -35px auto auto 15px;
          width: 130px;
          height: 90px;
          background: #42df8830;
          filter: blur(35px);
        }

        .preview-icon {
          position: relative;
          display: grid;
          place-items: center;
          flex-shrink: 0;
          width: 68px;
          height: 68px;
          border-radius: 18px;
          background: linear-gradient(145deg, #14794c, #075232);
          color: white;
        }

        .preview-text {
          display: flex;
          flex: 1;
          flex-direction: column;
          gap: 5px;
        }

        .preview-text strong {
          font-size: 16px;
        }

        .preview-text span {
          color: #b0c5b7;
          font-size: 12px;
        }

        .preview-text small {
          color: #5cdb91;
          font-size: 10px;
        }

        .preview-shield {
          color: #56dc94;
        }

        .install-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 11px;
          width: 100%;
          max-width: 390px;
          min-height: 58px;
          padding: 14px 20px;
          border: 1px solid #79f5b1;
          border-radius: 13px;
          background: linear-gradient(110deg, #15975c, #087244);
          color: white;
          font-size: 13px;
          font-weight: 900;
          letter-spacing: 1px;
          cursor: pointer;
          box-shadow: 0 8px 30px #0a9a5b35;
          transition: transform .2s, opacity .2s;
        }

        .install-button:not(:disabled):active {
          transform: scale(.98);
        }

        .install-button:disabled {
          cursor: default;
          opacity: .75;
        }

        .install-button.installed {
          background: #164b34;
          border-color: #3d9b6b;
        }

        .install-message {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          max-width: 480px;
          margin: 18px auto 0;
          padding: 13px;
          border: 1px solid #427454;
          border-radius: 12px;
          background: #142b1d;
          color: #d2eadd;
          font-size: 12px;
          line-height: 1.6;
          text-align: left;
        }

        .install-message :global(svg) {
          flex-shrink: 0;
          color: #6be6a2;
        }

        .installed-note {
          margin-top: 15px !important;
          color: #77e9a8 !important;
          font-size: 12px !important;
        }

        .instructions {
          margin-top: 48px;
        }

        .section-heading {
          margin-bottom: 20px;
          text-align: center;
        }

        .section-heading > span {
          color: #60df98;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 2px;
        }

        .section-heading h2 {
          margin: 10px 0;
          font-size: 26px;
        }

        .section-heading p {
          color: #9db4a5;
          font-size: 13px;
        }

        .instruction-card {
          position: relative;
          display: flex;
          align-items: flex-start;
          gap: 17px;
          overflow: hidden;
          margin-bottom: 13px;
          padding: 22px;
          border: 1px solid #244634;
          border-radius: 16px;
          background: #0c1c12;
        }

        .instruction-icon {
          display: grid;
          place-items: center;
          flex-shrink: 0;
          width: 46px;
          height: 46px;
          border-radius: 13px;
          background: #153d29;
          color: #6ce8a5;
        }

        .instruction-card h3 {
          margin: 3px 0 13px;
          font-size: 15px;
        }

        .instruction-card ol {
          margin: 0;
          padding-left: 19px;
          color: #afc3b5;
          font-size: 12px;
          line-height: 2;
        }

        .instruction-watermark {
          position: absolute;
          top: 20px;
          right: 20px;
          color: #28543b;
        }

        .requirements-card {
          display: flex;
          align-items: flex-start;
          gap: 13px;
          margin-top: 18px;
          padding: 17px;
          border: 1px solid #43513b;
          border-radius: 14px;
          background: #181f15;
          color: #8de5ae;
        }

        .requirements-card > svg {
          flex-shrink: 0;
        }

        .requirements-card strong {
          font-size: 13px;
        }

        .requirements-card p {
          margin: 7px 0 0;
          color: #b6c2ae;
          font-size: 11px;
          line-height: 1.8;
        }

        .open-app-link {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          margin: 30px auto;
          color: #67e6a1;
          font-size: 13px;
          font-weight: 700;
          text-decoration: none;
        }

        .install-footer {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
          margin-top: 45px;
          padding-top: 25px;
          border-top: 1px solid #20392a;
          text-align: center;
        }

        .install-footer strong {
          font-size: 13px;
          letter-spacing: 2px;
        }

        .install-footer > span {
          color: #5fdc95;
          font-size: 9px;
          letter-spacing: 2px;
        }

        .install-footer small {
          margin-top: 10px;
          color: #718879;
          font-size: 10px;
          line-height: 1.6;
        }

        @media (max-width: 520px) {
          .install-page {
            padding: 22px 13px 35px;
          }

          .install-header {
            margin: 34px 0;
          }

          .install-hero {
            padding: 31px 17px;
            border-radius: 19px;
          }

          .app-preview {
            gap: 12px;
            padding: 13px;
          }

          .preview-icon {
            width: 57px;
            height: 57px;
          }

          .preview-text strong {
            font-size: 14px;
          }

          .instruction-card {
            gap: 12px;
            padding: 17px 14px;
          }

          .instruction-watermark {
            display: none;
          }
        }
      `}</style>
    </main>
  );
}
