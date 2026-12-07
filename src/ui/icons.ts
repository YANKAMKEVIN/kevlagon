/** Icônes SVG en ligne, dessinées pour La Veilleuse : cernées d'encre et remplies comme à l'aquarelle. */
const svg = (body: string, fill = 'none'): string =>
  `<svg viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICON = {
  coin: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#f2c14e" stroke="#1f4a5c" stroke-width="2"/><path d="M7.5 12c1.8-2.4 4.6-2.6 6.6 0-2 2.6-4.8 2.4-6.6 0zM14.1 12l2.6-1.8v3.6z" fill="#1f4a5c"/></svg>`,
  sun: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><g stroke="#1f4a5c" stroke-width="2" stroke-linecap="round"><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2 2M17.4 17.4l2 2M4.6 19.4l2-2M17.4 6.6l2-2"/><circle cx="12" cy="12" r="5" fill="#f2c14e"/></g></svg>`,
  moon: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" fill="#b9c7ee" stroke="#1f4a5c" stroke-width="2" stroke-linejoin="round"/></svg>`,
  fish: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><g stroke="#1f4a5c" stroke-width="1.8" stroke-linejoin="round"><path d="M17.5 12l4.5-4v8z" fill="#f27b5b"/><path d="M2.5 12c4-6 11-6 15 0-4 6-11 6-15 0z" fill="#3ba7a0"/></g><circle cx="7.5" cy="11" r="1.3" fill="#1f4a5c"/></svg>`,
  book: svg('<path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z"/><path d="M20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z"/>'),
  bottle: svg('<path d="M10 2h4v4l2 3v11a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V9l2-3z"/><path d="M8 13h8"/>'),
  sound: svg('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 8a5 5 0 0 1 0 8"/>'),
  mute: svg('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>'),
  pause: svg('<path d="M8 5v14M16 5v14"/>'),
};
