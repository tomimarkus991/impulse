import { useEffect, useState } from "react";

/** A Sheet's or a full-screen Modal's slide-in, with room to spare */
export const SLIDE_IN_MS = 450;

/**
 * False until `ms` after the caller mounts. A coach mark in a Modal waits for its slide-in, so
 * its target isn't measured mid-slide (roadmap 9 ②, Hosts).
 */
export const useAfter = (ms: number) => {
  const [done, setDone] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setDone(true), ms);
    return () => clearTimeout(t);
  }, [ms]);
  return done;
};
