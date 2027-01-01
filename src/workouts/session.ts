import { useEffect, useState } from "react";

/** The time, several times a second while something is running. */
export function useNow(isRunning: boolean): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!isRunning) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [isRunning]);
  return now;
}

/** Keeps the screen on. The browser drops this whenever the app is hidden, so it asks again. */
export function useWakeLock(isWanted: boolean): void {
  useEffect(() => {
    if (!isWanted || !navigator.wakeLock) return;
    let lock: WakeLockSentinel | null = null;
    let stopped = false;
    const request = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (stopped) void next.release();
        else lock = next;
      } catch {
        // For example with a low battery. The screen then turns off as usual.
      }
    };
    void request();
    document.addEventListener("visibilitychange", request);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", request);
      void lock?.release();
    };
  }, [isWanted]);
}

let audio: AudioContext | null = null;

/** Phones only allow sound after a tap, so call this from one. */
export function prepareSound(): void {
  try {
    // So that music keeps playing, and the silent switch works. Only Safari has this.
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = "ambient";
    audio ??= new AudioContext();
    if (audio.state !== "running") void audio.resume();
  } catch {
    audio = null;
  }
}

/** Says that the rest is over. */
export function signalEnd(): void {
  navigator.vibrate?.(200);
  if (audio?.state !== "running") return;
  for (const delay of [0, 0.2]) {
    const [tone, volume] = [audio.createOscillator(), audio.createGain()];
    const start = audio.currentTime + delay;
    tone.frequency.value = 880;
    volume.gain.setValueAtTime(0.3, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.15);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 0.15);
  }
}
