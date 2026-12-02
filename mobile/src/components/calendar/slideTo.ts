import { Easing, SharedValue, withTiming } from "react-native-reanimated";

/**
 * Slides a pager (week or month) to page `target`. Only the pages next to the current one are
 * mounted, so a jump of more than one page first moves the track to the page beside the target
 * and slides the last step, instead of sliding past blank pages.
 */
export const slideTo = (
  index: SharedValue<number>,
  offset: SharedValue<number>,
  target: number,
  width: number,
  reduceMotion: boolean
) => {
  const from = index.value;
  index.value = target;
  if (Math.abs(target - from) > 1) offset.value = -(target - Math.sign(target - from)) * width;
  offset.value = withTiming(-target * width, {
    duration: reduceMotion ? 0 : 250,
    easing: Easing.out(Easing.cubic),
  });
};

/** Lets the header (arrows, today) move a pager */
export interface PagerHandle {
  goTo: (target: number) => void;
}
