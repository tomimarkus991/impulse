import React, { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { loadDayLogs, loadOngoing, onBodyLogChange, type LoggedBody } from "../../db/bodyLog";
import { loadDayPain, saveDayPain } from "../../db/pain";
import { logLines } from "../../workout/bodyLog";
import type { PainEntry } from "../../workout/pain";
import { painSpotLabel } from "../../workout/setTags";
import { DayPainSheet } from "../calendar/DayPainSheet";
import { P } from "../P";
import { Icon, type IconName } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";
import { GoneSheet } from "./GoneSheet";
import { LoggedFigure } from "./LoggedFigure";

const Label = ({ children }: { children: string }) => (
  <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">{children}</P>
);

const Row = ({
  icon,
  title,
  sub,
  onPress,
  onGone,
  children,
}: {
  icon: IconName;
  title: string;
  sub?: string;
  onPress: () => void;
  onGone?: () => void;
  /** Shown under the lines, across the row */
  children?: React.ReactNode;
}) => (
  <Pressable
    accessibilityRole="button"
    onPress={onPress}
    className="gap-3 rounded-[14px] bg-[#2c2c2b] px-4 py-3"
  >
    <View className="flex-row items-center gap-3">
      <View className="flex-1">
        <View className="flex-row items-center gap-1.5">
          <Icon name={icon} size={16} />
          <P className="flex-shrink text-[15px]" fontFamily="Rubik-SemiBold">
            {title}
          </P>
        </View>
        {sub && <P className="text-[13px] text-[#8e8e93]">{sub}</P>}
      </View>
      {onGone && <RealButton size="pill" variant="neutral" title="It's gone" onPress={onGone} />}
    </View>
    {children}
  </Pressable>
);

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type Lists = { day: LoggedBody[]; ongoing: LoggedBody[]; old: PainEntry[] };
const EMPTY: Lists = { day: [], ongoing: [], old: [] };

/**
 * A day's body logs: the ones that started on `date`, the ones still there from before, and pain
 * logged with the old Log pain (no log), which still opens the old sheet so it stays editable.
 * Tapping a log hands it to `onEdit`: the list sits inside a day sheet that unmounts while an end
 * is picked on the month, so the edit sheet must live outside it.
 */
export const DayLogList = ({
  date,
  onEdit,
}: {
  date: string;
  onEdit: (logged: LoggedBody) => void;
}) => {
  const [lists, setLists] = useState<Lists>(EMPTY);
  const [goneId, setGoneId] = useState<string | null>(null);
  const [editingOld, setEditingOld] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let live = true;
    Promise.all([loadDayLogs(date), loadOngoing(date), loadDayPain(date, null)]).then(
      ([day, ongoing, old]) => live && setLists({ day, ongoing, old })
    );
    return () => {
      live = false;
    };
  }, [date, version]);

  useEffect(() => {
    const off = onBodyLogChange(() => setVersion(v => v + 1));
    return () => {
      off();
    };
  }, []);

  const { day, ongoing, old } = lists;
  const now = new Date();
  const row = (l: LoggedBody) => {
    const { icon, title, sub } = logLines(l.log, l.spots, now);
    return (
      <Row
        key={l.log.id}
        icon={icon}
        title={title}
        sub={sub}
        onPress={() => onEdit(l)}
        onGone={l.log.status === "ongoing" ? () => setGoneId(l.log.id) : undefined}
      >
        {/* A massage often covers many areas: the figure shows where, in place of a long list */}
        {l.log.kind === "massage" && l.spots.length > 0 && <LoggedFigure spots={l.spots} />}
      </Row>
    );
  };

  return (
    <>
      {(day.length > 0 || old.length > 0) && (
        <View className="gap-2">
          <Label>Logged this day</Label>
          {day.map(row)}
          {old.length > 0 && (
            <Row
              icon="pain"
              title={`${old.map(s => `${cap(painSpotLabel(s))} ${s.score}`).join(", ")} · logged before`}
              onPress={() => setEditingOld(true)}
            />
          )}
        </View>
      )}
      {ongoing.length > 0 && (
        <View className="gap-2">
          <Label>Still there</Label>
          {ongoing.map(row)}
        </View>
      )}
      {goneId && <GoneSheet logId={goneId} onClose={() => setGoneId(null)} />}
      {editingOld && (
        <DayPainSheet
          date={date}
          workoutId={null}
          onClose={() => setEditingOld(false)}
          onSave={entries => {
            saveDayPain(date, null, entries);
            setEditingOld(false);
            // Old rows aren't body logs, so no change event reloads them
            setVersion(v => v + 1);
          }}
        />
      )}
    </>
  );
};
