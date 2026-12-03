import { useEffect, useState } from "react";
import { Directory, File, Paths } from "expo-file-system";
import { libraryPhotoSource } from "./seed/library";

const BASE = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises";
/** Start and end of the movement */
const FRAMES = [0, 1] as const;

// The cache folder: the phone may clear it, and the photos then download again
const photoDir = () => new Directory(Paths.cache, "library-photos");
const fileOf = (source: string, frame: number) => new File(photoDir(), `${source}-${frame}.jpg`);

/** One download per photo, however many cards ask for it at once */
const downloading = new Map<string, Promise<string>>();

const download = (source: string, frame: number) => {
  const key = `${source}-${frame}`;
  let pending = downloading.get(key);
  if (!pending) {
    pending = (async () => {
      // The other photo of a pair whose download failed halfway
      const existing = fileOf(source, frame);
      if (existing.exists) return existing.uri;
      const dir = photoDir();
      if (!dir.exists) dir.create({ intermediates: true });
      const file = await File.downloadFileAsync(
        `${BASE}/${source}/${frame}.jpg`,
        fileOf(source, frame)
      );
      return file.uri;
    })().finally(() => downloading.delete(key));
    downloading.set(key, pending);
  }
  return pending;
};

const cachedUris = (source: string) => {
  const files = FRAMES.map(f => fileOf(source, f));
  return files.every(f => f.exists) ? files.map(f => f.uri) : null;
};

/**
 * The library exercise's start and end photos as local file URIs: straight from the cache, or
 * after downloading them the first time they're shown. Null while downloading, offline, or for an
 * exercise without them.
 */
export const useLibraryPhotos = (exerciseId: string) => {
  const source = libraryPhotoSource(exerciseId);
  const [uris, setUris] = useState(() => (source ? cachedUris(source) : null));
  useEffect(() => {
    if (!source) return setUris(null);
    const cached = cachedUris(source);
    setUris(cached);
    if (cached) return;
    let live = true;
    Promise.all(FRAMES.map(f => download(source, f)))
      .then(got => live && setUris(got))
      // Offline or gone: the coloured letter stays, and the next showing tries again
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [source]);
  return uris;
};
