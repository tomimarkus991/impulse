import { router } from "expo-router";
import { format } from "date-fns";
import React, { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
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
import { Sheet } from "../ui/Sheet";
import { KgField } from "./KgField";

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
  const [saved, setSaved] = useState<{ kg: number; at: Date } | null>(null);
  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(null), SAVED_MS);
    return () => clearTimeout(t);
  }, [saved]);
  // Compared with the weigh-in before it: the newest for today, the one before a past day
  const latest = id ? null : before(weighIns, when);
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
    saveWeighIn(kg, when);
    setSaves(n => n + 1);
    setSaved({ kg, at: when });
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
        <DateField
          value={day}
          onChange={setDay}
          minYear={oldest ? new Date(oldest.at).getFullYear() : undefined}
        />
      )}
      <KgField value={kg} onChange={setKg} />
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
            {`Saved ${saved.kg.toFixed(1)} kg · ${format(saved.at, "d MMM yyyy")}`}
          </P>
        </Animated.View>
      )}
      <RealButton title={id ? "Save" : "Save weight"} disabled={kg == null} onPress={save} />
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
