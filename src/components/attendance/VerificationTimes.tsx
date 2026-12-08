import { ClipboardCheck, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function VerificationTimes({ dayName, value, onChange }: { dayName: string; value: string[]; onChange: (value: string[]) => void }) {
  return <div className="border-t border-border pt-3 mt-3">
    <div className="flex flex-wrap justify-between items-center gap-2"><span className="text-sm font-medium flex items-center gap-1"><ClipboardCheck className="h-4 w-4" />Verificación de presencia</span><Button type="button" variant="outline" size="icon" title="Añadir hora de verificación" aria-label={`Añadir verificación de ${dayName}`} disabled={value.length >= 48} onClick={() => onChange([...value, ''])}><Plus className="h-4 w-4" /></Button></div>
    <div className="space-y-2 mt-2">{value.map((time, index) => <div key={index} className="flex items-center gap-2"><Input type="time" required aria-label={`Verificación ${index + 1} de ${dayName}`} value={time} className="min-w-0 flex-1 h-11" onChange={event => onChange(value.map((item, i) => i === index ? event.target.value : item))} /><Button type="button" variant="ghost" size="icon" title="Quitar verificación" aria-label={`Quitar verificación ${index + 1} de ${dayName}`} onClick={() => onChange(value.filter((_, i) => i !== index))}><Trash2 className="h-4 w-4 text-destructive" /></Button></div>)}</div>
  </div>;
}