export type PresenceRound = { shift_id: string; shift_name: string; scheduled_at: string; ends_at: string; verified: number; expected: number | null };
export type PresencePerson = { id: string; name: string; department: string; occurred_at: string | null };
export const presenceRoundKey = (round: PresenceRound) => `${round.shift_id}|${round.scheduled_at}`;
export function presenceRoundState(round: PresenceRound, now: number) {
  if (now < Date.parse(round.scheduled_at)) return 'scheduled';
  if (now >= Date.parse(round.ends_at)) return 'closed';
  return 'open';
}