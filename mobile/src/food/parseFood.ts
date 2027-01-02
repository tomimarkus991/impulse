import type { Macros } from "./meals";

/** The first line the prompt asks for, so the answer is easy to find */
export const FOOD_HEADER = "IMPULSE FOOD";

export type ParsedMeal = Macros & { description: string };

export type FoodParse = { ok: true; meal: ParsedMeal } | { ok: false; error: string };

type Key = keyof Macros;

/** Each number's names, longest first so "carbohydrates" wins over "carbs" */
const NAMES: Record<Key, string> = {
  kcal: "kcal|kilocalories|calories|cal|energy",
  protein: "proteins|protein",
  carbs: "carbohydrates|carbs|carb",
  fat: "fats|fat",
};
const ORDER: Key[] = ["kcal", "protein", "carbs", "fat"];

// A number with a dot or comma: "1,250" is a thousand, "12,5" a decimal
const NUM = String.raw`(\d+(?:[.,]\d+)?)`;
const UNIT = String.raw`\s*(?:kcal|g|grams?)?`;

const toNumber = (raw: string) =>
  Number(/^\d{1,3},\d{3}$/.test(raw) ? raw.replace(",", "") : raw.replace(",", "."));

/** The number after its name ("protein: 30 g"), else before it ("30 g protein") */
const findNumber = (text: string, key: Key): number | null => {
  const after = new RegExp(String.raw`\b(?:${NAMES[key]})\b\s*[:=\-]?\s*~?${NUM}`, "i").exec(text);
  if (after) return toNumber(after[1]);
  const before = new RegExp(String.raw`${NUM}${UNIT}\s+(?:of\s+)?(?:${NAMES[key]})\b`, "i").exec(
    text
  );
  return before ? toNumber(before[1]) : null;
};

/** Markdown a chat adds: bold, italics, code ticks, headings and list marks */
const plain = (line: string) =>
  line
    .replace(/[*_`]/g, "")
    .replace(/^\s*(?:#+|[-•>])\s*/, "")
    .trim();

const hasNumberName = (line: string) =>
  ORDER.some(k => new RegExp(String.raw`\b(?:${NAMES[k]})\b`, "i").test(line) && /\d/.test(line));

// "Here you go:", "Sure! Here's your meal:" and the like
const isPreamble = (line: string) =>
  /:$/.test(line) || /^(here|sure|okay|ok|of course|certainly|great|absolutely)\b/i.test(line);

const join = (names: string[]) =>
  names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`;

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Reads a chat's answer to the food prompt: a description and kcal, protein, carbs and fat. Forgiving
 * of what chats add around it (code fences, bold, a "Here you go" line, g units, commas) and of the
 * lines' order; the header line may be missing. Fails with a short reason when numbers are missing.
 */
export const parseFoodAnswer = (text: string): FoodParse => {
  const lines = text
    .split(/\r?\n/)
    .filter(l => !/^\s*```/.test(l))
    .map(plain)
    .filter(Boolean);
  if (!lines.length) return { ok: false, error: "Nothing pasted yet." };

  const body = lines.join("\n");
  const found = Object.fromEntries(ORDER.map(k => [k, findNumber(body, k)])) as Record<
    Key,
    number | null
  >;
  const missing = ORDER.filter(k => found[k] == null);
  if (missing.length) return { ok: false, error: `The answer has no ${join(missing)}.` };

  // The line after the header, else the first line that isn't numbers or a preamble
  const headerAt = lines.findIndex(l => l.toUpperCase() === FOOD_HEADER);
  const candidates = headerAt >= 0 ? lines.slice(headerAt + 1) : lines;
  const line = candidates.find(
    l => l.toUpperCase() !== FOOD_HEADER && !hasNumberName(l) && !isPreamble(l)
  );
  const description = line?.replace(/^(description|meal|food)\s*:\s*/i, "").trim() || "Meal";

  return {
    ok: true,
    meal: {
      description,
      kcal: Math.round(found.kcal!),
      protein: round1(found.protein!),
      carbs: round1(found.carbs!),
      fat: round1(found.fat!),
    },
  };
};
