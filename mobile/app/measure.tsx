import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams, usePreventRemove } from "expo-router";
import React, { useEffect, useMemo, useReducer, useState } from "react";
import { Alert, BackHandler, KeyboardAvoidingView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { PickStep } from "../src/components/measure/PickStep";
import { PumpStep } from "../src/components/measure/PumpStep";
import { SiteStep } from "../src/components/measure/SiteStep";
import { StepHeader } from "../src/components/measure/StepHeader";
import { SavedStep } from "../src/components/measure/SavedStep";
import { SummaryStep } from "../src/components/measure/SummaryStep";
import { WeightStep } from "../src/components/measure/WeightStep";
import {
  loadLastFinishedAt,
  loadSessions,
  loadSiteEntries,
  loadTodayWeighIn,
  loadWeighIns,
  saveSession,
} from "../src/db/measurements";
import {
  biggestChange,
  draftValues,
  flowReducer,
  initialFlow,
  lastCalm,
  nextCheck,
  STEP_COUNT,
  stepNumber,
  summaryRows,
  weightAndWaist,
} from "../src/measure/flow";
import { pumpStatus, round1 } from "../src/measure/rules";
import { siteOf, sidesOf } from "../src/measure/sites";
import { getSelectedSites } from "../src/settings/measureSettings";
import { entryAt } from "../src/measure/backdate";

/** "Upper arm (flexed)" → "Upper arm · flexed", the site step's title */
const titleOf = (label: string) => label.replace(/ \((.+)\)$/, " · $1");

/**
 * What the flow compares against, read for the day measured: today, or a past day picked on the
 * first step. A past day sees only what came before it and has no pump check.
 */
const useStartData = (day: Date) =>
  useMemo(() => {
    const realNow = new Date();
    const now = entryAt(day, realNow);
    const past = now !== realNow;
    const sessions = loadSessions();
    const lastCalmSession = sessions.find(s => !s.pumped && s.at < now.toISOString()) ?? null;
    const weighIns = loadWeighIns();
    return {
      now,
      past,
      today: loadTodayWeighIn(now),
      pump: past ? { pumped: false, hours: null } : pumpStatus(loadLastFinishedAt(), now),
      entries: loadSiteEntries().filter(e => e.at < now.toISOString()),
      lastCalmSession,
      // The bodyweight at that session: its own weigh-in, else the latest before it
      lastCalmKg: lastCalmSession
        ? (weighIns.find(w => w.at <= lastCalmSession.at)?.kg ?? null)
        : null,
      // The next check counts from the newest measurement, which a past one may not be
      newestAt: sessions[0] ? new Date(Math.max(Date.parse(sessions[0].at), now.getTime())) : now,
    };
    // Keyed by the day, not the Date object
  }, [day.toDateString()]);

/**
 * The measurement session (spec 8 §3.3): pick spots, pump check, bodyweight, one step per spot,
 * summary. Nothing is written before Save, so leaving with anything typed asks first.
 */
export default function MeasureScreen() {
  // From the weigh-in sheet, a past day picked there carries over
  const params = useLocalSearchParams<{ day?: string }>();
  const [day, setDay] = useState(() => (params.day ? new Date(params.day) : new Date()));
  const start = useStartData(day);
  const [state, dispatch] = useReducer(flowReducer, undefined, () =>
    initialFlow(getSelectedSites(), start.today?.kg ?? null)
  );
  // A new day reads its own weigh-in and decides the pump check (only on the first step)
  useEffect(() => {
    dispatch({ type: "setDay", past: start.past, kg: start.today?.kg ?? null });
  }, [start]);

  // Set when the flow ends on purpose (Save, a reminder), so leaving doesn't ask
  const [closing, setClosing] = useState(false);
  // Set when the user confirms Discard, so the blocked back can go through
  const [discarded, setDiscarded] = useState(false);
  // Set once Save has written the session: the saved screen shows until Done
  const [saved, setSaved] = useState(false);

  // Expo Router's own usePreventRemove: re-dispatching data.action is blocked again, repeat() lets it through
  usePreventRemove(state.dirty && !closing && !discarded && !saved, ({ repeat }) => {
    Alert.alert("Discard this measurement?", "Nothing has been saved yet.", [
      { text: "Keep measuring", style: "cancel" },
      {
        text: "Discard",
        style: "destructive",
        onPress: () => {
          setDiscarded(true);
          repeat();
        },
      },
    ]);
  });

  useEffect(() => {
    if (closing) router.back();
  }, [closing]);

  // Android's back steps back inside the flow; on the first step it leaves (and asks, if dirty)
  useEffect(() => {
    if (state.step === "pick") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      // Once saved there is no step to go back to: back is Done
      if (saved) setClosing(true);
      else dispatch({ type: "back" });
      return true;
    });
    return () => sub.remove();
  }, [state.step, saved]);

  const { step } = state;
  const values = useMemo(() => draftValues(state), [state]);
  const rows = useMemo(
    () => summaryRows(values, start.entries, start.now, state.pumped),
    [values, start.entries, start.now, state.pumped]
  );
  const site = typeof step === "object" ? state.picked[step.site] : null;

  const onBack = () => (step === "pick" ? router.back() : dispatch({ type: "back" }));

  const save = () => {
    saveSession({
      at: start.past ? start.now : new Date(),
      pumped: state.pumped,
      hoursSinceWorkout: start.pump.hours == null ? null : round1(start.pump.hours),
      weighInKg: state.weighInKg,
      todayKg: start.today?.kg ?? null,
      values,
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setSaved(true);
  };

  const weightChange =
    state.weighInKg != null && start.lastCalmKg != null ? state.weighInKg - start.lastCalmKg : null;
  // Only paired with the weight when both compare against the same last calm session
  const waistBase = lastCalm(start.entries, "waist", "none");
  const waistChange =
    waistBase && waistBase.at === start.lastCalmSession?.at
      ? (rows.find(r => r.site === "waist")?.change ?? null)
      : null;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior="padding" className="flex-1">
        {saved ? (
          <SavedStep
            now={start.now}
            rows={rows}
            biggest={biggestChange(rows, start.entries, state.pumped)}
            weightChange={state.pumped ? null : weightChange}
            pumped={state.pumped}
            next={nextCheck(start.newestAt)}
            onDone={() => setClosing(true)}
          />
        ) : (
          <>
            <StepHeader
              title={site ? titleOf(siteOf(site).label) : "Measure"}
              step={stepNumber(step)}
              count={STEP_COUNT}
              onBack={onBack}
            />
            {step === "pick" && (
              <PickStep
                day={day}
                onDay={setDay}
                picked={state.picked}
                onToggle={k => dispatch({ type: "toggle", site: k })}
                onNext={() => dispatch({ type: "next" })}
              />
            )}
            {step === "pump" && (
              <PumpStep
                pump={start.pump}
                onNext={() => dispatch({ type: "next" })}
                onMeasureAnyway={() => dispatch({ type: "measureAnyway" })}
                onClose={() => setClosing(true)}
              />
            )}
            {step === "weight" && (
              <WeightStep
                kg={state.weighInKg}
                today={start.today}
                onChange={kg => dispatch({ type: "setWeight", kg })}
                onSkip={() => {
                  if (state.weighInKg != null) dispatch({ type: "setWeight", kg: null });
                  dispatch({ type: "next" });
                }}
                onNext={() => dispatch({ type: "next" })}
              />
            )}
            {typeof step === "object" && site && (
              <SiteStep
                // A fresh step per site and pass, so its fields start from that pass's readings
                key={`${site}.${step.pass}.${state.redo ?? ""}`}
                site={site}
                initial={Object.fromEntries(
                  sidesOf(site).map(side => {
                    const r = state.values[`${site}.${side}`];
                    return [side, (step.pass === 1 ? r?.cm : r?.cm2) ?? null];
                  })
                )}
                last={Object.fromEntries(
                  sidesOf(site).map(side => [side, lastCalm(start.entries, site, side)?.cm ?? null])
                )}
                onChange={(side, cm) => dispatch({ type: "setValue", site, side, cm })}
                onSkip={() => dispatch({ type: "skipSite" })}
                onNext={() => dispatch({ type: "next" })}
              />
            )}
            {step === "summary" && (
              <SummaryStep
                now={start.now}
                rows={rows}
                sinceAt={start.lastCalmSession?.at ?? null}
                pumped={state.pumped}
                weightWaist={weightAndWaist(weightChange, waistChange)}
                canSave={values.length > 0}
                canMeasureAgain={!state.pass2}
                onRedo={k => dispatch({ type: "redo", site: k })}
                onSave={save}
                onMeasureAgain={() => dispatch({ type: "measureAgain" })}
              />
            )}
          </>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
