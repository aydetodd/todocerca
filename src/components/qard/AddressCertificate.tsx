import { openInternalComposer } from "@/lib/internalCompose";
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Award, Download, Edit3, Loader2, MessageCircle, Printer, Save, Share2, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import {
  describeCertificateLevel,
  WARNING_30X30,
  willTrigger30x30,
  type AddressFields,
  type AddressRecord,
} from '../../../supabase/functions/_shared/addressCertificate';
import { useQardAddresses } from './QardDocument';
import AddressCertificatePreview from './AddressCertificatePreview';

const SUPABASE_BASE = (import.meta.env['VITE_SUPABASE_URL'] as string | undefined) || 'https://kijwxiumskwztbjahuhv.supabase.co';
const SUPABASE_KEY = (import.meta.env['VITE_SUPABASE_PUBLISHABLE_KEY'] as string | undefined) || '';

const EMPTY_FIELDS: AddressFields = { calle: '', numero: '', colonia: '', cp: '', municipio: '', estado: '' };
const FORM_FIELDS: { key: keyof AddressFields; label: string; wide?: boolean }[] = [
  { key: 'calle', label: 'Calle', wide: true },
  { key: 'numero', label: 'Número exterior / interior' },
  { key: 'cp', label: 'Código postal' },
  { key: 'colonia', label: 'Colonia', wide: true },
  { key: 'municipio', label: 'Municipio' },
  { key: 'estado', label: 'Estado' },
];

type IssuedCertificate = {
  blob: Blob;
  token: string;
  pdfHash: string;
  issuedAt: string;
  holderName: string;
};

function AddressForm({
  number,
  existing,
  onSaved,
  onCancel,
}: {
  number: string;
  existing?: AddressRecord;
  onSaved: () => Promise<void>;
  onCancel?: () => void;
}) {
  const [form, setForm] = useState<AddressFields>(() =>
    existing
      ? { calle: existing.calle, numero: existing.numero, colonia: existing.colonia, cp: existing.cp, municipio: existing.municipio, estado: existing.estado }
      : { ...EMPTY_FIELDS },
  );
  const [busy, setBusy] = useState(false);
  const [confirm30x30, setConfirm30x30] = useState(false);
  const [err, setErr] = useState('');

  const triggers30x30 = willTrigger30x30(existing, number, form);
  const invalid = !/^\d{5}$/.test(form.cp) || FORM_FIELDS.some(f => !form[f.key].trim());

  const submit = async (confirmed = false) => {
    if (triggers30x30 && !confirmed) {
      setConfirm30x30(true);
      return;
    }
    setBusy(true);
    setErr('');
    try {
      const { error } = await supabase.rpc('qard_domicilio_guardar', { _qard: number, _address: form });
      if (error) throw error;
      setConfirm30x30(false);
      toast({
        title: triggers30x30 ? 'Protocolo 30x30 activado' : 'Domicilio registrado',
        description: triggers30x30
          ? 'El nivel bajó a 1/3. Día 0 de 30 · 0 testigos de 30 validados.'
          : 'Nivel 1/3 Autodeclarado. Ya puedes generar tu Certificado de Domicilio.',
      });
      await onSaved();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudo guardar el domicilio.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="space-y-3" onSubmit={e => { e.preventDefault(); void submit(); }}>
      <div className="grid grid-cols-2 gap-3">
        {FORM_FIELDS.map(f => (
          <div key={f.key} className={f.wide ? 'col-span-2 space-y-1' : 'min-w-0 space-y-1'}>
            <Label htmlFor={`cert-addr-${f.key}`}>{f.label}</Label>
            <Input
              id={`cert-addr-${f.key}`}
              value={form[f.key]}
              maxLength={f.key === 'cp' ? 5 : 160}
              inputMode={f.key === 'cp' ? 'numeric' : 'text'}
              required
              disabled={busy}
              onChange={e => {
                setConfirm30x30(false);
                const v = f.key === 'cp' ? e.target.value.replace(/\D/g, '') : e.target.value;
                setForm(prev => ({ ...prev, [f.key]: v }));
              }}
            />
          </div>
        ))}
      </div>
      {triggers30x30 && (
        <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs font-medium text-destructive">
          {WARNING_30X30}
        </div>
      )}
      {err && <p role="alert" className="text-xs text-destructive">{err}</p>}
      {confirm30x30 ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="destructive" disabled={busy} onClick={() => void submit(true)}>
            Sí, cambiar y activar 30x30
          </Button>
          <Button type="button" variant="outline" disabled={busy} onClick={() => setConfirm30x30(false)}>
            Cancelar
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy || invalid}>
            <Save className="h-4 w-4 mr-2" />
            {busy ? 'Guardando…' : 'Guardar domicilio'}
          </Button>
          {onCancel && (
            <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>
              Cancelar
            </Button>
          )}
        </div>
      )}
    </form>
  );
}

