import { useEffect, useRef, useState } from "react";

type Props = {
  disabled?: boolean;
  onDetected: (value: string) => void; // expected "row-floor"
};

export default function QRScanner({ disabled, onDetected }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!open) return;

    let stream: MediaStream | null = null;
    let stop = false;

    async function start() {
      setErr("");

      // @ts-ignore
      const BarcodeDetectorCtor = (window as any).BarcodeDetector;
      if (!BarcodeDetectorCtor) {
        setErr("BarcodeDetector not supported in this browser");
        return;
      }

      // @ts-ignore
      const detector = new BarcodeDetectorCtor({ formats: ["qr_code"] });

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false
        });
        if (!videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        const tick = async () => {
          if (stop) return;
          try {
            if (!videoRef.current) return;
            // @ts-ignore
            const codes = await detector.detect(videoRef.current);
            if (codes && codes.length) {
              const raw = (codes[0].rawValue || "").trim();
              if (raw) {
                onDetected(raw);
                setOpen(false);
                return;
              }
            }
          } catch {
            // ignore per-frame errors
          }
          requestAnimationFrame(tick);
        };

        requestAnimationFrame(tick);
      } catch (e: any) {
        setErr(e?.message || "camera error");
      }
    }

    start();

    return () => {
      stop = true;
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [open, onDetected]);

  if (!open) {
    return (
      <button
        disabled={disabled}
        onClick={() => setOpen(true)}
        style={{
          padding: "10px 12px",
          borderRadius: 12,
          border: "1px solid #2a2a2a",
          background: "#111",
          color: "#fff",
          fontWeight: 900,
          opacity: disabled ? 0.6 : 1,
        }}
      >
        QR
      </button>
    );
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.72)",
        display: "grid",
        placeItems: "center",
        zIndex: 100,
        padding: 12,
      }}
      onClick={() => setOpen(false)}
    >
      <div
        style={{
          width: "min(520px, calc(100% - 12px))",
          background: "#0f1116",
          border: "1px solid #222",
          borderRadius: 16,
          padding: 12,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <div style={{ fontWeight: 900 }}>QR Scan</div>
          <button
            onClick={() => setOpen(false)}
            style={{
              marginLeft: "auto",
              padding: "8px 10px",
              borderRadius: 12,
              border: "1px solid #2a2a2a",
              background: "#111",
              color: "#fff",
              fontWeight: 900,
            }}
          >
            Close
          </button>
        </div>

        {err ? <div style={{ marginTop: 10, color: "#ff8080" }}>{err}</div> : null}

        <video
          ref={videoRef}
          style={{
            width: "100%",
            marginTop: 10,
            borderRadius: 12,
            border: "1px solid #2a2a2a",
            background: "#000",
          }}
        />
        <div style={{ marginTop: 10, opacity: 0.75 }}>
          QR должен содержать: <b>ряд-этаж</b>, например <b>6-1</b>
        </div>
      </div>
    </div>
  );
}