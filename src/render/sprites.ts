import { PALETTE } from './palette';

type Ctx = CanvasRenderingContext2D;

/** Ombre portée douce, décalée vers le sud-est. */
function shadow(ctx: Ctx, x: number, y: number, rx: number, ry: number, a = 0.22): void {
  ctx.fillStyle = `rgba(0,30,50,${a})`;
  ctx.beginPath();
  ctx.ellipse(x + rx * 0.25, y + ry * 0.5, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Bateau de pêche vu de dessus, proue vers +x. */
export function drawBoat(ctx: Ctx, hull: number, lantern: number, night: number, t: number): void {
  const L = 34 + hull * 4;
  const W = 15 + hull * 1.5;
  ctx.save();
  ctx.fillStyle = 'rgba(0,25,45,0.28)';
  ctx.beginPath();
  ctx.ellipse(3, 5, L * 0.55, W * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  const hullColor = hull >= 2 ? '#2f5d7c' : hull === 1 ? '#a4553a' : PALETTE.wood;
  ctx.fillStyle = hullColor;
  ctx.strokeStyle = 'rgba(30,18,10,0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(L * 0.55, 0);
  ctx.bezierCurveTo(L * 0.3, -W * 0.62, -L * 0.4, -W * 0.55, -L * 0.45, -W * 0.4);
  ctx.lineTo(-L * 0.45, W * 0.4);
  ctx.bezierCurveTo(-L * 0.4, W * 0.55, L * 0.3, W * 0.62, L * 0.55, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Pont
  ctx.fillStyle = '#d9b07a';
  ctx.beginPath();
  ctx.moveTo(L * 0.42, 0);
  ctx.bezierCurveTo(L * 0.25, -W * 0.42, -L * 0.35, -W * 0.38, -L * 0.38, -W * 0.28);
  ctx.lineTo(-L * 0.38, W * 0.28);
  ctx.bezierCurveTo(-L * 0.35, W * 0.38, L * 0.25, W * 0.42, L * 0.42, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,80,40,0.35)';
  ctx.lineWidth = 1;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(-L * 0.36, i * W * 0.11);
    ctx.lineTo(L * 0.3, i * W * 0.11);
    ctx.stroke();
  }
  // Liseré
  ctx.strokeStyle = PALETTE.trim;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(L * 0.5, 0);
  ctx.bezierCurveTo(L * 0.28, -W * 0.56, -L * 0.38, -W * 0.5, -L * 0.43, -W * 0.36);
  ctx.moveTo(L * 0.5, 0);
  ctx.bezierCurveTo(L * 0.28, W * 0.56, -L * 0.38, W * 0.5, -L * 0.43, W * 0.36);
  ctx.stroke();
  // Cabine
  ctx.fillStyle = PALETTE.trim;
  ctx.strokeStyle = 'rgba(40,30,20,0.6)';
  roundRect(ctx, -L * 0.3, -W * 0.26, L * 0.32, W * 0.52, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = hull >= 2 ? '#e8b04a' : '#d0543c';
  roundRect(ctx, -L * 0.28, -W * 0.22, L * 0.28, W * 0.44, 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(-L * 0.27, -W * 0.2, L * 0.26, W * 0.08);
  // Lanterne
  const glow = 0.6 + 0.4 * Math.sin(t * 6);
  ctx.fillStyle = night > 0.2 ? `rgba(255,214,120,${0.7 + glow * 0.3})` : '#c9a24a';
  ctx.beginPath();
  ctx.arc(L * 0.28, 0, 2.2 + lantern * 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Palmier balancé par le vent. */
export function drawPalm(ctx: Ctx, x: number, y: number, s: number, sway: number): void {
  shadow(ctx, x + 10 * s, y + 6 * s, 14 * s, 6 * s, 0.18);
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#8b6a43';
  ctx.lineWidth = 3.2 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 4 * s);
  ctx.quadraticCurveTo(4 * s + sway, -6 * s, 2 * s + sway * 1.6, -14 * s);
  ctx.stroke();
  ctx.translate(2 * s + sway * 1.6, -14 * s);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + sway * 0.04;
    ctx.save();
    ctx.rotate(a);
    const g = ctx.createLinearGradient(0, 0, 15 * s, 0);
    g.addColorStop(0, '#3f8f45');
    g.addColorStop(1, '#7cc95b');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(8 * s, -5 * s, 16 * s, 1 * s);
    ctx.quadraticCurveTo(8 * s, 1 * s, 0, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#6b4a2a';
  ctx.beginPath();
  ctx.arc(0, 0, 2 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Le port de Lagon-Clair : cabane, ponton, caisses et fanion. */
export function drawPort(ctx: Ctx, cx: number, cy: number, dockY: number, t: number, night: number): void {
  // Ponton
  ctx.fillStyle = PALETTE.woodDark;
  ctx.fillRect(cx - 7, cy + 40, 14, dockY - cy - 30);
  ctx.fillStyle = '#b07d4f';
  for (let y = cy + 42; y < dockY + 8; y += 6) ctx.fillRect(cx - 8, y, 16, 4.5);
  ctx.fillStyle = PALETTE.woodDark;
  for (const dx of [-9, 7]) for (let y = cy + 60; y < dockY + 10; y += 24) ctx.fillRect(cx + dx, y, 3, 3);
  // Cabane
  shadow(ctx, cx, cy + 6, 34, 18, 0.25);
  ctx.fillStyle = '#efe1c6';
  ctx.fillRect(cx - 26, cy - 14, 52, 34);
  ctx.fillStyle = '#c7563f';
  ctx.beginPath();
  ctx.moveTo(cx - 32, cy - 12);
  ctx.lineTo(cx, cy - 34);
  ctx.lineTo(cx + 32, cy - 12);
  ctx.lineTo(cx + 32, cy + 2);
  ctx.lineTo(cx - 32, cy + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(cx - 32, cy - 12);
  ctx.lineTo(cx, cy - 34);
  ctx.lineTo(cx, cy + 2);
  ctx.lineTo(cx - 32, cy + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = night > 0.3 ? '#ffd27a' : '#5d7d93';
  ctx.fillRect(cx - 18, cy + 6, 10, 9);
  ctx.fillRect(cx + 8, cy + 6, 10, 9);
  ctx.fillStyle = PALETTE.woodDark;
  ctx.fillRect(cx - 4, cy + 6, 8, 14);
  // Caisses et filets
  for (const [dx, dy] of [[34, 14], [40, 24], [-40, 20]] as const) {
    ctx.fillStyle = '#a7743f';
    ctx.fillRect(cx + dx - 6, cy + dy - 6, 12, 12);
    ctx.strokeStyle = '#6d4a28';
    ctx.strokeRect(cx + dx - 6, cy + dy - 6, 12, 12);
  }
  // Fanion
  ctx.strokeStyle = '#5c3a22';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx + 26, cy - 14);
  ctx.lineTo(cx + 26, cy - 46);
  ctx.stroke();
  ctx.fillStyle = PALETTE.accent;
  ctx.beginPath();
  const flap = Math.sin(t * 4) * 3;
  ctx.moveTo(cx + 26, cy - 46);
  ctx.quadraticCurveTo(cx + 36, cy - 44 + flap, cx + 46, cy - 40);
  ctx.quadraticCurveTo(cx + 36, cy - 37 - flap, cx + 26, cy - 34);
  ctx.fill();
}

/** Phare de l'île Brume, rayé blanc et rouge. */
export function drawLighthouse(ctx: Ctx, x: number, y: number, lit: boolean, t: number): void {
  shadow(ctx, x + 8, y + 8, 20, 10, 0.28);
  ctx.fillStyle = '#9a9384';
  ctx.beginPath();
  ctx.ellipse(x, y + 6, 18, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(x - 10, 0, x + 10, 0);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#cfd6dc');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - 10, y + 6);
  ctx.lineTo(x - 6, y - 44);
  ctx.lineTo(x + 6, y - 44);
  ctx.lineTo(x + 10, y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d24b3e';
  for (const [a, b] of [[-8, -18], [-30, -38]] as const) {
    const wa = 10 - ((a + 44) / 50) * 4;
    const wb = 10 - ((b + 44) / 50) * 4;
    ctx.beginPath();
    ctx.moveTo(x - wa, y + a);
    ctx.lineTo(x - wb, y + b);
    ctx.lineTo(x + wb, y + b);
    ctx.lineTo(x + wa, y + a);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#2b3440';
  ctx.fillRect(x - 8, y - 50, 16, 6);
  ctx.fillStyle = lit ? `rgba(255,236,160,${0.85 + Math.sin(t * 3) * 0.15})` : '#4c5a66';
  ctx.fillRect(x - 5, y - 58, 10, 8);
  ctx.fillStyle = '#2b3440';
  ctx.beginPath();
  ctx.moveTo(x - 7, y - 58);
  ctx.lineTo(x, y - 66);
  ctx.lineTo(x + 7, y - 58);
  ctx.fill();
}

/** Bouteille à la mer qui danse sur l'eau. */
export function drawBottle(ctx: Ctx, x: number, y: number, t: number): void {
  const bob = Math.sin(t * 2.4) * 2;
  const rot = Math.sin(t * 1.7) * 0.35 - 0.5;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.5;
  const r = 10 + ((t * 12) % 14);
  ctx.globalAlpha = 1 - ((t * 12) % 14) / 14;
  ctx.beginPath();
  ctx.ellipse(0, 3, r, r * 0.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.rotate(rot);
  ctx.fillStyle = 'rgba(80,180,140,0.85)';
  roundRect(ctx, -9, -4, 14, 8, 3.5);
  ctx.fill();
  ctx.fillRect(4, -2, 5, 4);
  ctx.fillStyle = '#9a6b3c';
  ctx.fillRect(8.5, -2, 2.5, 4);
  ctx.fillStyle = '#f6ecd2';
  ctx.fillRect(-6, -2, 8, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(-7, -3.4, 10, 1.2);
  ctx.restore();
}

export function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
