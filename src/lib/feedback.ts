"use client";

import { useEffect, useRef } from "react";

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!sharedAudioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return null;
      sharedAudioCtx = new Ctx();
    }
    if (sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

/**
 * Call inside a user gesture (like tapping "SERIE FATTA") so iOS Safari unlocks Web Audio.
 */
export function unlockAudioContext(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
  } catch {
    // ignore
  }
}

export function vibrateShort(): void {
  try {
    navigator.vibrate?.(35);
  } catch {
    // ignore unsupported browsers
  }
}

export function vibrateTick(): void {
  try {
    navigator.vibrate?.(45);
  } catch {
    // ignore
  }
}

export function vibrateRestComplete(): void {
  try {
    navigator.vibrate?.([220, 80, 220, 80, 320]);
  } catch {
    // ignore
  }
}

export function playCountdownTickSound(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(660, now);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  } catch {
    // ignore
  }
}

export function playRestCompleteSound(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const tones = [
      { freq: 880, start: 0, dur: 0.22 },
      { freq: 1174.66, start: 0.18, dur: 0.38 },
    ];
    for (const t of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(t.freq, now + t.start);
      gain.gain.setValueAtTime(0.16, now + t.start);
      gain.gain.exponentialRampToValueAtTime(0.001, now + t.start + t.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + t.start);
      osc.stop(now + t.start + t.dur + 0.02);
    }
  } catch {
    // ignore
  }
}

/**
 * Requests browser Notification permission gracefully inside a user interaction.
 */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return false;
  }
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  try {
    const res = await Notification.requestPermission();
    return res === "granted";
  } catch {
    return false;
  }
}

/**
 * Schedules a local notification when the rest timer finishes while the app is in background.
 * Uses the active Service Worker when available, plus a page-level fallback timer.
 */
let fallbackNotifTimer: ReturnType<typeof setTimeout> | null = null;

export function cancelBackgroundRestNotification(): void {
  if (fallbackNotifTimer) {
    clearTimeout(fallbackNotifTimer);
    fallbackNotifTimer = null;
  }
  try {
    if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: "CANCEL_REST_NOTIFICATION",
      });
    }
  } catch {
    // ignore
  }
}

export function scheduleBackgroundRestNotification(
  endsAt: number,
  nextLabel: string
): void {
  cancelBackgroundRestNotification();
  const delayMs = Math.max(0, endsAt - Date.now());
  if (delayMs <= 0) return;

  const title = "Pausa terminata";
  const body = nextLabel
    ? `Pronto per la prossima: ${nextLabel}`
    : "Torna sotto il bilanciere.";

  try {
    if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: "SCHEDULE_REST_NOTIFICATION",
        endsAt,
        title,
        body,
      });
    }
  } catch {
    // ignore
  }

  // Fallback page timer (fires only if page is hidden and SW didn't already handle it)
  fallbackNotifTimer = setTimeout(() => {
    fallbackNotifTimer = null;
    if (
      typeof document !== "undefined" &&
      document.visibilityState === "hidden" &&
      typeof Notification !== "undefined" &&
      Notification.permission === "granted"
    ) {
      try {
        new Notification(title, {
          body,
          tag: "ghisa-rest-complete",
          icon: "/icons/icon-192.png",
        });
      } catch {
        // ignore iOS/Safari constructor restrictions when SW is required
      }
    }
  }, delayMs);
}

/**
 * Keeps the screen awake during an active workout using Screen Wake Lock API,
 * automatically re-acquiring the lock when returning from background.
 */
export function useWakeLock(enabled: boolean): void {
  const sentinelRef = useRef<WakeLockSentinel | null>(null);

  useEffect(() => {
    if (!enabled || typeof navigator === "undefined" || !("wakeLock" in navigator)) {
      return;
    }

    let cancelled = false;

    const acquire = async () => {
      if (cancelled || document.visibilityState !== "visible") return;
      try {
        const wl = await navigator.wakeLock.request("screen");
        if (cancelled) {
          wl.release().catch(() => {});
          return;
        }
        sentinelRef.current = wl;
        wl.addEventListener("release", () => {
          if (sentinelRef.current === wl) sentinelRef.current = null;
        });
      } catch {
        // Wake Lock may be denied by battery saver or unsupported browser
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        acquire();
      }
    };

    acquire();
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (sentinelRef.current) {
        sentinelRef.current.release().catch(() => {});
        sentinelRef.current = null;
      }
    };
  }, [enabled]);
}
