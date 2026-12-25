/**
 * How much the preview is magnified. Recent iPhones can't focus closer than about
 * 20 cm, and Safari has no dependable zoom. Showing only the middle of a sharp
 * picture gets people to hold the phone far enough away.
 */
export const PREVIEW_ZOOM = 2;
export const PREVIEW_RATIO = 4 / 3;

const PAUSE_MS = 80;

/**
 * Shows the rear camera in `video` and returns the first barcode, or null if
 * `signal` stopped it. The camera is always off afterwards.
 */
export async function scanBarcode(video: HTMLVideoElement, signal: AbortSignal): Promise<string | null> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: "environment", width: { ideal: 3840 }, height: { ideal: 2160 } },
  });
  const tracks = stream.getTracks();
  const stop = () => tracks.forEach((track) => track.stop());
  signal.addEventListener("abort", stop);
  try {
    if (signal.aborted) return null;
    video.srcObject = stream;
    await video.play();
    const { readBarcode } = await import("./reader.ts");
    const canvas = document.createElement("canvas");
    let previous: string | null = null;
    while (!signal.aborted) {
      if (tracks.every((track) => track.readyState === "ended")) throw new Error("The camera was turned off");
      const image = visiblePart(video, canvas);
      const code = image && (await readBarcode(image));
      // A blurry frame can give a wrong code with a valid check digit, so two frames must agree.
      if (code && code === previous) return signal.aborted ? null : code;
      previous = code ?? previous;
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    }
    return null;
  } finally {
    stop();
    signal.removeEventListener("abort", stop);
    video.srcObject = null;
  }
}

/** Exactly what the preview shows, at the camera's full resolution. */
function visiblePart(video: HTMLVideoElement, canvas: HTMLCanvasElement): ImageData | null {
  const { videoWidth, videoHeight } = video;
  const width = Math.floor(Math.min(videoWidth, videoHeight * PREVIEW_RATIO) / PREVIEW_ZOOM);
  const height = Math.floor(width / PREVIEW_RATIO);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context || height === 0) return null;
  if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
  context.drawImage(video, (videoWidth - width) / 2, (videoHeight - height) / 2, width, height, 0, 0, width, height);
  return context.getImageData(0, 0, width, height);
}
