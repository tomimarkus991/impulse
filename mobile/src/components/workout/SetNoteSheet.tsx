import React, { useState } from "react";
import { Pressable, View } from "react-native";
import {
  parseSetTags,
  serializeSetTags,
  SetTags,
  TAG_COLOR,
  FEEL_TAGS,
  hintedStyle,
  isStyleTag,
  STYLE_HINT,
  STYLE_TAGS,
  type StyleTag,
  Tag,
  TAG_LABEL,
  toggleTag,
  togglePainSpot,
} from "../../workout/setTags";
import { withScore, type PainEntry } from "../../workout/pain";
import { P } from "../P";
import { AskSheet } from "../ui/AskSheet";
import { Field } from "../ui/Field";
import { Lip } from "../ui/Lip";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";
import { PainPicker } from "./PainPicker";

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

/** One line on what a "How you did it" tag means, in the tag's colour */
export const StyleHint = ({ tag }: { tag: StyleTag | null }) =>
  tag ? (
    <View className="px-2.5 py-2 rounded-[10px] bg-[#2c2c2e]">
      <P className="text-[13px] text-[#d1d1d6]">
        <P className="text-[13px]" fontFamily="Rubik-SemiBold" style={{ color: TAG_COLOR[tag] }}>
          {TAG_LABEL[tag]}
        </P>
        {` · ${STYLE_HINT[tag]}`}
      </P>
    </View>
  ) : null;

export const TagHeading = ({ children }: { children: string }) => (
  <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]" fontFamily="Rubik-Bold">
    {children}
  </P>
);

/**
 * Hold a confirmed set to open this: quick tags (several at once), where it hurt on the body when
 * Pain is on, and a free note. Shown under the set as coloured labels.
 */
type Ask = "dropPain" | "close" | null;

export const SetNoteSheet = ({
  title,
  subtitle,
  initialTags,
  initialPain,
  initialNote,
  onSave,
  onClose,
}: {
  title: string;
  subtitle: string;
  initialTags: string;
  initialPain: PainEntry[];
  initialNote: string | null;
  onSave: (tags: SetTags, note: string) => void;
  onClose: () => void;
}) => {
  const [tags, setTags] = useState(() => ({ ...parseSetTags(initialTags), pain: initialPain }));
  const [note, setNote] = useState(initialNote ?? "");
  const [ask, setAsk] = useState<Ask>(null);
  const [picked, setPicked] = useState<StyleTag | null>(null);
  const pain = tags.tags.includes("pain");
  const spotCount = tags.pain.length;
  // Compared as stored: the same tags in another order, or a note that differs only in spaces, isn't a change
  const changed =
    serializeSetTags(tags) !== serializeSetTags(parseSetTags(initialTags)) ||
    JSON.stringify(tags.pain) !== JSON.stringify(initialPain) ||
    note.trim() !== (initialNote ?? "").trim();

  const toggle = (tag: Tag) => {
    if (tag === "pain" && pain && spotCount > 0) setAsk("dropPain");
    else setTags(t => toggleTag(t, tag));
    if (isStyleTag(tag)) setPicked(tag);
  };
  // Back, a drag down and a tap outside all come here; with unsaved changes it asks first
  const tryClose = () => {
    if (changed) setAsk("close");
    else onClose();
  };
  const spots = `${spotCount} pain ${spotCount === 1 ? "spot" : "spots"}`;

  return (
    <Sheet
      visible
      onClose={tryClose}
      stepBack={() => {
        if (!changed) return false;
        setAsk("close");
        return true;
      }}
    >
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
                onPress={() => toggle(tag)}
              />
            ))}
          </View>
          {list === STYLE_TAGS && <StyleHint tag={hintedStyle(picked, tags.tags)} />}
        </View>
      ))}
      {pain && (
        <View className="gap-2">
          <TagHeading>Where?</TagHeading>
          <PainPicker
            spots={tags.pain}
            onPick={spot => setTags(t => togglePainSpot(t, spot))}
            onScore={(spot, n) => setTags(t => ({ ...t, pain: withScore(t.pain, spot, n) }))}
          />
        </View>
      )}
      <Field label="Note" value={note} onChangeText={setNote} multiline />
      <RealButton title="Save" onPress={() => onSave(tags, note)} />
      {ask === "dropPain" && (
        <AskSheet
          title={`Discard ${spots}?`}
          body={`Turning Pain off forgets where it hurt: you have ${spots} marked.`}
          onCancel={() => setAsk(null)}
        >
          <RealButton
            variant="danger"
            icon="trash"
            title="Discard"
            onPress={() => {
              setTags(t => toggleTag(t, "pain"));
              setAsk(null);
            }}
          />
          <RealButton variant="neutral" title="Keep them" onPress={() => setAsk(null)} />
        </AskSheet>
      )}
      {ask === "close" && (
        <AskSheet
          title="Close without saving?"
          body="Your changes to this set's tags and note will be lost."
          onCancel={() => setAsk(null)}
        >
          <RealButton
            title="Save and close"
            onPress={() => {
              setAsk(null);
              onSave(tags, note);
            }}
          />
          <RealButton
            variant="danger"
            title="Close without saving"
            onPress={() => {
              setAsk(null);
              onClose();
            }}
          />
        </AskSheet>
      )}
    </Sheet>
  );
};
