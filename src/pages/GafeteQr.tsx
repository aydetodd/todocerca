import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** Muestra el QR de un gafete a partir del número del enlace; no consulta datos. */
export default function GafeteQr() {
  const number = window.location.pathname.split('/').pop()?.replace(/\D/g, '') ?? '';
  const [src, setSrc] = useState('');
  useEffect(() => { if (number.length === 16) void QRCode.toDataURL(number, { errorCorrectionLevel: 'H', margin: 2, width: 600 }).then(setSrc); }, [number]);
  return <main className="min-h-screen bg-white flex flex-col items-center justify-center gap-4 p-6 text-center">
    {number.length === 16 ? <>
      {src && <img src={src} alt={`Código QR del gafete ${number}`} className="w-72 h-72" />}
      <p className="font-mono text-lg">{number.replace(/(\d{4})(?=\d)/g, '$1 ')}</p>
      <p className="text-sm text-muted-foreground">QaRd de asistencia TodoCerca · solo asistencia, sin saldo</p>
    </> : <p>Enlace de gafete no válido.</p>}
  </main>;
}
