import { loadData, Skia, type SkImage } from "@shopify/react-native-skia";
import { useEffect, useState } from "react";
import type { ImageSourcePropType } from "react-native";

/** Decoded badge art, shared by every card showing it (each PNG is 1024², ~4 MB decoded). */
const cache = new Map<unknown, SkImage>();
const pending = new Map<unknown, Promise<SkImage | null>>();

/** A cut-out or scene as a Skia image, decoded once per source; null while loading or without one. */
export const useBadgeImage = (source: ImageSourcePropType | null) => {
  const [image, setImage] = useState<SkImage | null>(() =>
    source ? (cache.get(source) ?? null) : null
  );
  useEffect(() => {
    if (!source) return setImage(null);
    const hit = cache.get(source);
    if (hit) return setImage(hit);
    let live = true;
    let load = pending.get(source);
    if (!load) {
      load = loadData(source as never, d => Skia.Image.MakeImageFromEncoded(d));
      pending.set(source, load);
    }
    load
      .then(img => {
        pending.delete(source);
        if (img) cache.set(source, img);
        if (live) setImage(img);
      })
      .catch(e => {
        // Try again on the next card that shows it
        pending.delete(source);
        console.warn("Badge art failed to load", e);
      });
    return () => {
      live = false;
    };
  }, [source]);
  return image;
};
