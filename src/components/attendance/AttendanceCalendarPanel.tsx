import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { attendanceDayTypeLabel, attendanceDayTypes, calendarMonths, type AttendanceCalendarDay, type AttendanceDayType } from '@/lib/attendanceCalendar';

const weekdays = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export default function AttendanceCalendarPanel({ company, onError }: { company: string; onError: (message: string) => void }) {
 const currentYear = new Date(Date.now() - 7 * 3600000).getUTCFullYear();
 const from = `${currentYear}-01-01`;
 const to = `${currentYear + 1}-12-31`;
 const [days, setDays] = useState<AttendanceCalendarDay[]>([]);
 const [loading, setLoading] = useState(true);
 const [saving, setSaving] = useState(false);
 const [selected, setSelected] = useState<AttendanceCalendarDay | null>(null);
 const [type, setType] = useState<Exclude<AttendanceDayType, 'normal'>>('official_holiday');
 const [name, setName] = useState('');
 const load = useCallback(async () => {
  setLoading(true);
  const { data, error } = await supabase.rpc('attendance_calendar_page', { _company: company, _from: from, _to: to });
  if (error) onError('No se pudo cargar el calendario. Reintenta.');
  else setDays((data ?? []) as AttendanceCalendarDay[]);
  setLoading(false);
 }, [company, from, to, onError]);
 useEffect(() => { void load(); }, [load]);
 const months = useMemo(() => calendarMonths(days), [days]);
 const openDay = (day: AttendanceCalendarDay) => {
  setSelected(day); setType(day.day_type === 'normal' ? 'official_holiday' : day.day_type); setName(day.name ?? ''); onError('');
 };
 const save = async () => {
  if (!selected) return;
  setSaving(true); onError('');
  const { data, error } = await supabase.rpc('attendance_calendar_set', { _company: company, _day: selected.day, _day_type: type, _name: name });
  setSaving(false);
  if (error) { onError(error.message); return; }
  const saved = data as { day: string; day_type: AttendanceDayType; name: string | null };
  setDays(current => current.map(item => item.day === saved.day ? { ...item, day_type: saved.day_type, name: saved.name, custom: true } : item));
  setSelected(null);
 };
 const reset = async () => {
  if (!selected) return;
  setSaving(true); onError('');
  const { data, error } = await supabase.rpc('attendance_calendar_set', { _company: company, _day: selected.day, _day_type: 'normal', _name: '' });
  setSaving(false);
  if (error) { onError(error.message); return; }
  const saved = data as { day: string; day_type: AttendanceDayType; name: string | null };
  setDays(current => current.map(item => item.day === saved.day ? { ...item, day_type: saved.day_type, name: saved.name, custom: false } : item));
  setSelected(null);
 };
 return <section aria-label="Calendario corporativo" className="at-calendar">
  <div className="mb-5"><h2 className="text-xl font-bold flex items-center gap-2"><CalendarDays className="h-5 w-5" />Calendario {currentYear} y {currentYear + 1}</h2><p className="text-sm text-muted-foreground mt-1">Toca un día para elegir su tipo. Los festivos oficiales ya están precargados.</p></div>
  <div className="at-calendar-legend">{attendanceDayTypes.map(item => <span key={item.id} data-type={item.id}><i />{item.label}</span>)}<span data-type="normal"><i />Día Normal</span></div>
  {loading ? <p role="status">Cargando calendario…</p> : <div className="at-calendar-months">{months.map(month => <article key={month.key} className="at-calendar-month"><h3>{month.label}</h3><div className="at-calendar-weekdays">{weekdays.map(day => <span key={day}>{day}</span>)}</div><div className="at-calendar-grid">{month.days.map((day, index) => day ? <button type="button" key={day.day} data-type={day.day_type} aria-label={`${day.day}: ${attendanceDayTypeLabel(day.day_type)}${day.name ? `, ${day.name}` : ''}`} onClick={() => openDay(day)}><strong>{Number(day.day.slice(-2))}</strong>{day.name && <small>{day.name}</small>}</button> : <span key={`empty-${index}`} />)}</div></article>)}</div>}
  <Dialog open={Boolean(selected)} onOpenChange={open => { if (!open && !saving) setSelected(null); }}>
   <DialogContent className="at-modal max-w-lg max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Configurar {selected?.day}</DialogTitle></DialogHeader>
    <div className="space-y-3">{attendanceDayTypes.map(item => <button type="button" key={item.id} className="at-calendar-type" data-active={type === item.id} onClick={() => setType(item.id)}><strong>{item.label}</strong><span>{item.description}</span></button>)}</div>
    {(type === 'custom_holiday' || type === 'extraordinary_work' || type === 'unpaid_leave') && <div><Label htmlFor="calendar-day-name">Nombre o motivo</Label><Input id="calendar-day-name" maxLength={120} required={type === 'custom_holiday'} value={name} onChange={event => setName(event.target.value)} placeholder={type === 'custom_holiday' ? 'Aniversario de la empresa' : 'Opcional'} /></div>}
    <div className="flex flex-wrap justify-between gap-2"><Button type="button" variant="outline" disabled={saving || !selected?.custom} onClick={() => void reset()}>Quitar configuración</Button><Button type="button" disabled={saving || (type === 'custom_holiday' && !name.trim())} onClick={() => void save()}>{saving ? 'Guardando…' : 'Guardar día'}</Button></div>
   </DialogContent>
  </Dialog>
 </section>;
}
