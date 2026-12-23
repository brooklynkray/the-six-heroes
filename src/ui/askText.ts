/** A box to type in, drawn in HTML on top of the game: names and party codes. */
import { ensureCss } from './fullscreenGuide';

export interface Question {
  title: string;
  hint: string;
  value?: string;
  ok: string;
  max: number;
}

let open = false;
export const asking = (): boolean => open;

/** What was typed, or null if they changed their mind. */
export function askText(q: Question): Promise<string | null> {
  if (open) return Promise.resolve(null);
  open = true;
  ensureCss();
  return new Promise((done) => {
    const root = document.createElement('div');
    root.className = 'fh-guide';
    root.setAttribute('role', 'dialog');
    // what is typed here must not reach the game underneath
    for (const t of ['keydown', 'keyup', 'keypress', 'touchstart', 'touchmove', 'touchend', 'pointerdown', 'pointerup', 'mousedown', 'mouseup']) root.addEventListener(t, (e) => e.stopPropagation());
    const form = document.createElement('form');
    form.className = 'fh-panel';
    const title = document.createElement('p');
    title.className = 'fh-title';
    title.textContent = q.title;
    const hint = document.createElement('p');
    hint.className = 'fh-text';
    hint.textContent = q.hint;
    const input = document.createElement('input');
    Object.assign(input, { type: 'text', className: 'fh-input', value: q.value ?? '', maxLength: q.max, autocomplete: 'off', spellcheck: false });
    input.setAttribute('aria-label', q.title);
    input.setAttribute('autocapitalize', 'characters');
    const row = document.createElement('div');
    row.className = 'fh-buttons';
    const ok = Object.assign(document.createElement('button'), { type: 'submit', className: 'fh-btn', textContent: q.ok });
    const no = Object.assign(document.createElement('button'), { type: 'button', className: 'fh-btn secondary', textContent: 'BACK' });
    row.append(ok, no);
    form.append(title, hint, input, row);
    root.append(form);
    const close = (v: string | null) => {
      root.remove();
      open = false;
      done(v);
    };
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      close(input.value);
    });
    no.addEventListener('click', () => close(null));
    root.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(null); });
    (document.fullscreenElement ?? document.body).append(root);
    input.focus();
    input.select();
  });
}
