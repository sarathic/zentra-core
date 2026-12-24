export function isStudioDevSessionAllowed(
  nodeEnv: string | undefined = process.env.NODE_ENV,
  demoMode: string | undefined = process.env.ZENTRA_DEMO_MODE,
): boolean {
  return nodeEnv !== "production" || demoMode === "true";
}
