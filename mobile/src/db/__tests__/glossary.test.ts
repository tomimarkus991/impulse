import { describe, expect, it } from "@jest/globals";
import { glossaryTerm, splitTerms, type Glossary } from "../glossary";

const G: Glossary = {
  "Hollow body": { definition: "A shallow banana shape.", variants: ["hollow"] },
  "False grip": { definition: "Wrist over the bar.", variants: [] },
  Lats: { definition: "Back muscles.", variants: ["lat"] },
};

const parts = (text: string, seen = new Set<string>()) =>
  splitTerms(text, seen, G)
    .map(p => (p.term ? `[${p.text}|${p.term}]` : p.text))
    .join("");

describe("splitTerms", () => {
  it("marks a term in the text, keeping its own spelling", () => {
    expect(parts("Hold a hollow body, then squeeze the lats.")).toBe(
      "Hold a [hollow body|Hollow body], then squeeze the [lats|Lats]."
    );
  });
  it("matches a variant to its term, preferring the longest match", () => {
    expect(parts("Stay hollow.")).toBe("Stay [hollow|Hollow body].");
    expect(parts("One lat at a time")).toBe("One [lat|Lats] at a time");
  });
  it("reads a hyphen as a space", () => {
    expect(parts("Full-body and hollow-body control")).toBe(
      "Full-body and [hollow-body|Hollow body] control"
    );
  });
  it("only matches whole words", () => {
    expect(parts("Relatively flat")).toBe("Relatively flat");
  });
  it("marks each term once across the lines that share a seen set", () => {
    const seen = new Set<string>();
    expect(parts("Use a false grip.", seen)).toBe("Use a [false grip|False grip].");
    expect(parts("Keep the false grip and the lats tight.", seen)).toBe(
      "Keep the false grip and the [lats|Lats] tight."
    );
  });
});

describe("glossaryTerm", () => {
  it("finds an entry by name", () => {
    expect(glossaryTerm("Lats", G)?.definition).toBe("Back muscles.");
    expect(glossaryTerm("Nope", G)).toBeNull();
  });
});
