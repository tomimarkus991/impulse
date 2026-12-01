import { randomUUID } from "expo-crypto";

/** Id for every new-style table row. UUIDs survive restores, imports and other devices. */
export const newId = () => randomUUID();
