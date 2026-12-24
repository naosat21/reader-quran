const LIMIT = 3000;
const WARN = 60000;
const SLOW = 5000;
let shift = 0;

export const now = () => Date.now() + shift;

export async function syncClock() {
  const before = shift;
  try {
    const started = performance.now();
    const response = await fetch('manifest.webmanifest', { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(SLOW) });
    const took = performance.now() - started;
    const server = Date.parse(response.headers.get('date'));
    if (!response.ok || Number.isNaN(server)) return null;
    const next = Math.round(server + 500 + took / 2 - Date.now());
    shift = Math.abs(next) > LIMIT ? next : 0;
  } catch {
    return null;
  }
  return { shift, changed: Math.abs(shift - before) > LIMIT, wrong: Math.abs(shift) >= WARN };
}
