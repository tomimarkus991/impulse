import * as Clipboard from "expo-clipboard";
import { isSameDay } from "date-fns";
import React, { useEffect, useMemo, useState } from "react";
import { Linking, Pressable, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { saveFood, updateFood } from "../../db/foodLog";
import type { SelectFoodLog } from "../../db/types";
import { mealAt, type FoodSource, type Macros, type Meal } from "../../food/meals";
import { parseFoodAnswer, type ParsedMeal } from "../../food/parseFood";
import { FOOD_CHATS, FOOD_PROMPT, type FoodChat } from "../../food/prompt";
import { inputTextStyle } from "../calendar/addSheet/ColorSwatches";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { Lip } from "../ui/Lip";
import { RealButton } from "../ui/RealButton";
import { RealChip } from "../ui/RealChip";
import { Sheet } from "../ui/Sheet";
import { ChatMark } from "./ChatMark";
import { MACROS, MEAL_CHIPS, macroText } from "./macros";

const BLUE = "#0A84FF";
const AMBER = "#FFB340";
const MUTED = "#a1a1a6";
const CARD = "#2c2c2b";
/** How long the "Prompt copied" toast shows */
const TOAST_MS = 2500;

const STEPS = [
  "Tap a chat. The prompt is copied.",
  "Paste it, add a photo of your food, send.",
  "Copy the answer and paste it here.",
];

const PLACEHOLDER =
  "IMPULSE FOOD\nChicken, rice and salad\nkcal 640 | protein 45 | carbs 70 | fat 18";

/** "12,5" and "12.5" both read as 12.5; anything else is null */
const toNumber = (text: string) => {
  const n = Number(text.trim().replace(",", "."));
  return text.trim() !== "" && Number.isFinite(n) && n >= 0 ? n : null;
};

/**
 * Log food (roadmap 10 v1): a chat button copies the prompt and opens the user's own ChatGPT,
 * Gemini or Claude, where they add a photo. Their answer, pasted back, is read into a meal to
 * check, fix and log. `day` is the calendar's picked day; the meal is logged at now's time on it.
 * `editing` opens a logged meal straight on the check step, to fix and save.
 */
export const FoodLogSheet = ({
  day,
  editing,
  onClose,
}: {
  day?: Date;
  editing?: SelectFoodLog;
  onClose: () => void;
}) => {
  const now = useMemo(() => new Date(), []);
  const at = useMemo(() => {
    if (!day || isSameDay(day, now)) return now;
    const d = new Date(day);
    d.setHours(now.getHours(), now.getMinutes(), 0, 0);
    return d;
  }, [day, now]);

  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  // The chat last opened: the meal's source, else "manual"
  const [source, setSource] = useState<FoodSource>("manual");
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(t);
  }, [toast]);
  // The read meal, once there is one: the check step
  const [meal, setMeal] = useState<ParsedMeal | null>(null);

  const openChat = async (chat: FoodChat) => {
    await Clipboard.setStringAsync(FOOD_PROMPT);
    setSource(chat.source);
    setToast(`✓ Prompt copied. Opening ${chat.name}…`);
    Linking.openURL(chat.url).catch(() => {});
  };

  const read = (answer: string) => {
    setText(answer);
    const r = parseFoodAnswer(answer);
    if (r.ok) {
      setError(null);
      setMeal(r.meal);
    } else setError(r.error);
  };

  // Typed or pasted into the box, the button reads that; an empty box pastes the clipboard
  const onMain = async () => read(text.trim() ? text : await Clipboard.getStringAsync());

  if (editing)
    return (
      <Sheet visible onClose={onClose}>
        <CheckMeal
          title="Edit meal"
          action="Save"
          initial={editing}
          initialKind={editing.meal as Meal}
          at={new Date(editing.at)}
          onLog={(m, kind) => {
            updateFood(editing.id, { ...m, meal: kind });
            onClose();
          }}
        />
      </Sheet>
    );

  return (
    <Sheet
      visible
      onClose={onClose}
      onBack={meal ? () => setMeal(null) : undefined}
      front={toast && <Toast text={toast} />}
    >
      {meal ? (
        <CheckMeal
          initial={meal}
          at={at}
          onLog={(m, kind) => {
            saveFood({ ...m, meal: kind, at, source });
            onClose();
          }}
        />
      ) : (
        <>
          <View className="gap-1">
            <P className="text-xl" fontFamily="Rubik-SemiBold" accessibilityRole="header">
              Log food
            </P>
            <P className="text-[15px]" style={{ color: MUTED }}>
              Use your own AI chat to read a photo
            </P>
          </View>

          <View className="gap-2.5">
            {STEPS.map((s, i) => (
              <View key={s} className="flex-row items-center gap-3">
                <View
                  className="size-6 items-center justify-center rounded-full"
                  style={{ backgroundColor: `${BLUE}33` }}
                >
                  <P className="text-[13px]" fontFamily="Rubik-SemiBold" style={{ color: BLUE }}>
                    {i + 1}
                  </P>
                </View>
                <P className="flex-1 text-[15px]">{s}</P>
              </View>
            ))}
          </View>

          <View className="flex-row gap-2">
            {FOOD_CHATS.map(chat => (
              <Pressable
                key={chat.source}
                accessibilityRole="button"
                accessibilityLabel={`Copy the prompt and open ${chat.name}`}
                onPress={() => openChat(chat)}
                className="flex-1"
              >
                {({ pressed }) => (
                  <Lip
                    pressed={pressed}
                    lip={4}
                    sink={2}
                    color={CARD}
                    lipColor="#1a1a19"
                    radius={14}
                    height={84}
                    faceStyle={{ alignItems: "center", justifyContent: "center", gap: 6 }}
                  >
                    <ChatMark source={chat.source} />
                    <P className="text-[14px]" fontFamily="Rubik-Medium">
                      {chat.name}
                    </P>
                  </Lip>
                )}
              </Pressable>
            ))}
          </View>

          <TextInput
            accessibilityLabel="The chat's answer"
            value={text}
            onChangeText={t => {
              setText(t);
              setError(null);
            }}
            placeholder={PLACEHOLDER}
            placeholderTextColor="#6e6e73"
            cursorColor="#fff"
            multiline
            className="rounded-[14px] px-4 py-3 text-[15px] text-white"
            style={[
              inputTextStyle,
              {
                fontFamily: "Rubik-Regular",
                minHeight: 110,
                textAlignVertical: "top",
                borderWidth: 1.5,
                borderStyle: "dashed",
                borderColor: "#48484a",
              },
            ]}
          />

          {error && (
            <View
              className="rounded-[12px] px-3 py-2.5 gap-0.5"
              style={{ backgroundColor: "#FF9F0A1f" }}
            >
              <P className="text-[14px]" fontFamily="Rubik-Medium" style={{ color: AMBER }}>
                {`Couldn't read that. ${error}`}
              </P>
              <P className="text-[13px]" style={{ color: AMBER }}>
                Try again: copy the chat&apos;s whole answer, or ask it to use the format.
              </P>
            </View>
          )}

          <RealButton
            title={text.trim() ? "Check meal" : "Paste from clipboard"}
            icon={text.trim() ? undefined : "copy"}
            onPress={onMain}
          />
        </>
      )}
    </Sheet>
  );
};

