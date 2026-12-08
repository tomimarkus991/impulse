import { useEffect, useState } from "react";
import { Directory, File, Paths } from "expo-file-system";
import { libraryPhotos, photoCredit, type LibraryPhoto } from "./seed/library";

// The cache folder: the phone may clear it, and the photos then download again
const photoDir = () => new Directory(Paths.cache, "library-photos");

/**
 * The cached file of a photo. free-exercise-db's keep their old names ("Dips-0.jpg"), so photos
 * cached before wger came along still count.
 */
const fileOf = (photo: LibraryPhoto) => {
  const fedb = photo.url.match(/\/exercises\/([^/]+)\/(\d+)\.jpg$/);
  const name = fedb ? `${fedb[1]}-${fedb[2]}.jpg` : `${photo.source}-${photo.url.split("/").pop()}`;
  return new File(photoDir(), name);
};

/** One download per photo, however many cards ask for it at once */
const downloading = new Map<string, Promise<string>>();

const download = (photo: LibraryPhoto) => {
  let pending = downloading.get(photo.url);
  if (!pending) {
    pending = (async () => {
      // A photo of a set whose download failed halfway
      const existing = fileOf(photo);
      if (existing.exists) return existing.uri;
      const dir = photoDir();
      if (!dir.exists) dir.create({ intermediates: true });
      const file = await File.downloadFileAsync(photo.url, fileOf(photo));
      return file.uri;
    })().finally(() => downloading.delete(photo.url));
    downloading.set(photo.url, pending);
  }
  return pending;
};

const cachedUris = (photos: LibraryPhoto[]) => {
  if (!photos.length) return null;
  const files = photos.map(fileOf);
  return files.every(f => f.exists) ? files.map(f => f.uri) : null;
};

/**
 * The library exercise's photos as local file URIs, in order (free-exercise-db's start and end, or
 * however many wger has), straight from the cache or after downloading them the first time
 * they're shown, with the credit they need (null for public-domain ones). Null while downloading,
 * offline, or for an exercise without photos.
 */
export const useLibraryPhotos = (exerciseId: string) => {
  const photos = libraryPhotos(exerciseId);
  const [uris, setUris] = useState(() => cachedUris(photos));
  useEffect(() => {
    if (!photos.length) return setUris(null);
    const cached = cachedUris(photos);
    setUris(cached);
    if (cached) return;
    let live = true;
    Promise.all(photos.map(download))
      .then(got => live && setUris(got))
      // Offline or gone: the coloured letter stays, and the next showing tries again
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [exerciseId]);
  return uris
    ? { uris, credit: photoCredit(photos), credited: photos.filter(p => p.source === "wger") }
    : null;
};
