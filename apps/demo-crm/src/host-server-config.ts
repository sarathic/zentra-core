export function resolveHostServerPort(
  env: NodeJS.ProcessEnv,
  fallbackPort: number,
  namedPortKey: string,
): number {
  const raw = env.PORT ?? env[namedPortKey];
  const parsed = raw ? Number(raw) : fallbackPort;
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallbackPort;
}

export function resolveStaticDir(env: NodeJS.ProcessEnv, key: string): string | undefined {
  const value = env[key]?.trim();
  return value ? value : undefined;
}
