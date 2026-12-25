import { useEffect, useEffectEvent, useRef, useState } from "react";
import { PREVIEW_RATIO, PREVIEW_ZOOM, scanBarcode } from "../scanner/scan.ts";

/** Scans until it finds a barcode. The camera turns off when this leaves the screen. */
export function CameraView({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const found = useEffectEvent(onCode);

  useEffect(() => {
    if (!video.current) return;
    const controller = new AbortController();
    scanBarcode(video.current, controller.signal).then(
      (code) => code && found(code),
      (error: unknown) => !controller.signal.aborted && setProblem(describe(error)),
    );
    return () => controller.abort();
  }, [attempt]);

  if (problem) {
    return (
      <div className="card" role="alert">
        <p>{problem}</p>
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setProblem(null);
            setAttempt(attempt + 1);
          }}
        >
          Try the camera again
        </button>
      </div>
    );
  }
  return (
    <>
      <div className="camera" style={{ aspectRatio: PREVIEW_RATIO }}>
        <video ref={video} aria-label="Camera" muted playsInline style={{ transform: `scale(${PREVIEW_ZOOM})` }} />
      </div>
      <p className="muted">Hold the phone about 20 cm from the barcode.</p>
    </>
  );
}

function describe(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError") {
    return "Calor isn't allowed to use the camera. Allow it in your device's settings, or type the barcode below.";
  }
  if (name === "NotFoundError" || !navigator.mediaDevices) return "No camera was found. Type the barcode below.";
  return "The camera stopped working. Try it again, or type the barcode below.";
}
