import { differenceInCalendarDays, format } from "date-fns";
import React, { useCallback, useEffect, useState } from "react";
import { AppState, View } from "react-native";
import { loadOngoing, markGone, reopenLog, type LoggedBody } from "../../db/bodyLog";
import { setStillThereAskedOn, stillThereAskedOn } from "../../settings/stillThereAsked";
import { fromYmd, ymd } from "../../workout/guardrails/history";
import { painSpotLabel } from "../../workout/setTags";
import { lastedFrom, lastedText, stillThereLogs } from "../../workout/stillThere";
import { painScoreColor } from "../guardrails/StartCardParts";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** One log: its spots, since when, the worst score, and Still there / It's gone, or Gone with Undo */
const LogRow = ({
  logged,
  gone,
  now,
  onStill,
  onGone,
  onUndo,
}: {
  logged: LoggedBody;
  gone: boolean;
  now: Date;
  onStill: () => void;
  onGone: () => void;
  onUndo: () => void;
}) => {
  const { log, spots } = logged;
  const days = differenceInCalendarDays(now, fromYmd(log.date));
  const since = `Since ${format(fromYmd(log.date), "d MMM")}${days > 1 ? ` · ${days} days` : ""}`;
  const score = Math.max(0, ...spots.map(s => s.score));
  return (
    <View className="gap-2.5 rounded-2xl bg-[#2c2c2b] p-3">
      <View className="flex-row items-start gap-2">
        <View className="flex-1">
          <P className="text-base" fontFamily="Rubik-Bold">
            {spots.map(s => cap(painSpotLabel(s))).join(", ")}
          </P>
          <P className="text-[13px] text-[#a1a1a6]">{since}</P>
        </View>
        {log.kind === "pain" && score > 0 && (
          <View className="rounded-[10px] bg-[#151515] px-2 py-0.5">
            <P fontFamily="Rubik-Bold" style={{ color: painScoreColor(score) }}>
              {`${score}/10`}
            </P>
          </View>
        )}
      </View>
      {gone ? (
        <View className="flex-row items-center justify-between">
          <P className="text-[14px] text-[#8fe0a8]" fontFamily="Rubik-SemiBold">
            {`✓ Gone · ${lastedText(log.date, now)}`}
          </P>
          <RealButton size="pillSm" variant="neutral" title="Undo" onPress={onUndo} />
        </View>
      ) : (
        <View className="flex-row gap-2">
          <View className="flex-1">
            <RealButton size="pill" variant="neutral" title="Still there" onPress={onStill} />
          </View>
          <View className="flex-1">
            <RealButton size="pill" variant="success" title="It's gone" onPress={onGone} />
          </View>
        </View>
      )}
    </View>
  );
};

/**
 * "Still there?" on opening the app, once a day: each pain or off log still there from before today
 * gets Still there (hidden until tomorrow) or It's gone, saved at once with how long it lasted
 * counted from its start. Closing the sheet counts as Still there for today.
 */
export const StillThereSheet = () => {
  const [logs, setLogs] = useState<LoggedBody[]>([]);
  // Answered here: hidden (Still there) or gone (shown with Undo)
  const [still, setStill] = useState<Set<string>>(new Set());
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [now, setNow] = useState(() => new Date());

  const check = useCallback(async () => {
    const at = new Date();
    const due = stillThereLogs(await loadOngoing(ymd(at)), stillThereAskedOn(), at);
    if (!due.length) return;
    setStillThereAskedOn(ymd(at));
    setNow(at);
    setStill(new Set());
    setGone(new Set());
    setLogs(due);
  }, []);

  useEffect(() => {
    check();
    const sub = AppState.addEventListener("change", s => s === "active" && check());
    return () => sub.remove();
  }, [check]);

  const close = () => setLogs([]);
  const shown = logs.filter(l => !still.has(l.log.id));
  // Every log answered: the sheet goes by itself, after the last Gone line shows a moment
  const answered = logs.length > 0 && shown.every(l => gone.has(l.log.id));
  useEffect(() => {
    if (!answered) return;
    const t = setTimeout(close, 900);
    return () => clearTimeout(t);
  }, [answered]);

  if (!logs.length) return null;
  return (
    <Sheet visible onClose={close}>
      <View>
        <P className="text-xl" fontFamily="Rubik-SemiBold">
          Still there?
        </P>
        <P className="text-[14px] text-[#a1a1a6]">
          You logged these and haven't said they're gone.
        </P>
      </View>
      {shown.map(l => (
        <LogRow
          key={l.log.id}
          logged={l}
          now={now}
          gone={gone.has(l.log.id)}
          onStill={() => setStill(s => new Set([...s, l.log.id]))}
          onGone={() => {
            markGone(l.log.id, lastedFrom(l.log.date, now), now);
            setGone(s => new Set([...s, l.log.id]));
          }}
          onUndo={() => {
            reopenLog(l.log.id);
            setGone(s => new Set([...s].filter(id => id !== l.log.id)));
          }}
        />
      ))}
    </Sheet>
  );
};
