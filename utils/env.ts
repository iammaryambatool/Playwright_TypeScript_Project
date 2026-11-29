/**
 * Reads a required environment variable (from .env locally, or CI secrets).
 * Fails fast with a clear message instead of sending `undefined` to the app.
 */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable "${name}". Add it to your .env file.`);
  }
  return value;
}
