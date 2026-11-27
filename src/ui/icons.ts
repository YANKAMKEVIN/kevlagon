/** Icônes SVG en ligne, dessinées pour La Veilleuse (trait arrondi, cohérent avec l'interface). */
const svg = (body: string, fill = 'none'): string =>
  `<svg viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICON = {
  coin: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#e0a640"/><circle cx="12" cy="12" r="8.5" fill="#ffd479"/><circle cx="12" cy="12" r="6.6" fill="none" stroke="#e0a640" stroke-width="1"/><path d="M7.5 12c1.8-2.4 4.6-2.6 6.6 0-2 2.6-4.8 2.4-6.6 0zM14.1 12l2.6-1.8v3.6z" fill="#b07c2a"/></svg>`,
  sun: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5" fill="#ffd479"/><g stroke="#ffd479" stroke-width="2" stroke-linecap="round"><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/></g></svg>`,
  moon: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" fill="#cfd8ff"/></svg>`,
  fish: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12c4-6 11-6 15 0-4 6-11 6-15 0z" fill="#48cdc8"/><path d="M18 12l4-4v8z" fill="#48cdc8"/><circle cx="8" cy="11" r="1.3" fill="#0b2540"/></svg>`,
  book: svg('<path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z"/><path d="M20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z"/>'),
  bottle: svg('<path d="M10 2h4v4l2 3v11a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V9l2-3z"/><path d="M8 13h8"/>'),
  sound: svg('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 8a5 5 0 0 1 0 8"/>'),
  mute: svg('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>'),
  pause: svg('<path d="M8 5v14M16 5v14"/>'),
};
