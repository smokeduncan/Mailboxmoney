const REDACTED = "[REDACTED]";

const SENSITIVE_KEY_PATTERN =
  /(?:api[_-]?key|access[_-]?token|authorization|bearer|cookie|credential|secret|password|nas[_-]?api[_-]?token|client[_-]?secret)/i;

const SENSITIVE_VALUE_PATTERNS = [
  /^sk-[a-zA-Z0-9_-]{8,}$/,
  /^Bearer\s+.+/i,
  /^nas_[a-zA-Z0-9]{12,}$/i,
];

function shouldRedactKey(key: string): boolean {
  return SENSITIVE_KEY_PATTERN.test(key);
}

function shouldRedactValue(value: string): boolean {
  return SENSITIVE_VALUE_PATTERNS.some((pattern) => pattern.test(value));
}

function sanitizeValue(key: string, value: unknown, depth: number): unknown {
  if (depth > 8) return REDACTED;

  if (typeof value === "string") {
    if (shouldRedactKey(key) || shouldRedactValue(value)) {
      return REDACTED;
    }
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item, index) => sanitizeValue(String(index), item, depth + 1));
  }

  if (value && typeof value === "object") {
    return sanitizeObject(value as Record<string, unknown>, depth + 1);
  }

  return value;
}

export function sanitizeObject(input: Record<string, unknown>, depth = 0): Record<string, unknown> {
  const output: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(input)) {
    if (shouldRedactKey(key)) {
      output[key] = REDACTED;
      continue;
    }

    output[key] = sanitizeValue(key, value, depth);
  }

  return output;
}

export function redactSecretsFromText(text: string, secrets: string[]): string {
  let output = text;

  for (const secret of secrets) {
    if (!secret || secret.length < 4) continue;
    output = output.split(secret).join(REDACTED);
  }

  return output;
}

export function redactIntegrationPayload<T extends Record<string, unknown>>(payload: T): T {
  return sanitizeObject(payload) as T;
}
