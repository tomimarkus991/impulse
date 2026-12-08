import seed from "./seed/glossary.json";

/** A word in the how-to text a beginner may not know, with the other spellings it goes by */
export type GlossaryEntry = {
  definition: string;
  variants: string[];
  /** A library exercise that teaches it, by id */
  exercise?: string;
};
export type Glossary = Record<string, GlossaryEntry>;

export const GLOSSARY: Glossary = seed;

/** A piece of a line: plain text, or a word the glossary explains (`term` names its entry) */
export type TermPart = { text: string; term?: string };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// "hollow body" and "hollow-body" are one spelling
const key = (s: string) => s.toLowerCase().replace(/[\s-]+/g, " ");

// One regex per glossary: every spelling, longest first so "hollow body" wins over "hollow"
const matchers = new WeakMap<Glossary, { re: RegExp; termOf: Map<string, string> }>();
const matcherOf = (glossary: Glossary) => {
  const hit = matchers.get(glossary);
  if (hit) return hit;
  const termOf = new Map<string, string>();
  for (const [term, { variants }] of Object.entries(glossary))
    for (const spelling of [term, ...variants]) termOf.set(key(spelling), term);
  const spellings = [...termOf.keys()]
    .sort((a, b) => b.length - a.length)
    .map(s => escape(s).replace(/ /g, "[\\s-]+"));
  const re = new RegExp(`\\b(${spellings.join("|")})\\b`, "gi");
  const made = { re, termOf };
  matchers.set(glossary, made);
  return made;
};

/**
 * Splits a line into plain text and glossary words. A term is marked only the first time it
 * shows up: `seen` carries the terms already marked, so pass one set across an exercise's lines.
 */
export const splitTerms = (
  text: string,
  seen: Set<string>,
  glossary: Glossary = GLOSSARY
): TermPart[] => {
  if (Object.keys(glossary).length === 0) return [{ text }];
  const { re, termOf } = matcherOf(glossary);
  const parts: TermPart[] = [];
  let plain = "";
  let at = 0;
  for (const m of text.matchAll(re)) {
    const term = termOf.get(key(m[0]))!;
    if (seen.has(term)) continue;
    seen.add(term);
    plain += text.slice(at, m.index);
    if (plain) parts.push({ text: plain });
    plain = "";
    parts.push({ text: m[0], term });
    at = m.index! + m[0].length;
  }
  plain += text.slice(at);
  if (plain) parts.push({ text: plain });
  return parts;
};

export const glossaryTerm = (term: string, glossary: Glossary = GLOSSARY) => glossary[term] ?? null;
