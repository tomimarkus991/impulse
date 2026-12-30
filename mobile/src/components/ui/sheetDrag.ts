/**
 * Whether the sheet follows a downward drag. A drag that starts on a scrolled list scrolls it back
 * to the top first; one that starts on the handle or header can't scroll anything, so it pulls the
 * sheet at once. `innerY` is a sum of float offsets; half a pixel absorbs rounding.
 */
export const sheetFollows = ({
  fromList,
  scrollY,
  innerY,
}: {
  fromList: boolean;
  scrollY: number;
  innerY: number;
}) => {
  "worklet";
  return !fromList || (scrollY <= 0 && innerY <= 0.5);
};

/**
 * Whether the sheet's content moved between two scroll events: a coach mark drawn over the sheet
 * no longer points at its target then. Half a pixel absorbs float rounding.
 */
export const scrollMoved = (prevY: number, y: number) => {
  "worklet";
  return Math.abs(y - prevY) > 0.5;
};
