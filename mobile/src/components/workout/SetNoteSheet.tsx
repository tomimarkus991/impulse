import React, { useState } from "react";
import { Pressable, View } from "react-native";
import {
  assistSide,
  type AssistSide,
  parseSetTags,
  serializeSetTags,
  SetTags,
  TAG_COLOR,
  TAG_ICON,
  FEEL_TAGS,
  hintedStyle,
  isStyleTag,
  STYLE_HINT,
  styleTagsFor,
  type StyleTag,
  Tag,
  TAG_LABEL,
  toggleTag,
  togglePainSpot,
  withAssist,
} from "../../workout/setTags";
import { withScore, type PainEntry } from "../../workout/pain";
import { P } from "../P";
import { AskSheet } from "../ui/AskSheet";
import { Field } from "../ui/Field";
import { Icon, type IconName } from "../ui/Icon";
import { Lip } from "../ui/Lip";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";
import { tint } from "../ui/tint";
import { PainPicker } from "./PainPicker";
import { ReserveChips } from "./ReserveChips";
import type { ExerciseKind } from "../../db/types";

// Failed's grey sinks into its own tint, so its icon goes a shade lighter
const ICON_ON_TINT: Record<string, string> = { [TAG_COLOR.failed]: "#aeaeb2" };

/**
 * A lipped rounded rectangle (never a pill) with the tag's icon before its label. Unpicked it is a
 * faint tint of its colour with the icon in that colour; picked it is filled with the colour.
 */
export const TagChip = ({
  label,
  color,
  icon,
  selected,
  small,
  onPress,
}: {
  label: string;
  color: string;
  icon: IconName;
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
        color={selected ? color : tint(color)}
        lipColor="rgba(0,0,0,0.35)"
        radius={10}
        height={small ? 34 : 40}
        faceStyle={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 6,
          paddingHorizontal: small ? 12 : 14,
        }}
      >
        <Icon name={icon} size={16} color={selected ? "#111" : (ICON_ON_TINT[color] ?? color)} />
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

const SIDE_LABEL: Record<AssistSide, string> = { left: "Left", right: "Right", both: "Both" };

/** Under "Used assistance" on a per-side set: which leg had the hand help */
export const AssistSides = ({
  side,
  onPick,
}: {
  side: AssistSide;
  onPick: (side: AssistSide) => void;
}) => (
  <View className="flex-row gap-1.5 p-1 rounded-[12px] bg-[#2c2c2e]">
    {(["left", "right", "both"] as const).map(s => (
      <Pressable
        key={s}
        accessibilityRole="radio"
        accessibilityState={{ selected: side === s }}
        accessibilityLabel={`Used assistance, ${SIDE_LABEL[s].toLowerCase()}`}
        onPress={() => onPick(s)}
        className="flex-1 items-center py-2 rounded-[9px]"
        style={{ backgroundColor: side === s ? TAG_COLOR.assisted : "transparent" }}
      >
        <P
          className="text-[14px]"
          fontFamily="Rubik-SemiBold"
          style={{ color: side === s ? "#111" : "#a1a1a6" }}
        >
          {SIDE_LABEL[s]}
        </P>
      </Pressable>
    ))}
  </View>
);

export const TagHeading = ({ children }: { children: string }) => (
  <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]" fontFamily="Rubik-Bold">
    {children}
  </P>
);

/**
 * The set editor's "How it felt" chips and where it hurt once Pain is on, so they need no second
 * sheet. `value` holds only how-it-felt tags; the editor keeps the style tags itself.
 */
