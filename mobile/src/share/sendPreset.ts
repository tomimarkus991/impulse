import { Share } from "react-native";
import { apiFetch } from "../api/client";
import { getSession } from "../api/session";
import { loadEquipment } from "../db/equipment";
import { loadExercises } from "../db/exercises";
import { loadTemplate } from "../db/templates";
import type { SelectPreset } from "../db/types";
import { shareMessage } from "./sendText";
import { buildShareSnapshot } from "./share";

/** Stores a snapshot of the preset on the API and opens the share sheet with its link. */
export const sendPreset = async (preset: SelectPreset) => {
  const [items, exercises, equipment] = await Promise.all([
    loadTemplate(preset.id),
    loadExercises(),
    loadEquipment(),
  ]);
  const { url } = await apiFetch<{ code: string; url: string }>("/shares", {
    method: "POST",
    body: buildShareSnapshot(preset, items, exercises, equipment),
  });
  await Share.share({ message: shareMessage(preset.title, getSession()?.user.name ?? null, url) });
};
