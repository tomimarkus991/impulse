import type { SetDraft } from "./types";

/** A set editor's draft as text, taken when it opens, to tell later whether anything changed. */
export const draftSnapshot = (draft: SetDraft) => JSON.stringify(draft);

/** True when the draft no longer matches the snapshot taken on opening (style tags included). */
export const isChanged = (start: string, now: SetDraft) => draftSnapshot(now) !== start;
