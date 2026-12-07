import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { companySchema, type AttendanceCompanyData } from '@/lib/attendance';

type Props = {
  initialValues?: AttendanceCompanyData;
  busy: boolean;
  submitLabel: string;
  onSubmit: (data: AttendanceCompanyData) => Promise<void>;
  onError: (message: string) => void;
};

export default function AttendanceCompanyForm({ initialValues, busy, submitLabel, onSubmit, onError }: Props) {
  const [values, setValues] = useState(initialValues ?? { name: '', holder_name: '', rfc: '', address: '' });
  return <form className="space-y-4 max-w-md" onSubmit={event => {
    event.preventDefault();
    const parsed = companySchema.safeParse(values);
    if (!parsed.success) { onError(parsed.error.issues[0]?.message ?? 'Completa los cuatro campos.'); return; }
    void onSubmit(parsed.data);
  }}>
    <div><Label htmlFor="company-name">Nombre o Razón Social</Label><Input id="company-name" required maxLength={120} disabled={busy} value={values.name} onChange={event => setValues({ ...values, name: event.target.value })} /></div>
    <div><Label htmlFor="company-holder">Nombre completo del titular (Cuenta 00)</Label><Input id="company-holder" required maxLength={120} disabled={busy} autoComplete="name" value={values.holder_name} onChange={event => setValues({ ...values, holder_name: event.target.value })} /><p className="text-sm text-muted-foreground mt-1">La persona que registra la empresa: apoderado, contador o gerente.</p></div>
    <div><Label htmlFor="company-rfc">RFC</Label><Input id="company-rfc" required minLength={12} maxLength={13} disabled={busy} autoCapitalize="characters" value={values.rfc} onChange={event => setValues({ ...values, rfc: event.target.value.toUpperCase().replace(/\s/g, '') })} /></div>
    <div><Label htmlFor="company-address">Dirección</Label><Input id="company-address" required maxLength={500} disabled={busy} value={values.address} onChange={event => setValues({ ...values, address: event.target.value })} /></div>
    <Button type="submit" disabled={busy}>{submitLabel}</Button>
  </form>;
}