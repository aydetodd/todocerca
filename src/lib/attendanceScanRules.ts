import type { AttendanceAction, EventAction } from './attendance';

const closingActions: EventAction[] = ['exit', 'extra_exit', 'remote_end'];
const duplicateMessages: Record<AttendanceAction, string> = {
  entry: 'La entrada ya estaba registrada. No se repitió.',
  break: 'El descanso ya estaba registrado. No se repitió.',
  return: 'El regreso ya estaba registrado. No se repitió.',
  exit: 'La salida ya estaba registrada. No se repitió.',
  rest_start: 'El inicio de reposo ya estaba registrado. No se repitió.',
  rest_end: 'El fin de reposo ya estaba registrado. No se repitió.',
};

/**
 * La base de datos aplica esta misma regla con la jornada bloqueada.
 * La copia local evita reenviar lecturas repetidas mientras la terminal sigue abierta.
 */
export function attendanceScanSequenceError(
  requested: AttendanceAction,
  lastAction: EventAction | null | undefined,
  alreadyRecorded = false,
): string | null {
  if ((alreadyRecorded && ['entry', 'break', 'return', 'exit'].includes(requested)) || requested === lastAction) {
    return duplicateMessages[requested];
  }
  if (requested === 'entry' && lastAction && !closingActions.includes(lastAction)) {
    return duplicateMessages.entry;
  }
  if (requested === 'exit') {
    if (!lastAction) return 'Primero registra Entrada.';
    if (closingActions.includes(lastAction)) return duplicateMessages.exit;
  }
  if (requested === 'break') {
    if (!lastAction || closingActions.includes(lastAction)) return 'Primero registra Entrada.';
    if (lastAction === 'return') return duplicateMessages.break;
  }
  return null;
}
