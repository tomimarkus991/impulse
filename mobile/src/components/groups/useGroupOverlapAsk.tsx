import React, { useCallback, useRef, useState } from "react";
import { View } from "react-native";
import { groupOverlaps } from "../../db/exerciseGroups";
import { groupOverlapText } from "../../workout/groupSelection";
import { AskSheet } from "../ui/AskSheet";
import { RealButton } from "../ui/RealButton";

const PURPLE = "#BF5AF2";

type Choice = { adopt: boolean } | null;

/**
 * Before a group goes into routines: when some already have its exercises in its section, asks
 * in the app's own sheet whether those rows join the group ("Use the group's") or stay beside it
 * ("Keep both"). With nothing in common there is no question. `ask` resolves the add's options,
 * or null when the sheet is closed; render `sheet` where the question should show.
 */
export const useGroupOverlapAsk = () => {
  const [question, setQuestion] = useState<{ title: string; message: string } | null>(null);
  const answer = useRef<((choice: Choice) => void) | null>(null);

  const ask = useCallback((groupId: string, presetIds: number[]): Promise<Choice> => {
    const overlaps = groupOverlaps(groupId, presetIds);
    if (!overlaps.length) return Promise.resolve({ adopt: false });
    answer.current?.(null);
    return new Promise(resolve => {
      answer.current = resolve;
      setQuestion(groupOverlapText(overlaps));
    });
  }, []);

  const reply = (choice: Choice) => {
    answer.current?.(choice);
    answer.current = null;
    setQuestion(null);
  };

  const sheet = question && (
    <AskSheet title={question.title} body={question.message} onCancel={() => reply(null)}>
      <View className="gap-2">
        <RealButton color={PURPLE} title="Use the group's" onPress={() => reply({ adopt: true })} />
        <RealButton variant="neutral" title="Keep both" onPress={() => reply({ adopt: false })} />
      </View>
    </AskSheet>
  );

  return { ask, sheet };
};
