import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { FileCheck2, FileX2, MapPin, ShieldAlert, Upload } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import {
  CERTIFICATE_STAGES,
  formatCertificateDate,
  type PublicAddressVerification,
} from '../../supabase/functions/_shared/addressCertificate';

export default function VerificarDomicilio() {
  const { hash } = useParams();
  const [result, setResult] = useState<PublicAddressVerification | null>(null);
  const [error, setError] = useState(false);
  const [fileState, setFileState] = useState<{ ok?: boolean; text: string } | null>(null);

  useEffect(() => {
    document.title = 'Verificar Certificado de Domicilio · TodoCerca';
    let active = true;
    setResult(null);
    setError(false);
    setFileState(null);
    if (!hash || !/^[a-f0-9]{64}$/.test(hash)) {
      setResult({ found: false });
      return;
    }
    void supabase.rpc('qard_certificado_domicilio_verificar', { _hash: hash }).then(({ data, error }) => {
      if (!active) return;
      setError(!!error);
      if (!error) setResult(data as PublicAddressVerification);
    });
    return () => { active = false; };
  }, [hash]);

  const level = Math.max(0, Math.min(3, Number(result?.verification_level ?? 0)));
  const summary =
    level === 3
      ? '3/3 · Domicilio Verificado'
      : level === 2
        ? result?.is_inherited
          ? '2/3 · Identidad Biométrica (Pendiente de Testigos)'
          : '2/3 · Identidad Biométrica'
        : result?.is_30x30_protocol
          ? '1/3 · Autodeclarado (En validación estricta)'
          : '1/3 · Autodeclarado';

  return (
    <main className="address-cert-scope min-h-screen bg-background px-5 py-10 pb-24 text-foreground">
      <header className="max-w-xl mx-auto border-b border-border pb-5 flex items-center gap-3">
        <img src="/icon-192.png" alt="TodoCerca" className="h-9 w-9 rounded-full object-cover" />
        <div>
          <a href="/landing" className="font-bold text-lg tracking-wide">TODOCERCA</a>
          <p className="text-xs text-muted-foreground">Libro Inmutable · Verificación Pública</p>
        </div>
      </header>

      <section className="max-w-xl mx-auto pt-8 space-y-5">
        <h1 className="text-2xl font-bold">Verificar Certificado de Domicilio</h1>

        {error ? (
          <div className="space-y-3">
            <p role="alert" className="text-destructive">No se pudo consultar el registro. Intenta nuevamente.</p>
            <Button variant="outline" onClick={() => window.location.reload()}>Reintentar</Button>
          </div>
        ) : !result ? (
          <p role="status" className="text-muted-foreground">Consultando Libro Inmutable…</p>
        ) : !result.found ? (
          <div className="space-y-3">
            <FileX2 className="h-10 w-10 text-destructive" />
            <h2 className="font-semibold text-lg">Certificado no encontrado</h2>
            <p className="text-muted-foreground">
              Este código no corresponde a un Certificado de Domicilio emitido por TodoCerca.
            </p>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <FileCheck2 className="h-10 w-10 shrink-0 qard-document-verified" />
              <div>
                <h2 className="font-semibold text-lg">Certificado auténtico emitido por TodoCerca</h2>
                {result.issued_at && (
                  <p className="text-sm text-muted-foreground">Emitido el {formatCertificateDate(result.issued_at)}.</p>
                )}
              </div>
            </div>

            {result.address_changed && (
              <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 flex items-start gap-2 text-sm text-destructive">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                <span>El domicilio de esta tarjeta fue modificado después de la emisión de este certificado.</span>
              </div>
            )}

            <div className="rounded-lg border border-border bg-muted/40 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <MapPin className="h-4 w-4 shrink-0 text-primary" />
                <span>Ubicación general: {result.municipio}, {result.estado}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Por privacidad, la consulta pública nunca muestra el nombre del titular ni la calle, número o colonia.
              </p>
            </div>

            <div className="rounded-lg border border-border p-4 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Nivel de verificación alcanzado
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {CERTIFICATE_STAGES.map(stage => {
                  const active = stage.level === level;
                  const done = stage.level < level;
                  return (
                    <div
                      key={stage.level}
                      className={`rounded-md px-2.5 py-2 text-xs text-center ${
                        active
                          ? 'address-cert-pill-active font-bold'
                          : done
                            ? 'address-cert-pill-done font-semibold'
                            : 'address-cert-pill-inactive'
                      }`}
                    >
                      {stage.label}
                    </div>
                  );
                })}
              </div>
              <p className="text-sm font-semibold">{summary}</p>
              {result.is_30x30_protocol && (
                <p className="text-xs font-medium qard-document-pending">
                  En validación estricta ({result.days_completed_30x30 ?? 0}/30 días) · Día {result.days_completed_30x30 ?? 0} de 30 · {result.witnesses_validated_30x30 ?? 0} testigos de 30 validados
                </p>
              )}
            </div>

            {result.hash_sha256 && (
              <div className="rounded-lg border border-border p-4 space-y-1">
                <p className="text-xs font-semibold text-muted-foreground">Huella criptográfica del PDF (SHA-256)</p>
                <p className="font-mono text-xs break-all">{result.hash_sha256}</p>
              </div>
            )}

            <div className="rounded-lg border border-border p-4 space-y-3">
              <label className="flex items-center gap-2 font-semibold text-sm cursor-pointer" htmlFor="verify-address-pdf">
                <Upload className="h-4 w-4" />
                Comprobar PDF original
              </label>
              <p className="text-xs text-muted-foreground">
                Selecciona el archivo PDF original para comprobar en tu dispositivo que no fue alterado. El archivo no se sube a ningún servidor.
              </p>
              <input
                id="verify-address-pdf"
                className="block w-full text-sm"
                type="file"
                accept="application/pdf,.pdf"
                onChange={async e => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > 10 * 1024 * 1024) {
                    setFileState({ ok: false, text: 'El archivo supera 10 MB.' });
                    return;
                  }
                  try {
                    const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
                    const actual = Array.from(new Uint8Array(digest))
                      .map(b => b.toString(16).padStart(2, '0'))
                      .join('');
                    if (actual === result.hash_sha256) {
                      setFileState({ ok: true, text: 'PDF auténtico: la huella SHA-256 coincide exactamente con el certificado emitido.' });
                    } else {
                      setFileState({ ok: false, text: 'El PDF no coincide: fue modificado o corresponde a otro certificado.' });
                    }
                  } catch {
                    setFileState({ ok: false, text: 'No se pudo comprobar el archivo.' });
                  }
                }}
              />
              {fileState && (
                <p role="status" className={`text-sm font-medium break-words ${fileState.ok ? 'qard-document-verified' : 'text-destructive'}`}>
                  {fileState.text}
                </p>
              )}
            </div>
          </>
        )}
      </section>
    </main>
  );
}