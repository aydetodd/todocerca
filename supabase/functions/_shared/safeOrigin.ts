// Only trusted app origins may be used for checkout/onboarding return URLs.
const FALLBACK = "https://todocerca.mx";
const ALLOWED = [/^https:\/\/(www\.)?todocerca\.mx$/, /^https:\/\/todocerca\.lovable\.app$/, /^https:\/\/[a-z0-9-]+\.lovable\.app$/, /^https:\/\/[a-z0-9-]+\.lovableproject\.com$/, /^http:\/\/localhost(:\d+)?$/];
export function safeOrigin(req: Request): string {
  const origin = req.headers.get("origin") ?? "";
  return ALLOWED.some((re) => re.test(origin)) ? origin : FALLBACK;
}
// Accept only same-site relative paths ("/x"), never "//host" or absolute URLs.
export function safePath(path: unknown, fallback: string): string {
  return typeof path === "string" && /^\/(?!\/)[A-Za-z0-9\-._~/?=&%]*$/.test(path) && !path.includes("\\") ? path : fallback;
}
