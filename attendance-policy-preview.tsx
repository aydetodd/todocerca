import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AttendanceManagement } from './src/pages/Attendance';
import './src/index.css';

const shift = { id: 's', name: 'Matutino', start_time: '08:00', end_time: '18:00', break_start: '13:00', break_end: '14:00', automatic_break: false, working_days: [5], day_schedules: [{ day: 5, start_time: '08:00', end_time: '18:00', break_start: '13:00', break_end: '14:00', verification_times: [] }], rest_weekday: 0, bank_policy: 'strict', use_company_grace_policy: false, entry_grace_minutes: 10, break_grace_minutes: 5, return_grace_minutes: 10, exit_grace_minutes: 0 };
const snapshot = { role: 'owner', name: 'Empresa de prueba visual', now: '2026-12-12T12:00:00-07:00', company_policy: { entry_grace_minutes: 15, break_grace_minutes: 15, return_grace_minutes: 15, exit_grace_minutes: 15, weekly_double_overtime_limit_minutes: 540, overtime_double_factor: 2, overtime_triple_factor: 3 }, company_data: { name: 'Empresa de prueba visual', holder_name: 'Titular', rfc: 'AAA010101AA0', address: 'Dirección' }, shifts: [shift], employees: [], events: [], last_events: [], members: [], axes: [], slots: [], time_bank: [], time_bank_approvals: [], test_mode: true, test_epoch: 0, capacity: 0, available_slots: 0 };
function Preview() {
  const [error, setError] = useState('');
  const state = { snapshot, company: 'c', setError, refresh: async () => {}, directory: async () => {} };
  return <main className="mx-auto max-w-7xl p-4 pb-40"><AttendanceManagement state={state as never} />{error && <p role="alert" className="text-destructive">{error}</p>}</main>;
}
createRoot(document.getElementById('root')!).render(<Preview />);
