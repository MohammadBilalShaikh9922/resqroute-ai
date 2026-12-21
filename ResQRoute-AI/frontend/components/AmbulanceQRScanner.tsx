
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
  checkInWithAmbulanceQR,
  type DriverQRCheckInResponse,
} from "../lib/api";

type Props = {
  assignmentId: string;
  vehicleCode: string;
  onSuccess: (result: DriverQRCheckInResponse) => void;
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

export default function AmbulanceQRScanner({
  assignmentId,
  vehicleCode,
  onSuccess,
}: Props) {
  const generatedId = useId().replace(/:/g, "");
  const scannerElementId = `ambulance-qr-${generatedId}`;

  const scannerRef = useRef<ScannerInstance | null>(null);
  const processingRef = useRef(false);
  const mountedRef = useRef(true);

  const [scanning, setScanning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [processing, setProcessing] = useState(false);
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
        // Scanner may already have stopped.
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
    if (processingRef.current) return;

    processingRef.current = true;

    setProcessing(true);
    setMessage("Validating ambulance QR code...");
    setMessageType("info");

    await stopScanner();

    try {
      const result = await checkInWithAmbulanceQR(
        assignmentId,
        decodedText
      );

      if (!mountedRef.current) return;

      if (!result.success || !result.qr_check_in_success) {
        throw new Error(
          result.message || "QR verification was unsuccessful."
        );
      }

      setMessage(
        result.message ||
          `QR check-in successful for ${vehicleCode}.`
      );

      setMessageType("success");
      onSuccess(result);
    } catch (error) {
      if (!mountedRef.current) return;

      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to validate this ambulance QR code."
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
    if (starting || scanning || processing) return;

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
          // Normal camera frames without a QR code are ignored.
        }
      );

      if (mountedRef.current) {
        setScanning(true);
        setMessage(
          "Camera active. Point it at the QR code assigned to this ambulance."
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
        marginTop: "14px",
        padding: "13px",
        border: "1px solid #c7d2fe",
        borderRadius: "10px",
        background: "#eef2ff",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          color: "#3730a3",
          fontSize: "13px",
          fontWeight: 800,
        }}
      >
        <QrCode size={18} />
        Ambulance QR Check-in
      </div>

      <p
        style={{
          color: "#475569",
          fontSize: "11px",
          lineHeight: 1.6,
          margin: "9px 0",
        }}
      >
        Scan the QR code physically assigned to ambulance{" "}
        <strong>{vehicleCode}</strong>. The backend checks that the QR
        belongs to your current assignment.
      </p>

      <div
        id={scannerElementId}
        style={{
          width: "100%",
          maxWidth: "360px",
          margin: "12px auto",
          overflow: "hidden",
          borderRadius: "9px",
          background: "#0f172a",
        }}
      />

      {!scanning ? (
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
            padding: "11px",
            background: "#4338ca",
            color: "#ffffff",
            fontWeight: 700,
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
              ? "Validating QR..."
              : "Scan Ambulance QR"}
        </button>
      ) : (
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
            padding: "11px",
            background: "#dc2626",
            color: "#ffffff",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          <CameraOff size={16} />
          Stop Camera
        </button>
      )}

      {message && (
        <div
          role={messageType === "error" ? "alert" : "status"}
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: "8px",
            marginTop: "12px",
            padding: "10px",
            borderRadius: "8px",
            fontSize: "11px",
            lineHeight: 1.5,
            background:
              messageType === "success"
                ? "#dcfce7"
                : messageType === "error"
                  ? "#fee2e2"
                  : "#e0e7ff",
            color:
              messageType === "success"
                ? "#166534"
                : messageType === "error"
                  ? "#991b1b"
                  : "#3730a3",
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
          color: "#92400e",
          fontSize: "10px",
          lineHeight: 1.5,
        }}
      >
        <ShieldAlert size={14} />
        <span>
          QR check-in confirms that a valid code was scanned. It does
          not prove who is holding the phone or whether the driver
          remains inside the ambulance.
        </span>
      </div>
    </div>
  );
}
