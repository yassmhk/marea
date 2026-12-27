/** The tokens of this visitor's bookings. Whoever has a token can see and cancel its booking. */
const KEY = 'marea-tokens';

export function loadTokens(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export function saveTokens(tokens: string[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(tokens));
  } catch {
    // Private windows may not allow it. The bookings are still shown until the page is closed.
  }
}
