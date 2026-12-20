import { Alert } from "react-native";
import { groupOverlaps } from "../../db/exerciseGroups";
import { groupOverlapText } from "../../workout/groupSelection";

/**
 * Before a group goes into routines: when some already have its exercises in its section, asks
 * whether those rows join the group ("Use the group's") or stay beside it ("Keep both"). With
 * nothing in common there is no prompt. Resolves the add's options, or null on Cancel.
 */
export const askGroupOverlap = (
  groupId: string,
  presetIds: number[]
): Promise<{ adopt: boolean } | null> => {
  const overlaps = groupOverlaps(groupId, presetIds);
  if (!overlaps.length) return Promise.resolve({ adopt: false });
  const { title, message } = groupOverlapText(overlaps);
  return new Promise(resolve =>
    Alert.alert(
      title,
      message,
      [
        { text: "Cancel", style: "cancel", onPress: () => resolve(null) },
        { text: "Keep both", onPress: () => resolve({ adopt: false }) },
        { text: "Use the group's", onPress: () => resolve({ adopt: true }) },
      ],
      // Android: a tap outside the dialog cancels
      { cancelable: true, onDismiss: () => resolve(null) }
    )
  );
};