export function AddressCertificateControl({ number }: { number: string }) {
  const ctx = useQardAddresses();
  const [modalMode, setModalMode] = useState<'closed' | 'register' | 'certificate' | 'edit'>('closed');
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [issued, setIssued] = useState<IssuedCertificate | null>(null);

  const address = ctx?.addresses.get(number);
  const isPrincipal = number.endsWith('00');
  const info = describeCertificateLevel(address, isPrincipal);
  const unavailable = !ctx || ctx.loading || ctx.error;

  const generatePdf = useCallback(async () => {
    setLoadingPdf(true);
    setPdfError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('Inicia sesión para generar el certificado.');
      const res = await fetch(`${SUPABASE_BASE}/functions/v1/qard-certificado-domicilio`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
          ...(SUPABASE_KEY ? { apikey: SUPABASE_KEY } : {}),
        },
        body: JSON.stringify({ qard: number }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ? String(body.error) : 'No se pudo generar el Certificado de Domicilio.');
      }
      const ct = (res.headers.get('Content-Type') ?? '').toLowerCase();
      const buf = await res.arrayBuffer();
      const head = new TextDecoder('ascii').decode(new Uint8Array(buf.slice(0, 5)));
      if (!ct.includes('application/pdf') || head !== '%PDF-') {
        throw new Error('El emisor no devolvió un PDF válido.');
      }
      const token = res.headers.get('X-Certificate-Token') ?? '';
      const pdfHash = res.headers.get('X-Certificate-Hash') ?? '';
      const issuedAt = res.headers.get('X-Certificate-Issued-At') ?? new Date().toISOString();
      const rawHolder = res.headers.get('X-Certificate-Holder') ?? '';
      const holderName = rawHolder ? decodeURIComponent(rawHolder) : 'Titular TodoCerca';
      setIssued({ blob: new Blob([buf], { type: 'application/pdf' }), token, pdfHash, issuedAt, holderName });
    } catch (e) {
      setPdfError(e instanceof Error ? e.message : 'No se pudo generar el certificado.');
    } finally {
      setLoadingPdf(false);
    }
  }, [number]);

  useEffect(() => {
    if (modalMode === 'certificate' && !issued && !loadingPdf && !pdfError) {
      void generatePdf();
    }
  }, [modalMode, issued, loadingPdf, pdfError, generatePdf]);

  if (!/^\d{16}$/.test(number)) return null;

  const handleOpen = () => {
    if (info.level === 0) {
      setModalMode('register');
      return;
    }
    setIssued(null);
    setPdfError('');
    setModalMode('certificate');
  };

  const savePdf = () => {
    if (!issued) return;
    const url = URL.createObjectURL(issued.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'TodoCerca-Certificado-Domicilio.pdf';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  const shareNative = async () => {
    if (!issued) return;
    const file = new File([issued.blob], 'TodoCerca-Certificado-Domicilio.pdf', { type: 'application/pdf' });
    const verifyUrl = `https://todocerca.mx/verificar/domicilio/${issued.token}`;
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title: 'Certificado de Domicilio TodoCerca', text: `Verifica su autenticidad en ${verifyUrl}`, files: [file] });
        return;
      }
      if (navigator.share) {
        await navigator.share({ title: 'Certificado de Domicilio TodoCerca', text: 'Certificado de Domicilio TodoCerca', url: verifyUrl });
        return;
      }
      savePdf();
      toast({ title: 'PDF descargado', description: 'Tu navegador no ofrece menú nativo de compartir; el archivo quedó guardado.' });
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return;
      savePdf();
    }
  };

  const shareInternal = async () => {
    if (!issued) return;
    const file = new File([issued.blob], 'TodoCerca-Certificado-Domicilio.pdf', { type: 'application/pdf' });
    const verifyUrl = `https://todocerca.mx/verificar/domicilio/${issued.token}`;
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ title: 'Certificado de Domicilio TodoCerca', text: `Certificado de Domicilio TodoCerca · Verificar: ${verifyUrl}`, files: [file] });
        return;
      } catch (e) {
        if (e instanceof Error && e.name === 'AbortError') return;
      }
    }
    const text = encodeURIComponent(`Certificado de Domicilio TodoCerca · Verificación pública: ${verifyUrl}`);
    openInternalComposer(decodeURIComponent(text));
  };

  const printPdf = () => {
    if (!issued) return;
    const url = URL.createObjectURL(issued.blob);
    const win = window.open(url, '_blank', 'noopener,noreferrer');
    if (!win) {
      window.print();
    }
    setTimeout(() => URL.revokeObjectURL(url), 120000);
  };

  const tone =
    info.level === 3
      ? 'qard-document-verified'
      : info.level === 2
        ? 'qard-document-liveness'
        : info.level === 1
          ? 'qard-document-pending'
          : 'text-muted-foreground opacity-60';

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className={`shrink-0 ${tone}`}
        disabled={unavailable}
        title="Generar Comprobante de Domicilio"
        aria-label="Generar Comprobante de Domicilio"
        onClick={handleOpen}
      >
        <Award className="h-4 w-4" />
      </Button>

      <Dialog open={modalMode === 'register' || modalMode === 'edit'} onOpenChange={open => { if (!open) setModalMode('closed'); }}>
        <DialogContent className="max-w-md max-h-[88dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{modalMode === 'register' ? 'Registra tu domicilio primero' : 'Cambiar domicilio'}</DialogTitle>
          </DialogHeader>
          {modalMode === 'register' && (
            <p className="text-sm text-muted-foreground">
              Esta tarjeta tiene nivel 0/3. Registra tu dirección para poder generar tu Certificado de Domicilio.
            </p>
          )}
          <AddressForm
            number={number}
            existing={address}
            onCancel={() => setModalMode('closed')}
            onSaved={async () => {
              await ctx?.reload();
              setIssued(null);
              setPdfError('');
              setModalMode('certificate');
            }}
          />
        </DialogContent>
      </Dialog>

      {modalMode === 'certificate' &&
        createPortal(
          <div className="fixed inset-0 z-[100] bg-background overflow-y-auto px-4 py-6" role="dialog" aria-modal="true" aria-label="Certificado de Domicilio">
            <div className="max-w-2xl mx-auto space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" disabled={!issued || loadingPdf} onClick={() => void shareNative()}>
                    <Share2 className="h-4 w-4 mr-1.5" />Compartir
                  </Button>
                  <Button size="sm" variant="outline" disabled={!issued || loadingPdf} onClick={() => void shareInternal()}>
                    <MessageCircle className="h-4 w-4 mr-1.5" />Mensajes
                  </Button>
                  <Button size="sm" variant="outline" disabled={!issued || loadingPdf} onClick={savePdf}>
                    <Download className="h-4 w-4 mr-1.5" />Guardar
                  </Button>
                  <Button size="sm" variant="outline" disabled={!issued || loadingPdf} onClick={printPdf}>
                    <Printer className="h-4 w-4 mr-1.5" />Imprimir
                  </Button>
                  <Button size="sm" variant="ghost" disabled={loadingPdf} onClick={() => setModalMode('edit')}>
                    <Edit3 className="h-4 w-4 mr-1.5" />Cambiar domicilio
                  </Button>
                </div>
                <Button size="icon" variant="ghost" aria-label="Cerrar certificado" onClick={() => setModalMode('closed')}>
                  <X className="h-5 w-5" />
                </Button>
              </div>

              {loadingPdf ? (
                <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
                  <Loader2 className="h-7 w-7 animate-spin" />
                  <p className="text-sm">Sellando Certificado de Domicilio en el Libro Inmutable…</p>
                </div>
              ) : pdfError ? (
                <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-5 text-center space-y-3">
                  <p role="alert" className="text-sm font-medium text-destructive">{pdfError}</p>
                  <Button variant="outline" size="sm" onClick={() => void generatePdf()}>Reintentar</Button>
                </div>
              ) : issued && address ? (
                <AddressCertificatePreview
                  holderName={issued.holderName}
                  address={address}
                  isPrincipal={isPrincipal}
                  issuedAt={issued.issuedAt}
                  verificationToken={issued.token}
                />
              ) : null}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}