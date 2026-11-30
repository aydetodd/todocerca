const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeVerificationEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateRegistrationEmail(raw: string): {
  valid: boolean;
  email: string;
  error?: string;
} {
  const email = normalizeVerificationEmail(raw);
  if (!email) {
    return {
      valid: false,
      email,
      error: "El correo electrónico es obligatorio para verificar tu cuenta.",
    };
  }
  if (!EMAIL_REGEX.test(email)) {
    return {
      valid: false,
      email,
      error: "Escribe un correo electrónico válido.",
    };
  }
  if (email.endsWith("@todocerca.app")) {
    return {
      valid: false,
      email,
      error: "Usa tu correo electrónico personal, no un correo interno.",
    };
  }
  return { valid: true, email };
}

export function maskEmailAddress(email: string): string {
  const clean = normalizeVerificationEmail(email);
  const [u, d] = clean.split("@");
  if (!u || !d) return clean;
  const visible = u.slice(0, 2);
  return `${visible}${"•".repeat(Math.max(u.length - 2, 2))}@${d}`;
}

export function isEmailConflictError(message: string): boolean {
  const m = message.toLowerCase();
  return (
    m.includes("already") ||
    m.includes("registered") ||
    m.includes("exists") ||
    m.includes("duplicate") ||
    m.includes("unique") ||
    m.includes("otra cuenta") ||
    m.includes("ya está registrado")
  );
}