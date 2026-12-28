import { addDays, differenceInCalendarDays } from "date-fns";
import React, { useState } from "react";
import { View } from "react-native";
import type { UnwellInput } from "../../db/bodyLog";
import type { SelectBodyLog } from "../../db/types";
import {
  SEVERITIES,
  SEVERITY_LABEL,
  SINCE,
  SINCE_LABEL,
  sinceDate,
  sinceLabels,
  sinceOf,
  type BodyLogStatus,
  type Severity,
  type Since,
} from "../../workout/bodyLog";
import { fromYmd, ymd } from "../../workout/guardrails/history";
import { useEndPick } from "../../hooks/EndPickContext";
import { EndsRow } from "../calendar/EndsRow";
import { P } from "../P";
import { DayCalendar } from "../ui/DayCalendar";
import { Chips } from "./Chips";

/** Unwell's accent, the blanket's teal */
export const UNWELL_TEAL = "#64D2FF";

type Still = "yes" | "mostly_gone";
const STILL = ["yes", "mostly_gone"] as const;
const STILL_LABEL: Record<Still, string> = { yes: "Yes", mostly_gone: "Mostly gone" };

const Label = ({ children, missing }: { children: string; missing?: boolean }) => (
  <View className="flex-row items-baseline gap-2">
    <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">{children}</P>
    {missing && (
      <P className="text-[13px]" fontFamily="Rubik-Medium" style={{ color: UNWELL_TEAL }}>
        pick one
      </P>
    )}
  </View>
);

/** What Save still waits for, as its title ("Pick how bad it is"); null once it can save */
export const unwellMissing = (draft: Pick<UnwellDraft, "since" | "severity" | "still">) =>
  !draft.severity
    ? "Pick how bad it is"
    : !draft.since
      ? "Pick since when"
      : !draft.still
        ? "Pick if you still feel it"
        : null;

/**
 * The three Unwell questions and what they make: since when, how bad and whether it is still
 * there, and when it went once gone. `input` is null until all three are answered. `log` fills
 * them from an existing log.
 * `day` (ymd) is the day being logged, today unless a past calendar day was picked: Since counts
 * back from it.
 */
export const useUnwellDraft = (
  log?: Pick<SelectBodyLog, "date" | "severity" | "status" | "goneOn">,
  day: string = ymd(new Date())
) => {
  const past = day < ymd(new Date());
  const [since, setSince] = useState<Since | null>(log ? sinceOf(log.date, day) : "today");
  // The day Earlier picked; 3 days before `day` until one is picked
  const [earlier, setEarlier] = useState(log?.date ?? ymd(addDays(fromYmd(day), -3)));
  const [severity, setSeverity] = useState<Severity | null>(
    (log?.severity as Severity | null) ?? null
  );
  // Unwell on a past day has usually passed, as a past day's pain defaults to gone. A new log
  // there isn't asked at all: it is gone, with its Ended day. Editing a log still asks
  const askStill = !past || !!log;
  const [still, setStill] = useState<Still | null>(
    log ? (log.status === "gone" ? "mostly_gone" : "yes") : past ? "mostly_gone" : "yes"
  );
  // The Ended day tapped on the month; until then a gone log's own, today for one still there,
  // else its first day
  const [endedPick, setEnded] = useState<string | null>(null);
  const today = ymd(new Date());
  const date = since ? sinceDate(since, day, earlier) : day;
  const fallback = log ? (log.status === "gone" ? (log.goneOn ?? log.date) : today) : date;
  const picked = endedPick ?? fallback;
  // Never before it started, nor after today
  const ended = picked < date ? date : picked > today ? today : picked;
  const input: UnwellInput | null =
    since && severity && still
      ? {
          date,
          severity,
          status: (still === "yes" ? "ongoing" : "gone") satisfies BodyLogStatus,
          ...(still === "mostly_gone" && { goneOn: ended }),
        }
      : null;
  return {
    day,
    since,
    setSince,
    earlier,
    setEarlier,
    severity,
    setSeverity,
    still,
    setStill,
    askStill,
    date,
    ended,
    setEnded,
    input,
  };
};

export type UnwellDraft = ReturnType<typeof useUnwellDraft>;

/**
 * How bad / Since / Still feel it? (not for a new log on a past day), as teal chips; no body spot.
 * How bad has no default, so it comes first and says "pick one" until it is picked.
 */
export const UnwellForm = ({ draft }: { draft: UnwellDraft }) => {
  const [picking, setPicking] = useState(false);
  // Ended is tapped on the month calendar, so it shows only where there is one
  const endPick = useEndPick();
  return (
    <>
      <View className="gap-2">
        <Label missing={!draft.severity}>How bad</Label>
        <Chips
          options={SEVERITIES}
          labels={SEVERITY_LABEL}
          value={draft.severity}
          color={UNWELL_TEAL}
          onChange={draft.setSeverity}
        />
      </View>
      <View className="gap-2">
        <Label>Since</Label>
        <Chips
          options={SINCE}
          labels={{
            ...sinceLabels(draft.day, new Date()),
            earlier:
              draft.since === "earlier"
                ? fromYmd(draft.earlier).toLocaleDateString(undefined, {
                    day: "numeric",
                    month: "short",
                  })
                : SINCE_LABEL.earlier,
          }}
          value={draft.since}
          color={UNWELL_TEAL}
          onChange={s => {
            draft.setSince(s);
            setPicking(s === "earlier");
          }}
        />
        {picking && (
          <DayCalendar
            value={fromYmd(draft.earlier)}
            max={fromYmd(draft.day)}
            onPick={picked => {
              setPicking(false);
              draft.setEarlier(ymd(picked));
            }}
          />
        )}
      </View>
      {draft.askStill && (
        <View className="gap-2">
          <Label>Still feel it?</Label>
          <Chips
            options={STILL}
            labels={STILL_LABEL}
            value={draft.still}
            color={UNWELL_TEAL}
            onChange={draft.setStill}
          />
        </View>
      )}
      {draft.still === "mostly_gone" && endPick && (
        <EndsRow
          label="Ended"
          start={fromYmd(draft.date)}
          days={differenceInCalendarDays(fromYmd(draft.ended), fromYmd(draft.date)) + 1}
          onChange={days => draft.setEnded(ymd(addDays(fromYmd(draft.date), days - 1)))}
          mark={{ kind: "blanket" }}
          maxDays={Infinity}
          maxDate={new Date()}
        />
      )}
    </>
  );
};
