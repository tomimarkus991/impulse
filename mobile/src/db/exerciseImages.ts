import { eq } from "drizzle-orm";
import { Directory, File, Paths } from "expo-file-system";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { photoType } from "../utils/photoType";
import { exercisesTable } from "./schema";
import type { SelectExercise } from "./types";

const imageDir = () => new Directory(Paths.document, "exercise-images");

/**
 * The photo's file URI, or null. Only the file name is stored, because the documents path can
 * change between app updates on iOS. A restored backup from another phone names a file this
 * phone doesn't have, so a missing file counts as no photo.
 */
export const exerciseImageUri = (exercise: Pick<SelectExercise, "image">) => {
  if (!exercise.image) return null;
  const file = new File(imageDir(), exercise.image);
  return file.exists ? file.uri : null;
};

const deleteFile = (name: string | null) => {
  if (!name) return;
  const file = new File(imageDir(), name);
  if (file.exists) file.delete();
};

const MAX_PHOTO_BYTES = 10_000_000;

/**
 * Lets the user pick a photo and copies it into the images folder. Returns the file name, or null
 * when nothing was picked. Nothing is written to the database. The name starts with `new-`, not
 * the exercise id: nothing reads that prefix, and the file never syncs (it stays on the phone).
 */
export const pickImageFile = async () => {
  // Loaded on use: a dev build made before expo-image-picker was added has no native module,
  // and a top-level import would crash every screen that shows the picker
  const ImagePicker = await import("expo-image-picker");
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [4, 3],
    quality: 0.8,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  const picked = new File(asset.uri);
  const ext = photoType(asset.mimeType, asset.uri);
  if (!ext) throw new Error("Only JPG and PNG photos can be added.");
  const bytes = asset.fileSize ?? picked.size ?? 0;
  if (bytes > MAX_PHOTO_BYTES)
    throw new Error(`That photo is ${Math.round(bytes / 1e6)} MB. Photos can be up to 10 MB.`);

  const dir = imageDir();
  if (!dir.exists) dir.create({ intermediates: true });
  // A new name per pick, so cached images of the old photo don't stick around
  const name = `new-${Date.now()}.${ext}`;
  picked.copy(new File(dir, name));
  return name;
};

/** Deletes a copied photo that was never saved to an exercise */
export const deleteImageFile = (name: string | null) => deleteFile(name);

/** Lets the user pick a photo and saves it to an exercise that already exists. */
export const pickExerciseImage = async (exercise: Pick<SelectExercise, "id" | "image">) => {
  const name = await pickImageFile();
  if (!name) return null;
  await db.update(exercisesTable).set({ image: name }).where(eq(exercisesTable.id, exercise.id));
  deleteFile(exercise.image);
  markDataChanged();
  return name;
};

export const removeExerciseImage = async (exercise: Pick<SelectExercise, "id" | "image">) => {
  await db.update(exercisesTable).set({ image: null }).where(eq(exercisesTable.id, exercise.id));
  deleteFile(exercise.image);
  markDataChanged();
};
