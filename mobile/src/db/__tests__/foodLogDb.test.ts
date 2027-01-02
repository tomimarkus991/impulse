import { describe, expect, it, jest } from "@jest/globals";
import { loadDayFood, saveFood, updateFood } from "../foodLog";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

describe("updateFood", () => {
  it("changes the name, numbers and meal but keeps the time and source", () => {
    const at = new Date(2027, 0, 2, 12, 30);
    const id = saveFood({
      at,
      meal: "lunch",
      description: "Chicken and rice",
      kcal: 640,
      protein: 45,
      carbs: 70,
      fat: 18,
      source: "chatgpt",
    });

    updateFood(id, {
      meal: "dinner",
      description: "Chicken, rice and salad",
      kcal: 700,
      protein: 48,
      carbs: 72,
      fat: 20,
    });

    const [row] = loadDayFood(at);
    expect(row).toMatchObject({
      id,
      meal: "dinner",
      description: "Chicken, rice and salad",
      kcal: 700,
      protein: 48,
      carbs: 72,
      fat: 20,
      source: "chatgpt",
      at: at.toISOString(),
    });
  });
});
