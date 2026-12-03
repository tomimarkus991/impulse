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
