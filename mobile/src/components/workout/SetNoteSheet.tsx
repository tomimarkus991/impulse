import React, { useState } from "react";
import { Pressable, View } from "react-native";
import {
  PAIN_AREA_LABEL,
  PAIN_AREAS,
  parseSetTags,
  SetTags,
  TAG_COLOR,
  FEEL_TAGS,
  STYLE_TAGS,
  Tag,
  TAG_LABEL,
  toggleTag,
} from "../../workout/setTags";
import { P } from "../P";
import { Field } from "../ui/Field";
import { Lip } from "../ui/Lip";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";

/** A lipped rounded rectangle (never a pill); filled with its colour while selected. */
export const TagChip = ({
  label,
  color,
  selected,
  small,
  onPress,
}: {
  label: string;
  color: string;
  selected: boolean;
  /** The set editor's lower chips */
  small?: boolean;
  onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="checkbox"
    accessibilityState={{ checked: selected }}
    accessibilityLabel={label}
    onPress={onPress}
  >
    {({ pressed }) => (
      <Lip
        pressed={pressed}
        lip={3}
        sink={2}
        color={selected ? color : "#3a3a39"}
        lipColor="rgba(0,0,0,0.35)"
        radius={10}
        height={small ? 34 : 40}
        faceStyle={{
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: small ? 12 : 14,
        }}
      >
        <P
          className={small ? "text-[14px]" : "text-[15px]"}
          fontFamily="Rubik-SemiBold"
          style={{ color: selected ? "#111" : "#E5E5E7" }}
        >
          {label}
        </P>
      </Lip>
    )}
  </Pressable>
);

export const TagHeading = ({ children }: { children: string }) => (
  <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]" fontFamily="Rubik-Bold">
    {children}
  </P>
);

/**
 * Hold a confirmed set to open this: quick tags (several at once), where it hurt when Pain is
 * on, and a free note. Shown under the set as coloured labels.
 */
export const SetNoteSheet = ({
  title,
  subtitle,
  initialTags,
  initialNote,
  onSave,
  onClose,
}: {
  title: string;
  subtitle: string;
  initialTags: string;
  initialNote: string | null;
  onSave: (tags: SetTags, note: string) => void;
  onClose: () => void;
}) => {
  const [tags, setTags] = useState(() => parseSetTags(initialTags));
  const [note, setNote] = useState(initialNote ?? "");
  const pain = tags.tags.includes("pain");

  return (
    <Sheet visible onClose={onClose}>
      <View>
        <P className="text-xl" fontFamily="Rubik-SemiBold" numberOfLines={1}>
          {title}
        </P>
        <P className="text-[15px] text-[#a1a1a6]" numberOfLines={1}>
          {subtitle}
        </P>
      </View>
      {(
        [
          ["How it felt", FEEL_TAGS],
          ["How you did it", STYLE_TAGS],
        ] as const
      ).map(([heading, list]) => (
        <View key={heading} className="gap-2">
          <TagHeading>{heading}</TagHeading>
          <View className="flex-row flex-wrap gap-2">
            {(list as readonly Tag[]).map(tag => (
              <TagChip
                key={tag}
                label={TAG_LABEL[tag]}
                color={TAG_COLOR[tag]}
                selected={tags.tags.includes(tag)}
                onPress={() => setTags(t => toggleTag(t, tag))}
              />
            ))}
          </View>
        </View>
      ))}
      {pain && (
        <View className="gap-2">
          <TagHeading>Where?</TagHeading>
          <View className="flex-row flex-wrap gap-2">
            {PAIN_AREAS.map(area => (
              <TagChip
                key={area}
                label={PAIN_AREA_LABEL[area]}
                color={TAG_COLOR.pain}
                selected={tags.painArea === area}
                onPress={() =>
                  setTags(t => ({ ...t, painArea: t.painArea === area ? null : area }))
                }
              />
            ))}
          </View>
        </View>
      )}
      <Field label="Note" value={note} onChangeText={setNote} multiline />
      <RealButton title="Save" onPress={() => onSave(tags, note)} />
    </Sheet>
  );
};
