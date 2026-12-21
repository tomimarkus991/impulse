import { router } from "expo-router";
import { format, isSameDay } from "date-fns";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import {
  deleteWeighIn,
  loadSessions,
  loadWeighIns,
  saveWeighIn,
  updateWeighIn,
} from "../../db/measurements";
import { changeSince, dayAndTime, dueLabel, lastMeasured } from "../../measure/display";
import { before, entryAt } from "../../measure/backdate";
import { measureDue } from "../../measure/rules";
import { AskSheet } from "../ui/AskSheet";
import { DateField } from "../ui/DateField";
import { Icon } from "../ui/Icon";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { SlidingTabs } from "../ui/SlidingTabs";
import { Sheet } from "../ui/Sheet";
import { KgField } from "./KgField";
import { PasteWeighInsSheet } from "./PasteWeighInsSheet";

const AMBER = "#FFB340";

/** How long the "Saved" line shows after a save */
const SAVED_MS = 2000;

/**
 * The quick weigh-in (spec 8 §3.2): one kg field prefilled with the latest weigh-in, and Save.
 * Saving a new one keeps the sheet open with a short "Saved" line, so a run of past days can be
 * entered one after another. Given an `id`, it edits that weigh-in instead (history, §3.8), can
 * delete it, and closes on either.
 */
