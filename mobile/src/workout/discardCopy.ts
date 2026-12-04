/**
 * What discarding deletes, in plain words: nothing logged reads as a cancel, not a loss.
 * `hint` is the short line under the action in the workout's menu.
 */
export const discardCopy = (setCount: number) =>
  setCount === 0
    ? {
        title: "Cancel this workout?",
        body: "Nothing is logged yet. The calendar event stays, so you can start it again later.",
        action: "Cancel workout",
        hint: "Nothing logged yet. Start again any time.",
      }
    : {
        title: "Discard this workout?",
        body: `The ${setCount} ${setCount === 1 ? "set" : "sets"} you logged ${setCount === 1 ? "is" : "are"} deleted. The calendar event stays, so you can start it again later.`,
        action: "Discard workout",
        hint: "Deletes this workout and its sets. The calendar event stays.",
      };
