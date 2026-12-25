import { router, useFocusEffect } from "expo-router";
import React, { MutableRefObject, useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { createGroup, type GroupSummary, loadGroups } from "../../db/exerciseGroups";
import { GroupList } from "../groups/GroupList";
import { NameSheet } from "../groups/NameSheet";
import { Sheet } from "../ui/Sheet";
import { GroupsEmpty } from "./GroupsEmpty";

/** The Training tab's Groups part. The screen's New button opens the name sheet through `newRef`. */
export const GroupsPart = ({
  names,
  newRef,
}: {
  names: Map<string, string>;
  newRef: MutableRefObject<(() => void) | null>;
}) => {
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [naming, setNaming] = useState(false);

  // On focus: a group's page may have renamed, changed or deleted it
  useFocusEffect(useCallback(() => setGroups(loadGroups()), []));

  useEffect(() => {
    newRef.current = () => setNaming(true);
    return () => {
      newRef.current = null;
    };
  }, [newRef]);

  const newGroup = (name: string) => {
    const id = createGroup(name);
    setNaming(false);
    router.push(`/groups/${id}`);
  };

  return (
    <View className="flex-1">
      <GroupList
        groups={groups}
        names={names}
        onPress={id => router.push(`/groups/${id}`)}
        empty={<GroupsEmpty onNew={() => setNaming(true)} />}
      />
      <Sheet visible={naming} onClose={() => setNaming(false)}>
        {naming && (
          <NameSheet
            title="New group"
            subtitle="Accessory · you can change the section on its page"
            initial=""
            button="Make group"
            onSave={newGroup}
          />
        )}
      </Sheet>
    </View>
  );
};
