/** Flèches discrètes au bord de l'écran vers le port et la bouteille repérée. */
export interface Marker {
  x: number;
  y: number;
  label: string;
  color: string;
}

export function drawMarkers(ctx: CanvasRenderingContext2D, markers: readonly Marker[], w: number, h: number, t: number): void {
  // Zone sûre : on évite le HUD en haut et le bouton d'action en bas.
  const left = 34;
  const right = w - 34;
  const top = w < 560 ? 160 : 84;
  const bottom = h - 140;
  for (const mk of markers) {
    if (mk.x > 0 && mk.y > 0 && mk.x < w && mk.y < h) continue;
    const cx = w / 2;
    const cy = h / 2;
    const dx = mk.x - cx;
    const dy = mk.y - cy;
    const kx = dx > 0 ? (right - cx) / dx : dx < 0 ? (left - cx) / dx : Infinity;
    const ky = dy > 0 ? (bottom - cy) / dy : dy < 0 ? (top - cy) / dy : Infinity;
    const k = Math.min(kx, ky);
    const x = cx + dx * k;
    const y = cy + dy * k;
    const a = Math.atan2(dy, dx);
    const bob = Math.sin(t * 4) * 3;
    ctx.save();
    ctx.translate(x - Math.cos(a) * bob, y - Math.sin(a) * bob);
    ctx.fillStyle = 'rgba(9,32,56,0.8)';
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = mk.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.rotate(a);
    ctx.fillStyle = mk.color;
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(16, -6);
    ctx.lineTo(16, 6);
    ctx.closePath();
    ctx.fill();
    ctx.rotate(-a);
    ctx.font = '800 11px Nunito, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(mk.label, 0, 1);
    ctx.restore();
  }
}
