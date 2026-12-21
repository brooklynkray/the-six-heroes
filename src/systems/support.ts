/** The "support the game" link, shown in the title menu and after a win. */
export const SUPPORT_URL = 'https://buymeacoffee.com/brooklynkrm';

/** Opens the support page in a new tab. Returns false if the browser blocked it. */
export function openSupport(): boolean {
  const w = window.open(SUPPORT_URL, '_blank');
  if (w) w.opener = null;
  return !!w;
}
