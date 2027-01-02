import { describe, expect, it } from "@jest/globals";
import { parseFoodAnswer } from "../parseFood";

const ok = (text: string) => {
  const r = parseFoodAnswer(text);
  if (!r.ok) throw new Error(`expected a meal, got: ${r.error}`);
  return r.meal;
};

describe("parseFoodAnswer", () => {
  it("reads the asked-for format", () => {
    expect(
      ok("IMPULSE FOOD\nChicken, rice and salad\nkcal 640 | protein 45 | carbs 70 | fat 18")
    ).toEqual({
      description: "Chicken, rice and salad",
      kcal: 640,
      protein: 45,
      carbs: 70,
      fat: 18,
    });
  });

  it("reads it inside a markdown code fence", () => {
    const m = ok(
      "```\nIMPULSE FOOD\nOatmeal with berries\nkcal 380 | protein 12 | carbs 62 | fat 8\n```"
    );
    expect(m.description).toBe("Oatmeal with berries");
    expect(m.kcal).toBe(380);
  });

  it("reads it inside a fence with a language", () => {
    expect(
      ok("```text\nIMPULSE FOOD\nToast\nkcal 200 | protein 6 | carbs 30 | fat 5\n```").fat
    ).toBe(5);
  });

  it("drops bold and other markdown", () => {
    const m = ok(
      "**IMPULSE FOOD**\n**Salmon bowl**\n**kcal** 720 | **protein** 40 | *carbs* 65 | `fat` 30"
    );
    expect(m).toEqual({ description: "Salmon bowl", kcal: 720, protein: 40, carbs: 65, fat: 30 });
  });

  it("skips a leading 'Here you go' line", () => {
    const m = ok(
      "Here you go:\n\nIMPULSE FOOD\nPasta carbonara\nkcal 850 | protein 32 | carbs 90 | fat 38"
    );
    expect(m.description).toBe("Pasta carbonara");
  });

  it("skips a leading 'Sure!' line when the header is missing", () => {
    const m = ok(
      "Sure! Here's your meal:\nBurger and fries\nkcal 1100 | protein 40 | carbs 100 | fat 55"
    );
    expect(m.description).toBe("Burger and fries");
    expect(m.kcal).toBe(1100);
  });

  it("accepts g units", () => {
    const m = ok("IMPULSE FOOD\nEggs\nkcal 300 | protein 20g | carbs 2 g | fat 22g");
    expect([m.protein, m.carbs, m.fat]).toEqual([20, 2, 22]);
  });

  it("accepts decimals with a dot or a comma", () => {
    const m = ok("IMPULSE FOOD\nYoghurt\nkcal 150.4 | protein 12,5 | carbs 9.2 | fat 4,25");
    expect(m).toMatchObject({ kcal: 150, protein: 12.5, carbs: 9.2, fat: 4.3 });
  });

  it("reads a comma as a thousands separator before three digits", () => {
    expect(ok("IMPULSE FOOD\nFeast\nkcal 1,250 | protein 60 | carbs 120 | fat 50").kcal).toBe(1250);
  });

  it("reads the lines in any order", () => {
    const m = ok("kcal 500 | protein 30 | carbs 50 | fat 20\nIMPULSE FOOD\nWrap");
    expect(m.description).toBe("Wrap");
    expect(m.kcal).toBe(500);
  });

  it("reads each number on its own line, with colons and longer names", () => {
    const m = ok(
      "IMPULSE FOOD\nSteak and potatoes\nCalories: 900\nProtein: 55 g\nCarbohydrates: 60 g\nFats: 45 g"
    );
    expect(m).toEqual({
      description: "Steak and potatoes",
      kcal: 900,
      protein: 55,
      carbs: 60,
      fat: 45,
    });
  });

  it("reads numbers written before their names", () => {
    const m = ok("Apple\n95 kcal, 0.5 g protein, 25 g carbs, 0.3 g fat");
    expect(m).toEqual({ description: "Apple", kcal: 95, protein: 0.5, carbs: 25, fat: 0.3 });
  });

  it("reads a missing header line", () => {
    expect(ok("Banana\nkcal 105 | protein 1 | carbs 27 | fat 0").description).toBe("Banana");
  });

  it("uses Meal when there is no description", () => {
    expect(ok("kcal 105 | protein 1 | carbs 27 | fat 0").description).toBe("Meal");
  });

  it("drops a Description: label", () => {
    expect(
      ok("IMPULSE FOOD\nDescription: Soup\nkcal 200 | protein 8 | carbs 20 | fat 9").description
    ).toBe("Soup");
  });

  it("is not fooled by a case change", () => {
    expect(ok("impulse food\nRice\nKCAL 200 | Protein 4 | CARBS 44 | Fat 1").carbs).toBe(44);
  });

  it("errors on empty text", () => {
    expect(parseFoodAnswer("  \n ")).toEqual({
      ok: false,
      error: "Nothing pasted yet.",
    });
  });

  it("errors with the names of missing numbers", () => {
    expect(parseFoodAnswer("IMPULSE FOOD\nSalad\nkcal 200 | protein 5")).toEqual({
      ok: false,
      error: "The answer has no carbs or fat.",
    });
  });

  it("errors when there are no numbers at all", () => {
    expect(parseFoodAnswer("I can't see a photo. Could you upload it again?")).toEqual({
      ok: false,
      error: "The answer has no kcal, protein, carbs or fat.",
    });
  });
});
