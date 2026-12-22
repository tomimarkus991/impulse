import { format } from "date-fns";
import React from "react";
import { View } from "react-native";
import { P } from "../P";
import type { SettingsGridData } from "../../workout/progress/settingsGrid";

const LABEL_W = 64;
const GAP = 6;
const MAX_CELL = 56;
const EMPTY = "#3a3a39";
const YELLOW = "#FFD60A";
/** The primary blue (#0A84FF) as rgb, so a faded cell keeps its text opaque */
const BLUE = "10, 132, 255";

/**
 * Spec 26's grid for an exercise with 2 list settings: the first setting's options as rows
 * (easiest at the top), the second's as columns. A reached cell is blue, fainter the longer ago it
 * was last done; the best cell has a yellow border and its reps or seconds.
 */
export const SettingsGrid = ({ grid, width }: { grid: SettingsGridData; width: number }) => {
  if (width <= 0) return null;
  const n = grid.cols.length;
  const cell = Math.max(
    24,
    Math.min(MAX_CELL, Math.floor((width - LABEL_W - GAP * n) / Math.max(n, 1)))
  );

  // Oldest reached cell at 0.35, newest at 1
  const order = [...grid.cells].sort((a, b) => a.lastAt.localeCompare(b.lastAt));
  const opacity = new Map(
    order.map((c, i) => [
      `${c.row}:${c.col}`,
      order.length === 1 ? 1 : 0.35 + (0.65 * i) / (order.length - 1),
    ])
  );
  const byKey = new Map(grid.cells.map(c => [`${c.row}:${c.col}`, c]));

  return (
    <View style={{ gap: GAP }}>
      <View className="flex-row" style={{ gap: GAP, paddingLeft: LABEL_W + GAP }}>
        {grid.cols.map(name => (
          <P
            key={name}
            className="text-[11px] text-[#8e8e93] text-center"
            style={{ width: cell }}
            numberOfLines={1}
          >
            {name}
          </P>
        ))}
      </View>
      {grid.rows.map((rowName, row) => (
        <View key={rowName} className="flex-row items-center" style={{ gap: GAP }}>
          <P className="text-[12px] text-[#8e8e93]" style={{ width: LABEL_W }} numberOfLines={1}>
            {rowName}
          </P>
          {grid.cols.map((colName, col) => {
            const key = `${row}:${col}`;
            const c = byKey.get(key);
            const isBest = grid.best?.row === row && grid.best?.col === col;
            const label =
              `${rowName}, ${colName}: ` +
              (c
                ? `done ${c.count} ${c.count === 1 ? "time" : "times"}, last ${format(new Date(c.lastAt), "d MMM")}`
                : "not done") +
              (isBest && grid.best ? `, best ${grid.best.text}` : "");
            return (
              <View
                key={colName}
                accessible
                accessibilityLabel={label}
                className="rounded-lg items-center justify-center"
                style={{
                  width: cell,
                  height: cell,
                  backgroundColor: c ? `rgba(${BLUE}, ${opacity.get(key)})` : EMPTY,
                  borderWidth: isBest ? 2 : 0,
                  borderColor: YELLOW,
                }}
              >
                {isBest && grid.best && (
                  <P
                    className="text-[11px] text-center"
                    fontFamily="Rubik-SemiBold"
                    numberOfLines={2}
                  >
                    {grid.best.text}
                  </P>
                )}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
};
