import { exerciseById } from './exercises';
import { shiftDay } from './nutrition';
import { nextPlanDay } from './planGenerator';
import { localDay } from './readiness';
import type { Plan, PlanDay, WorkoutLog } from './types';

/** Wochentag eines Datums (YYYY-MM-DD), Mo = 0 */
export const weekdayOf = (date: string) => (new Date(`${date}T12:00:00`).getDay() + 6) % 7;

/** Montag der Woche, in der das Datum liegt */
export const mondayOf = (date: string) => shiftDay(date, -weekdayOf(date));

export const logsOn = (logs: WorkoutLog[], date: string) => logs.filter((l) => localDay(new Date(l.date)) === date);

/** Vorgeschlagener Trainingstag ab heute. Vergangenes gilt nie als verpasst, der Plan rückt einfach weiter. */
export function isPlannedDay(plan: Plan | null, logs: WorkoutLog[], date: string, today: string): boolean {
  if (!plan || date < today || !plan.suggestedWeekdays.includes(weekdayOf(date))) return false;
  return date !== today || logsOn(logs, today).length === 0;
}

/** Welche Einheit an einem kommenden Tag voraussichtlich dran ist. null = kein Trainingstag. */
export function sessionOn(plan: Plan, logs: WorkoutLog[], date: string, today: string): PlanDay | null {
  if (!isPlannedDay(plan, logs, date, today)) return null;
  let index = plan.days.findIndex((d) => d.id === nextPlanDay(plan, logs).id);
  for (let d = today; d < date; d = shiftDay(d, 1)) if (isPlannedDay(plan, logs, d, today)) index++;
  return plan.days[index % plan.days.length];
}

/** Alle Einheiten in der Reihenfolge, in der sie drankommen, mit dem vorgeschlagenen Datum (fehlt bei Schichtdienst) */
export function upcoming(plan: Plan, logs: WorkoutLog[], today: string): { day: PlanDay; date?: string }[] {
  const first = plan.days.findIndex((d) => d.id === nextPlanDay(plan, logs).id);
  let date = today;
  return plan.days.map((_, i) => {
    const day = plan.days[(first + i) % plan.days.length];
    if (!plan.suggestedWeekdays.length) return { day };
    while (!isPlannedDay(plan, logs, date, today)) date = shiftDay(date, 1);
    const at = date;
    date = shiftDay(date, 1);
    return { day, date: at };
  });
}

/**
 * Übung dauerhaft in einer Einheit ersetzen. Sätze und Pause bleiben.
 * Wechselt die Zählweise (Sekunden oder Wiederholungen), gilt der übliche Startwert.
 */
export function swapExercise(day: PlanDay, from: string, to: string): PlanDay {
  if (day.exercises.some((e) => e.exerciseId === to)) return day;
  const timed = (id: string) => !!exerciseById(id)?.timed;
  return {
    ...day,
    exercises: day.exercises.map((e) =>
      e.exerciseId !== from ? e : { ...e, exerciseId: to, reps: timed(from) === timed(to) ? e.reps : timed(to) ? 30 : 10 },
    ),
  };
}
