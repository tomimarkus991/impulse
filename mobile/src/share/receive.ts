import { ApiError, NetworkError } from "../api/client";
import type { Section, SelectTemplateItem } from "../db/types";
import { SECTION_LABEL, SECTIONS, STRENGTH_LABEL } from "../workout/labels";
import { type ShareBand, ShareError } from "./share";

// The API's code alphabet (ShareService): lowercase letters and digits without 0 o 1 l i
const CODE = /(?:^|[/\s])([a-hjkmnp-z2-9]{12})(?=$|[\s/?#])/;

/** The share code in a typed code, a pasted link or a whole pasted message; null when none. */
export const codeFromInput = (text: string): string | null => {
  const lower = text.toLowerCase().trim();
  const typed = lower.replace(/[\s-]/g, "");
  if (/^[a-hjkmnp-z2-9]{12}$/.test(typed)) return typed;
  return CODE.exec(lower)?.[1] ?? null;
};

export type ReceiveFailure = {
  title: string;
  body: string;
  retry: boolean;
  /** An app icon name (components/ui/Icon) */
  icon: "unlink" | "cloud" | "warning";
};

/** What the Add shared workout screen says when the workout can't be shown. */
export const receiveFailure = (error: unknown): ReceiveFailure => {
  if (error instanceof ApiError && error.status === 404)
    return {
      icon: "unlink",
      title: "This link doesn't work",
      body: "The workout may have been removed, or the code has a typo. Ask the sender for a new link.",
      retry: false,
    };
  if (error instanceof NetworkError)
    return {
      icon: "cloud",
      title: "You're offline",
      body: "Connect to the internet to see this workout.",
      retry: true,
    };
  if (error instanceof ShareError)
    return /newer Impulse/.test(error.message)
      ? {
          icon: "warning",
          title: "Update Impulse to add this workout",
          body: "It was sent from a newer version of the app.",
          retry: false,
        }
      : {
          icon: "warning",
          title: "This workout can't be added",
          body: `Something in it is broken (${error.message}). Ask the sender to send it again.`,
          retry: false,
        };
  return {
    icon: "warning",
    title: "Couldn't load the workout",
    body: "Something went wrong on the server. Try again in a moment.",
    retry: true,
  };
};

/** The planned rows by section, in the app's section order, as the preset screen shows them. */
export const previewSections = (items: SelectTemplateItem[]) =>
  SECTIONS.map(section => ({
    section,
    label: SECTION_LABEL[section],
    items: items
      .filter(i => (i.section as Section) === section)
      .sort((a, b) => a.position - b.position),
  })).filter(s => s.items.length > 0);

/** The note under the preview when some planned bands have no band of the same strength here. */
export const unmatchedNote = (bands: ShareBand[]) => {
  if (!bands.length) return null;
  const like = bands
    .map(
      b =>
        `${(STRENGTH_LABEL[b.strength as keyof typeof STRENGTH_LABEL] ?? b.strength).toLowerCase()} band like ${b.name}`
    )
    .join(", or ");
  return `You have no ${like}. Those sets start from your last bands; pick one when you train.`;
};