export const WeighInSheet = ({
  onClose,
  id,
  initialKg,
  at,
}: {
  onClose: () => void;
  /** The weigh-in to edit; without it the sheet logs a new one */
  id?: string;
  initialKg?: number;
  /** When the edited weigh-in was taken, for the overline */
  at?: string;
}) => {
  const now = useMemo(() => new Date(), []);
  // The day it's for: today, or an earlier day picked to add a weigh-in from the past
  const [day, setDay] = useState(now);
  const when = entryAt(day, now);
  // Bumped on each save, so the comparison sees the weigh-ins just added
  const [saves, setSaves] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const weighIns = useMemo(() => (id ? [] : loadWeighIns()), [id, saves]);
  const oldest = weighIns.at(-1);
  // The green line after a save, e.g. "Saved 78.4 kg · 14 Jan 2022"
  const [saved, setSaved] = useState<string | null>(null);
  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(null), SAVED_MS);
    return () => clearTimeout(t);
  }, [saved]);
  // Compared with the weigh-in before it: the newest for today, the one before a past day
  const latest = id ? null : before(weighIns, when);
  // A weigh-in already on the picked day: the new one replaces it unless "Keep both" is picked
  const sameDay = id ? null : (weighIns.find(w => isSameDay(new Date(w.at), day)) ?? null);
  const [keep, setKeep] = useState<"replace" | "both">("replace");
  const replacing = !!sameDay && keep === "replace";
  const pickDay = (d: Date) => {
    setDay(d);
    setKeep("replace");
  };
  const [pasting, setPasting] = useState(false);
  const sessions = useMemo(() => (id ? [] : loadSessions()), [id]);
  const lastCalm = sessions.find(s => !s.pumped);
  const due = !!lastCalm && measureDue(sessions, now);
  const [kg, setKg] = useState<number | null>(initialKg ?? weighIns[0]?.kg ?? null);

  const save = () => {
    if (kg == null) return;
    if (id) {
      updateWeighIn(id, kg);
      onClose();
      return;
    }
    if (replacing && sameDay) updateWeighIn(sameDay.id, kg);
    else saveWeighIn(kg, when);
    setSaves(n => n + 1);
    setSaved(
      `${replacing ? "Replaced with" : "Saved"} ${kg.toFixed(1)} kg · ${format(when, "d MMM yyyy")}`
    );
  };

  const [askDelete, setAskDelete] = useState(false);
  const remove = () => {
    if (!id) return;
    deleteWeighIn(id);
    setAskDelete(false);
    onClose();
  };

  return (
    <Sheet visible onClose={onClose}>
      <View className="gap-1">
        <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">
          {`Weigh-in · ${dayAndTime(at ?? when, now)}`}
        </P>
        <P className="text-xl" fontFamily="Rubik-SemiBold" accessibilityRole="header">
          {id ? "Edit weight" : "Your weight"}
        </P>
        {!id && (
          <P className="text-[15px] text-[#a1a1a6]">
            Morning, before eating, as little on as you can. Workout weight stays separate.
          </P>
        )}
      </View>
      {!id && (
        <>
          <DateField
            value={day}
            onChange={pickDay}
            minYear={oldest ? new Date(oldest.at).getFullYear() : undefined}
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => setPasting(true)}
            className="self-center active:opacity-60"
            hitSlop={8}
          >
            <P className="text-[14px]" style={{ color: "#0A84FF" }} fontFamily="Rubik-Medium">
              Paste a list of weigh-ins
            </P>
          </Pressable>
        </>
      )}
      <KgField value={kg} onChange={setKg} />
      {sameDay && (
        <>
          <View className="rounded-[12px] px-3 py-2.5" style={{ backgroundColor: "#FF9F0A1f" }}>
            <P className="text-[14px]" style={{ color: AMBER }}>
              {"You already have "}
              <P className="text-[14px]" style={{ color: AMBER }} fontFamily="Rubik-SemiBold">
                {`${sameDay.kg.toFixed(1)} kg`}
              </P>
              {` on this day (${format(new Date(sameDay.at), "HH:mm")}).`}
            </P>
          </View>
          <SlidingTabs
            options={[
              { value: "replace", label: "Replace it" },
              { value: "both", label: "Keep both" },
            ]}
            value={keep}
            onChange={setKeep}
            fontSize={14}
          />
        </>
      )}
      {latest && kg != null && (
        <P className="text-center text-[15px] text-[#a1a1a6]">{changeSince(kg, latest, now)}</P>
      )}
      {saved && (
        <Animated.View
          key={saves}
          entering={FadeIn.duration(150)}
          exiting={FadeOut.duration(300)}
          className="flex-row items-center justify-center gap-1"
          accessibilityLiveRegion="polite"
        >
          <Icon name="check" size={16} color="#30D158" />
          <P className="text-[15px]" style={{ color: "#30D158" }} fontFamily="Rubik-Medium">
            {saved}
          </P>
        </Animated.View>
      )}
      <RealButton
        title={id ? "Save" : replacing ? "Replace weight" : "Save weight"}
        disabled={kg == null}
        onPress={save}
      />
      {!id && (
        <>
          <P className="text-center text-[13px] text-[#8e8e93]">or</P>
          <RealButton
            variant="neutral"
            title="Measure body"
            onPress={() => {
              onClose();
              // A picked past day carries over to the measurement
              router.push({ pathname: "/measure", params: { day: when.toISOString() } });
            }}
          />
          {due && lastCalm ? (
            <P
              className="text-center text-[13px]"
              style={{ color: "#0A84FF" }}
              fontFamily="Rubik-Medium"
            >
              {dueLabel(lastCalm.at, now)}
            </P>
          ) : (
            sessions[0] && (
              <P className="text-center text-[13px] text-[#8e8e93]">
                {lastMeasured(sessions[0].at)}
              </P>
            )
          )}
        </>
      )}
      {id && <RealButton variant="danger" title="Delete" onPress={() => setAskDelete(true)} />}
      {pasting && (
        <PasteWeighInsSheet
          onClose={() => setPasting(false)}
          onSaved={n => {
            setSaves(c => c + 1);
            setSaved(`Saved ${n} weigh-in${n === 1 ? "" : "s"}`);
          }}
        />
      )}
      {askDelete && (
        <AskSheet
          title="Delete this weigh-in?"
          body="It can't be brought back."
          onCancel={() => setAskDelete(false)}
        >
          <RealButton variant="danger" icon="trash" title="Delete" onPress={remove} />
          <RealButton variant="neutral" title="Keep it" onPress={() => setAskDelete(false)} />
        </AskSheet>
      )}
    </Sheet>
  );
};
