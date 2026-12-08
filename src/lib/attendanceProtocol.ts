export type ShiftProtocol = { template_hours?: 8 | 12 | 24 | null; free_rest?: boolean | null; weekly_limit_hours?: number };
export function scheduledMinutes(start: string, end: string) {
  const minute = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
  const difference = minute(end) - minute(start);
  return difference > 0 ? difference : difference + 1440;
}
export function coverageEstimate(hours: number, presenceHours: number, effectiveHours: number, weeklyLimit: number) {
  if (![hours, presenceHours, effectiveHours, weeklyLimit].every(Number.isFinite) || hours <= 0 || presenceHours <= 0 || effectiveHours <= 0 || effectiveHours > presenceHours || weeklyLimit <= 0) throw new Error('Completa horas positivas y un reposo menor que la jornada.');
  return { presencePeople: Math.ceil(hours * effectiveHours / presenceHours / weeklyLimit), continuousPeople: Math.ceil(hours / weeklyLimit), presencePerPerson: weeklyLimit * presenceHours / effectiveHours };
}