const pad = (n: number) => String(n).padStart(2, "0");

/** Workout clock: "0:42", "12:04", "1:02:09". Negative spans show as 0:00. */
export const formatClock = (ms: number) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
};
