export function legacyTickMayAdvance(
  activeTerminal: { id: string } | null,
  openTrip: { session_id: string | null } | null,
): boolean {
  return !activeTerminal?.id && !openTrip?.session_id;
}