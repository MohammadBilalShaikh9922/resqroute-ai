"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Loader2,
  QrCode,
  ShieldAlert,
  XCircle,
} from "lucide-react";

import {
  verifySelectedAmbulanceQR,
  type DriverAmbulanceQRVerificationResponse,
} from "../lib/driverAmbulanceSelection";

type Props = {
  vehicleCode: string;
  onSuccess: (result: DriverAmbulanceQRVerificationResponse) => void;
};

type ScannerInstance = {
  start: (
    camera: { facingMode: string },
    config: {
      fps: number;
      qrbox: { width: number; height: number };
      aspectRatio?: number;
    },
    onSuccess: (decodedText: string) => void,
    onError?: (errorMessage: string) => void
  ) => Promise<void>;
  stop: () => Promise<void>;
  clear: () => void;
};

export default function DriverSelectionQRScanner({
  vehicleCode,
  onSuccess,
}: Props) {
  const generatedId = useId().replace(/:/g, "");
  const scannerElementId = `driver-selection-qr-${generatedId}`;

  const scannerRef = useRef<ScannerInstance | null>(null);
  const processingRef = useRef(false);
  const mountedRef = useRef(true);

  const [scanning, setScanning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [verified, setVerified] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<
    "success" | "error" | "info"
  >("info");

  const stopScanner = useCallback(async () => {
    const scanner = scannerRef.current;

    if (scanner) {
      scannerRef.current = null;

      try {
        await scanner.stop();
      } catch {
        // The camera may already have stopped.
      }

      try {
        scanner.clear();
      } catch {
        // The scanner element may already be cleared.
      }
    }

    if (mountedRef.current) {
      setScanning(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      const scanner = scannerRef.current;
      scannerRef.current = null;

      if (scanner) {
        void scanner
          .stop()
          .catch(() => undefined)
          .finally(() => {
            try {
              scanner.clear();
            } catch {
              // Ignore cleanup errors.
            }
          });
      }
    };
  }, []);

  const handleDecodedQR = async (decodedText: string) => {
    if (processingRef.current || verified) return;

    processingRef.current = true;
    setProcessing(true);
    setMessage("Checking this QR code against the selected ambulance...");
    setMessageType("info");

    await stopScanner();

    try {
      const result = await verifySelectedAmbulanceQR(decodedText);

      if (!mountedRef.current) return;

      if (!result.success || !result.verified) {
        throw new Error(
          result.message || "Ambulance QR verification failed."
        );
      }

      if (result.vehicle_code !== vehicleCode) {
        throw new Error(
          "The scanned QR code does not match the selected ambulance."
        );
      }

      setVerified(true);
      setMessage(
        result.message ||
          `QR verification successful for ${vehicleCode}.`
      );
      setMessageType("success");
      onSuccess(result);
    } catch (error) {
      if (!mountedRef.current) return;

      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to verify this ambulance QR code."
      );
      setMessageType("error");
    } finally {
      processingRef.current = false;

      if (mountedRef.current) {
        setProcessing(false);
      }
    }
  };

  const startScanner = async () => {
    if (starting || scanning || processing || verified) return;

    setStarting(true);
    setMessage("");
    setMessageType("info");

    try {
      const { Html5Qrcode } = await import("html5-qrcode");

      if (!mountedRef.current) return;

      const scanner = new Html5Qrcode(scannerElementId);
      scannerRef.current = scanner as unknown as ScannerInstance;

      await scanner.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: {
            width: 250,
            height: 250,
          },
          aspectRatio: 1,
        },
        (decodedText: string) => {
          void handleDecodedQR(decodedText);
        },
        () => {
          // Ignore camera frames without a QR code.
        }
      );

      if (mountedRef.current) {
        setScanning(true);
        setMessage(
          `Camera active. Scan the registered QR code on ${vehicleCode}.`
        );
        setMessageType("info");
      }
    } catch (error) {
      scannerRef.current = null;

      if (mountedRef.current) {
        setScanning(false);
        setMessage(
          error instanceof Error
            ? error.message
            : "Could not start the camera. Check camera permission and HTTPS."
        );
        setMessageType("error");
      }
    } finally {
      if (mountedRef.current) {
        setStarting(false);
      }
    }
  };

  return (
    <div
      style={{
        marginTop: "15px",
        padding: "14px",
        border: "1px solid #31583c",
        borderRadius: "11px",
        background: "#101d14",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          color: "#9aefb0",
          fontSize: "13px",
          fontWeight: 800,
        }}
      >
        {verified ? <CheckCircle2 size={18} /> : <QrCode size={18} />}
        Verify selected ambulance
      </div>

      <p
        style={{
          color: "#b7c8bb",
          fontSize: "12px",
          lineHeight: 1.6,
          margin: "9px 0",
        }}
      >
        Scan the QR code physically assigned to{" "}
        <strong style={{ color: "#effaf1" }}>{vehicleCode}</strong>.
        Only the registered QR token for this selected ambulance will
        be accepted.
      </p>

      <div
        id={scannerElementId}
        style={{
          width: "100%",
          maxWidth: "360px",
          margin: "12px auto",
          overflow: "hidden",
          borderRadius: "9px",
          background: "#080d0a",
        }}
      />

      {!verified && !scanning ? (
        <button
          type="button"
          onClick={() => void startScanner()}
          disabled={starting || processing}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            width: "100%",
            border: "none",
            borderRadius: "8px",
            padding: "12px",
            background: "#168653",
            color: "#ffffff",
            fontWeight: 750,
            cursor: "pointer",
            opacity: starting || processing ? 0.6 : 1,
          }}
        >
          {starting || processing ? (
            <Loader2 size={16} />
          ) : (
            <Camera size={16} />
          )}
          {starting
            ? "Starting camera..."
            : processing
              ? "Verifying QR..."
              : "Scan Ambulance QR"}
        </button>
      ) : scanning ? (
        <button
          type="button"
          onClick={() => void stopScanner()}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            width: "100%",
            border: "none",
            borderRadius: "8px",
            padding: "12px",
            background: "#9f3030",
            color: "#ffffff",
            fontWeight: 750,
            cursor: "pointer",
          }}
        >
          <CameraOff size={16} />
          Stop Camera
        </button>
      ) : null}

      {message && (
        <div
          role={messageType === "error" ? "alert" : "status"}
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: "8px",
            marginTop: "12px",
            padding: "11px",
            borderRadius: "8px",
            fontSize: "12px",
            lineHeight: 1.5,
            background:
              messageType === "success"
                ? "#153522"
                : messageType === "error"
                  ? "#351919"
                  : "#17251b",
            color:
              messageType === "success"
                ? "#a9efbb"
                : messageType === "error"
                  ? "#ffaaaa"
                  : "#c1d9c8",
          }}
        >
          {messageType === "success" ? (
            <CheckCircle2 size={16} />
          ) : messageType === "error" ? (
            <XCircle size={16} />
          ) : (
            <Loader2 size={16} />
          )}
          <span>{message}</span>
        </div>
      )}

      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: "7px",
          marginTop: "12px",
          color: "#d8c28f",
          fontSize: "10px",
          lineHeight: 1.5,
        }}
      >
        <ShieldAlert size={14} />
        <span>
          QR verification confirms that the code belongs to the selected
          demonstration ambulance. It does not prove the driver's identity
          or physical presence.
        </span>
      </div>
    </div>
  );
}
