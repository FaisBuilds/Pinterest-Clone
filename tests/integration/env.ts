import fs from "node:fs";
import path from "node:path";

export interface SupabaseIntegrationEnv {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
}

const PLACEHOLDER_VALUES = new Set([
  "https://your-project-ref.supabase.co",
  "your-supabase-anon-key",
  "your-supabase-service-role-key",
]);

function parseEnvFile(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) {
    return {};
  }

  const content = fs.readFileSync(filePath, "utf8");
  const values: Record<string, string> = {};

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }

    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) {
      continue;
    }

    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    values[key] = value;
  }

  return values;
}

function isRealValue(value: string | undefined): value is string {
  return Boolean(
    value && value.trim().length > 0 && !PLACEHOLDER_VALUES.has(value.trim())
  );
}

export function loadSupabaseIntegrationEnv(): SupabaseIntegrationEnv | null {
  const envLocalPath = path.resolve(process.cwd(), ".env.local");
  const fileValues = parseEnvFile(envLocalPath);

  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? fileValues.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    fileValues.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceRoleKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    fileValues.SUPABASE_SERVICE_ROLE_KEY;

  if (
    !isRealValue(url) ||
    !isRealValue(anonKey) ||
    !isRealValue(serviceRoleKey)
  ) {
    return null;
  }

  return {
    url: url.trim(),
    anonKey: anonKey.trim(),
    serviceRoleKey: serviceRoleKey.trim(),
  };
}
