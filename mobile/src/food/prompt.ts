import { FOOD_HEADER } from "./parseFood";
import type { FoodSource } from "./meals";

/** Copied before a chat opens; the user adds a photo and sends it */
export const FOOD_PROMPT = `I'm logging food in my training app. Look at the photo I'm sending and estimate what it is and its nutrition. If there are several foods, add them up into one meal.

Answer with only these 3 lines, as plain text, nothing before or after:
${FOOD_HEADER}
<short description of the food>
kcal <number> | protein <grams> | carbs <grams> | fat <grams>`;

export type FoodChat = { source: Exclude<FoodSource, "manual">; name: string; url: string };

/** https links: where the app is installed the OS hands them to it, else they open in the browser */
export const FOOD_CHATS: FoodChat[] = [
  { source: "chatgpt", name: "ChatGPT", url: "https://chatgpt.com/" },
  { source: "gemini", name: "Gemini", url: "https://gemini.google.com/app" },
  { source: "claude", name: "Claude", url: "https://claude.ai/new" },
];
