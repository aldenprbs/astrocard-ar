export function logError(
  event: string,
  error: unknown,
  context: Record<string, unknown> = {},
): void {
  const detail =
    error instanceof Error
      ? { name: error.name, message: error.message }
      : { message: String(error) };
  console.error('[astrocard]', { event, ...detail, ...context });
}
