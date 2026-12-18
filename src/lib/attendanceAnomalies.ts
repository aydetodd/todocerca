export type AnomalyPerson = { id: string; name: string; position: string; department: string };

export type AttendanceAnomaly = {
  id: string;
  employee: AnomalyPerson;
  other: AnomalyPerson;
  gap_seconds: number;
  occurrences: number;
  repeat_count: number;
  occurred_at: string;
  status: 'pending' | 'verified' | 'absent';
  resolved_at: string | null;
};

export const anomalyStatus = (status: AttendanceAnomaly['status']) =>
  status === 'verified' ? 'Verificado / Correcto' : status === 'absent' ? 'Ausente en puesto' : 'Pendiente';

export const anomalyPost = (person: AnomalyPerson) => [person.position, person.department].filter(Boolean).join(' · ');

export const isRepeatAnomaly = (anomaly: AttendanceAnomaly) => anomaly.occurrences >= anomaly.repeat_count;

export const pendingAnomalies = (list: AttendanceAnomaly[]) => list.filter(anomaly => anomaly.status === 'pending');
