export function escapeEmailText(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c));
}
export async function sendFormalEmail(to: string, subject: string, html: string, idempotencyKey: string) {
  const key = Deno.env.get('RESEND_API_KEY');
  if (!key) throw new Error('El correo formal no está configurado.');
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify({ from: Deno.env.get('RESEND_FROM') || 'TodoCerca <hola@todocerca.mx>', to: [to], reply_to: 'soporte@todocerca.mx', subject, html }),
  });
  if (!response.ok) { const details = await response.text(); console.error(`Formal email failed [${response.status}]: ${details}`); throw new Error(`El proveedor de correo rechazó el envío (${response.status}).`); }
  return await response.json();
}