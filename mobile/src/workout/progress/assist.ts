import type { BandUse } from "../../db/types";
import type { SegmentDraft } from "../types";
import type { BandInfo, SetValues } from "./types";

const LEVEL: Record<string, number> = { light: 1, medium: 2, heavy: 3, extra_heavy: 4 };

/**
 * A band's assistance: its assistKg. Without one, its strength level 1–4 as hundredths, so it
 * ranks below every band rated in kg (bands are rated from 1 kg up). Several bands add up.
 */
export const bandAssist = (uses: BandUse[], bands: Map<string, BandInfo>): number | null => {
  if (!uses.length) return null;
  return uses.reduce((sum, u) => {
    const b = bands.get(u.equipmentId);
    const own = b?.assistKg ?? (LEVEL[b?.strength ?? ""] ?? 1) / 100;
    return Math.round((sum + own) * 100) / 100;
  }, 0);
};

const max = (xs: (number | null)[]) => {
  const n = xs.filter((x): x is number => x != null);
  return n.length ? Math.max(...n) : null;
};
const did = (s: SegmentDraft) => (s.reps ?? 0) >= 1 || (s.seconds ?? 0) >= 1;
const plain = (s: SegmentDraft) => !s.bands.length && !((s.loadKg ?? 0) > 0);

/** One side's values from its full segments. */
const sideValues = (segs: SegmentDraft[], bands: Map<string, BandInfo>) => {
  const banded = segs.filter(s => s.bands.length && did(s));
  const assists = banded.map(s => ({ s, a: bandAssist(s.bands, bands)! }));
  const least = assists.sort((x, y) => x.a - y.a)[0];
  return {
    kg: max(segs.filter(s => (s.loadKg ?? 0) > 0 && did(s)).map(s => s.loadKg)),
    reps: max(segs.filter(plain).map(s => (s.reps ?? 0) >= 1 ? s.reps : null)),
    seconds: max(segs.filter(plain).map(s => (s.seconds ?? 0) >= 1 ? s.seconds : null)),
    assist: least?.a ?? null,
    bandIds: least ? least.s.bands.map(b => b.equipmentId) : [],
    anyReps: max(segs.map(s => s.reps)),
    anySeconds: max(segs.map(s => s.seconds)),
  };
};

/**
 * A set's values (spec 2.1): only full segments count, each value is the best segment's, and a
 * per-side set counts its weaker side. A side with nothing makes that value null.
 */
export const setValues = (segments: SegmentDraft[], bands: Map<string, BandInfo>): SetValues => {
  const full = segments.filter(s => s.kind === "full");
  const perSide = full.some(s => s.side !== "both");
  const noBandOn = (segs: SegmentDraft[]) => segs.some(s => !s.bands.length && did(s));
  const flags = {
    // Per side: no band only when both sides have a no-band segment; banded when either has a band
    noBand: perSide
      ? noBandOn(full.filter(s => s.side !== "right")) && noBandOn(full.filter(s => s.side !== "left"))
      : noBandOn(full),
    banded: full.some(s => s.bands.length > 0 && did(s)),
  };
  if (!perSide) return { ...sideValues(full, bands), ...flags };

  const left = sideValues(full.filter(s => s.side !== "right"), bands);
  const right = sideValues(full.filter(s => s.side !== "left"), bands);
  const weaker = (a: number | null, b: number | null) => (a == null || b == null ? null : Math.min(a, b));
  const heavier = (a: number | null, b: number | null) => (a == null || b == null ? null : Math.max(a, b));
  return {
    kg: weaker(left.kg, right.kg),
    reps: weaker(left.reps, right.reps),
    seconds: weaker(left.seconds, right.seconds),
    assist: heavier(left.assist, right.assist),
    bandIds: (left.assist ?? 0) >= (right.assist ?? 0) ? left.bandIds : right.bandIds,
    anyReps: weaker(left.anyReps, right.anyReps),
    anySeconds: weaker(left.anySeconds, right.anySeconds),
    ...flags,
  };
};
