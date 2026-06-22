import { env } from "@/lib/env";

function readCronSecret(): string {
  return process.env.CRON_SECRET ?? env.cronSecret;
}

export function isCronConfigured(): boolean {
  return readCronSecret().length > 0;
}

export function authorizeCronRequest(request: Request): boolean {
  const cronSecret = readCronSecret();
  if (!cronSecret) return false;

  const headerSecret = request.headers.get("x-cron-secret")?.trim();
  if (headerSecret && headerSecret === cronSecret) return true;

  const authHeader = request.headers.get("authorization")?.trim();
  if (authHeader?.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    return token === cronSecret;
  }

  return false;
}
