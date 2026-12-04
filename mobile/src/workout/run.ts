import type { SegmentDraft } from "./types";

/** "5.2" from 5200 m: up to two decimals, no trailing zeros. */
export const formatKm = (distanceM: number) => `${Math.round(distanceM / 10) / 100}`;

/** "26:10", or "1:05:00" past an hour. */
export const formatRunTime = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
};

/** Average speed in km/h to one decimal, or null without both distance and time. */
export const speedKmh = (distanceM: number | null | undefined, seconds: number | null) =>
  distanceM && seconds ? Math.round((distanceM / seconds) * 36) / 10 : null;

/** Average pace, "5:02 /km", or null without both distance and time. */
export const formatPace = (distanceM: number | null | undefined, seconds: number | null) => {
  if (!distanceM || !seconds) return null;
  const perKm = Math.round(seconds / (distanceM / 1000));
  return `${Math.floor(perKm / 60)}:${String(perKm % 60).padStart(2, "0")} /km`;
};

/** A logged run: "5.2 km · 26:10 · 11.9 km/h · 148 bpm"; parts that are missing are left out. */
export const formatRun = (s: Pick<SegmentDraft, "seconds" | "distanceM" | "avgHr">) => {
  const speed = speedKmh(s.distanceM, s.seconds);
  const parts = [
    s.distanceM ? `${formatKm(s.distanceM)} km` : null,
    s.seconds ? formatRunTime(s.seconds) : null,
    speed != null ? `${speed} km/h` : null,
    s.avgHr ? `${s.avgHr} bpm` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "—";
};

/** A run as a set: one segment with its distance, time and heart rate. */
export const runDraft = (
  distanceM: number | null,
  seconds: number | null,
  avgHr: number | null
) => ({
  warmup: false,
  segments: [
    {
      kind: "full" as const,
      side: "both" as const,
      reps: null,
      seconds,
      loadKg: null,
      bands: [],
      distanceM,
      avgHr,
    },
  ],
});
