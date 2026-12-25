import { router } from "expo-router";
import { useWindowDimensions, View } from "react-native";

import { FigureHero } from "@/components/FigureHero";
import { NoPlanCard } from "@/components/NoPlanCard";
import { NoticeCard } from "@/components/NoticeCard";
import { OpenWorkoutCard } from "@/components/OpenWorkoutCard";
import { Button, Row, Screen, Slashes, T } from "@/components/ui";
import { FEATURES } from "@/config/features";
import { exerciseById } from "@/lib/exercises";
import { entriesFor, targetsFor, total } from "@/lib/nutrition";
import { isDeloadWeek, nextPlanDay } from "@/lib/planGenerator";
import {
  checkInFor,
  localDay,
  readinessLevel,
  readinessScore,
} from "@/lib/readiness";
import { lastSetsFor, logsThisWeek, weekStreak } from "@/lib/stats";
import { suggestNext } from "@/lib/training";
import { doneSets } from "@/lib/workoutDraft";
import { todayKey, useApp } from "@/state/AppState";
import { useWorkoutDraft } from "@/state/storage";
import { spacing } from "@/theme/colors";

/** Begrüßung nach Uhrzeit: 5–10 Morgen, 11–17 Tag, 18–21 Abend, sonst Nacht. */
export function greetingKey(hour: number) {
  if (hour >= 5 && hour < 11) return "today.morning";
  if (hour >= 11 && hour < 18) return "today.afternoon";
  if (hour >= 18 && hour < 22) return "today.evening";
  return "today.night";
}

export default function Today() {
  const { t, lang, plan, profile, logs, checkins, settings, notice, nutrition } = useApp();
  const draft = useWorkoutDraft();
  const { height } = useWindowDimensions();
  const checkIn = checkInFor(checkins);
  if (!profile) return null;

  const eaten = Math.round(total(entriesFor(nutrition.diary, todayKey())).kcal);
  const target = targetsFor(profile, nutrition.goal);
  const locale = lang === "de" ? "de-DE" : "en-GB";

  const now = new Date();
  // Der Plan ist eine Reihenfolge: verpasste Tage verschieben ihn einfach.
  const day = plan && nextPlanDay(plan, logs);
  const doneToday = logs.some((l) => localDay(new Date(l.date)) === todayKey());
  const week = logsThisWeek(logs);
  const weekGoal = plan?.days.length ?? 0;
  const greeting = t(greetingKey(now.getHours()));
  const dateLabel = now.toLocaleDateString(lang === "de" ? "de-DE" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const deload = !!plan && isDeloadWeek(plan, profile, now);
  const freshWeek = week.length === 0 && logs.length > 0;
  // Hinweise und offene Trainings brauchen Platz: dann rückt der Text höher ins Bild
  const busy = !day || !!notice || (!!draft && doneSets(draft) > 0);
  const figureSpace = busy ? 150 : Math.max(180, Math.min(340, height - 520));

  // Begründete Steigerung: die erste Übung, die heute schwerer wird als letztes Mal
  const step = day?.exercises
    .map((e) => ({ e, s: suggestNext(e, lastSetsFor(logs, e.exerciseId)) }))
    .find(({ s }) => s.reason !== "first" && s.reason !== "hold");

  return (
    <Screen
      hero={
        <FigureHero figure="back" width={1.64} left={-0.3} top={-0.03} textAt={figureSpace + 20} />
      }
    >
      <View style={{ height: figureSpace }} />
      <NoticeCard />
      <OpenWorkoutCard />
      {!day ? (
        <NoPlanCard />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.sm }}>
            <T variant="label" muted>
              {greeting} · {dateLabel}
            </T>
            <T variant="hero">{day.title[lang]}</T>
            <T muted>
              {doneToday ? `${t("today.doneToday")} ` : ""}
              {`${t("today.exercises", { count: day.exercises.length })}, ${t("today.duration", { min: day.minutes })}`.replace(/\.?$/, ".")}
              {step && !doneToday
                ? ` ${t(`today.step.${step.s.reason}`, { name: exerciseById(step.e.exerciseId)?.name[lang] ?? "" })}`
                : ""}
            </T>
            {freshWeek && !doneToday && <T muted>{t("today.newWeek")}</T>}
            {day.note && (
              <T variant="small" muted>
                {day.note[lang]}
              </T>
            )}
            {deload && (
              <T variant="small" accent>
                {t("today.deload")}
              </T>
            )}
          </View>
          <Button
            title={t("today.start")}
            variant={doneToday ? "secondary" : "primary"}
            onPress={() =>
              router.push({
                pathname: "/workout/[day]",
                params: { day: day.id },
              })
            }
          />
        </View>
      )}

      <View>
        <Row
          title={t("today.readinessTile")}
          value={
            checkIn
              ? t(`recovery.levels.${readinessLevel(readinessScore(checkIn))}`)
              : t("today.readinessTodo")
          }
          onPress={() => router.push("/recovery")}
        />
        {FEATURES.nutrition && (
          <Row
            title={t("nutrition.title")}
            value={
              target
                ? t("nutrition.eatenOf", { n: eaten.toLocaleString(locale), total: target.kcal.toLocaleString(locale) })
                : eaten
                  ? `${eaten.toLocaleString(locale)} kcal`
                  : t("nutrition.todo")
            }
            onPress={() => router.push("/nutrition")}
          />
        )}
        <Row
          title={t("today.thisWeek")}
          value={
            weekGoal ? t("today.weekUnits", { done: week.length, total: weekGoal }) : String(week.length)
          }
          hint={
            weekStreak(logs) > 1
              ? `${t("today.streak")}: ${weekStreak(logs)} ${t("today.weeks")}`
              : undefined
          }
          onPress={() => router.push("/progress")}
        >
          {weekGoal > 0 && (
            <Slashes done={Math.min(week.length, weekGoal)} total={weekGoal} />
          )}
        </Row>
        {/* In den Einstellungen abschaltbar */}
        {plan && settings.vision !== false && (
          <Row
            title={t("today.visionTitle")}
            onPress={() => router.push("/camera")}
          />
        )}
      </View>
    </Screen>
  );
}