export const FeltFields = ({
  value,
  onChange,
}: {
  value: SetTags;
  onChange: (next: SetTags) => void;
}) => {
  const [asking, setAsking] = useState(false);
  const pain = value.tags.includes("pain");
  const spotCount = value.pain.length;
  const spots = `${spotCount} pain ${spotCount === 1 ? "spot" : "spots"}`;
  return (
    <>
      <View className="gap-2">
        <TagHeading>How it felt</TagHeading>
        <View className="flex-row flex-wrap gap-2">
          {FEEL_TAGS.map(tag => (
            <TagChip
              key={tag}
              small
              label={TAG_LABEL[tag]}
              color={TAG_COLOR[tag]}
              icon={TAG_ICON[tag]}
              selected={value.tags.includes(tag)}
              onPress={() =>
                tag === "pain" && pain && spotCount > 0
                  ? setAsking(true)
                  : onChange(toggleTag(value, tag))
              }
            />
          ))}
        </View>
        {pain && (
          <PainPicker
            spots={value.pain}
            onPick={spot => onChange(togglePainSpot(value, spot))}
            onScore={(spot, n) => onChange({ ...value, pain: withScore(value.pain, spot, n) })}
          />
        )}
      </View>
      {asking && (
        <AskSheet
          title={`Discard ${spots}?`}
          body={`Turning Pain off forgets where it hurt: you have ${spots} marked.`}
          onCancel={() => setAsking(false)}
        >
          <RealButton
            variant="danger"
            icon="trash"
            title="Discard"
            onPress={() => {
              onChange(toggleTag(value, "pain"));
              setAsking(false);
            }}
          />
          <RealButton variant="neutral" title="Keep them" onPress={() => setAsking(false)} />
        </AskSheet>
      )}
    </>
  );
};

/**
 * Hold a confirmed set to open this: quick tags (several at once), where it hurt on the body when
 * Pain is on, and a free note. Shown under the set as coloured labels.
 */
type Ask = "dropPain" | null;

export const SetNoteSheet = ({
  title,
  subtitle,
  initialTags,
  initialPain,
  initialNote,
  perSide = false,
  onBar = false,
  reserve,
  onSave,
  onClose,
}: {
  title: string;
  subtitle: string;
  /** Left and right logged apart: "Used assistance" can then name a side */
  perSide?: boolean;
  /** A loaded bar: offers the Thick grip chip (see styleTagsFor) */
  onBar?: boolean;
  initialTags: string;
  initialPain: PainEntry[];
  initialNote: string | null;
  /** The set's reps in reserve (spec 33), when it asks; the chips show under How it felt */
  reserve?: { kind: ExerciseKind; held: number; value: number | null } | null;
  onSave: (tags: SetTags, note: string, reserve: number | null) => void;
  onClose: () => void;
}) => {
  const [tags, setTags] = useState(() => ({ ...parseSetTags(initialTags), pain: initialPain }));
  const [note, setNote] = useState(initialNote ?? "");
  const [ask, setAsk] = useState<Ask>(null);
  const [res, setRes] = useState(reserve?.value ?? null);
  const [picked, setPicked] = useState<StyleTag | null>(null);
  const pain = tags.tags.includes("pain");
  const spotCount = tags.pain.length;
  // Compared as stored: the same tags in another order, or a note that differs only in spaces, isn't a change
  const changed =
    serializeSetTags(tags) !== serializeSetTags(parseSetTags(initialTags)) ||
    JSON.stringify(tags.pain) !== JSON.stringify(initialPain) ||
    note.trim() !== (initialNote ?? "").trim() ||
    res !== (reserve?.value ?? null);

  const toggle = (tag: Tag) => {
    if (tag === "pain" && pain && spotCount > 0) setAsk("dropPain");
    else setTags(t => toggleTag(t, tag));
    if (isStyleTag(tag)) setPicked(tag);
  };
  // Back, a drag down and a tap outside all come here; changes save, like the set editor's
  const close = () => {
    if (changed) onSave(tags, note, res);
    else onClose();
  };
  const spots = `${spotCount} pain ${spotCount === 1 ? "spot" : "spots"}`;

  return (
    <Sheet visible onClose={close}>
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
          ["How you did it", styleTagsFor(title, tags.tags, { onBar })],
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
                icon={TAG_ICON[tag]}
                selected={
                  tag === "assisted" ? assistSide(tags.tags) != null : tags.tags.includes(tag)
                }
                onPress={() => toggle(tag)}
              />
            ))}
          </View>
          {heading === "How it felt" && reserve && (
            <View className="mt-3">
              <ReserveChips
                kind={reserve.kind}
                held={reserve.held}
                value={res}
                onPick={setRes}
                clearable
                question={text => <TagHeading>{text}</TagHeading>}
              />
            </View>
          )}
          {heading === "How you did it" && perSide && assistSide(tags.tags) && (
            <AssistSides
              side={assistSide(tags.tags)!}
              onPick={side => setTags(t => ({ ...t, tags: withAssist(t.tags, side) }))}
            />
          )}
          {heading === "How you did it" && <StyleHint tag={hintedStyle(picked, tags.tags)} />}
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
      <RealButton title="Save" onPress={() => onSave(tags, note, res)} />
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
    </Sheet>
  );
};