/** Check your meal: the name and four numbers, each editable, a meal chip and Log meal */
const CheckMeal = ({
  title = "Check your meal",
  action = "Log meal",
  initial,
  initialKind,
  at,
  onLog,
}: {
  title?: string;
  action?: string;
  initial: ParsedMeal;
  /** A logged meal's own kind; a new one guesses from the time */
  initialKind?: Meal;
  at: Date;
  onLog: (meal: ParsedMeal, kind: Meal) => void;
}) => {
  const [name, setName] = useState(initial.description);
  const [numbers, setNumbers] = useState<Record<keyof Macros, string>>({
    kcal: macroText(initial.kcal),
    protein: macroText(initial.protein),
    carbs: macroText(initial.carbs),
    fat: macroText(initial.fat),
  });
  const [kind, setKind] = useState<Meal>(() => initialKind ?? mealAt(at));
  const values = MACROS.map(m => toNumber(numbers[m.key]));
  const ready = values.every(v => v != null);

  return (
    <>
      <P className="text-xl" fontFamily="Rubik-SemiBold" accessibilityRole="header">
        {title}
      </P>
      <View className="rounded-[18px] p-3.5 gap-3" style={{ backgroundColor: CARD }}>
        <View className="gap-0.5">
          <TextInput
            accessibilityLabel="Meal name"
            value={name}
            onChangeText={setName}
            cursorColor="#fff"
            className="text-[18px] text-white"
            style={[inputTextStyle, { fontFamily: "Rubik-SemiBold" }]}
          />
          <P className="text-[13px]" style={{ color: MUTED }}>
            Tap a number to fix it
          </P>
        </View>
        <View className="flex-row gap-2">
          {MACROS.map((m, i) => (
            <View
              key={m.key}
              className="flex-1 items-center rounded-[14px] py-2.5 gap-1"
              style={{
                backgroundColor: `${m.color}1f`,
                borderWidth: values[i] == null ? 1.5 : 0,
                borderColor: AMBER,
              }}
            >
              <Icon name={m.icon} size={20} />
              <View className="flex-row items-baseline justify-center self-stretch">
                <TextInput
                  accessibilityLabel={m.unit ? `${m.label}, ${m.unit}` : m.label}
                  value={numbers[m.key]}
                  onChangeText={t => setNumbers(n => ({ ...n, [m.key]: t }))}
                  keyboardType="decimal-pad"
                  selectTextOnFocus
                  cursorColor="#fff"
                  className="text-[20px] text-center"
                  style={[inputTextStyle, { fontFamily: "Rubik-SemiBold", color: m.color }]}
                />
                {/* Always there, empty for kcal, so every box lines up */}
                <P className="text-[15px]" fontFamily="Rubik-SemiBold" style={{ color: m.color }}>
                  {m.unit}
                </P>
              </View>
              <P className="text-[12px]" style={{ color: MUTED }}>
                {m.label}
              </P>
            </View>
          ))}
        </View>
      </View>

      <View className="flex-row flex-wrap gap-2">
        {MEAL_CHIPS.map(c => (
          <RealChip
            key={c.meal}
            label={c.label}
            icon={c.icon}
            selected={kind === c.meal}
            onPress={() => setKind(c.meal)}
          />
        ))}
      </View>

      <RealButton
        title={action}
        icon="check"
        disabled={!ready}
        onPress={() =>
          ready &&
          onLog(
            {
              description: name.trim() || "Meal",
              kcal: Math.round(values[0]!),
              protein: values[1]!,
              carbs: values[2]!,
              fat: values[3]!,
            },
            kind
          )
        }
      />
    </>
  );
};

/** The green line at the top after a chat button: the prompt is on the clipboard */
const Toast = ({ text }: { text: string }) => {
  const insets = useSafeAreaInsets();
  return (
    <Animated.View
      entering={FadeIn.duration(150)}
      exiting={FadeOut.duration(200)}
      accessibilityLiveRegion="polite"
      pointerEvents="none"
      className="absolute left-4 right-4 items-center"
      style={{ top: insets.top + 8 }}
    >
      <View className="rounded-[14px] px-4 py-2.5" style={{ backgroundColor: "#1f7a3d" }}>
        <P className="text-[15px] text-white" fontFamily="Rubik-Medium">
          {text}
        </P>
      </View>
    </Animated.View>
  );
};
