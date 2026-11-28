import type { GameState } from '../core/state';
import type { Vec2 } from '../core/types';

/** Ligne, bouchon, ombre du poisson ferré et « ! » de touche. Coordonnées monde. */
export function drawFishingLine(ctx: CanvasRenderingContext2D, s: GameState, bob: Vec2, t: number, bitePulse: number): void {
  const f = s.fishing;
  if (s.mode !== 'fish' || f.phase === 'idle') return;
  const dip = f.phase === 'bite' ? 3 + Math.sin(t * 25) * 3 : Math.sin(t * 3) * 1.2;
  const ra = Math.atan2(bob.y - s.boat.y, bob.x - s.boat.x);
  const rodX = s.boat.x + Math.cos(ra) * 9;
  const rodY = s.boat.y + Math.sin(ra) * 9;
  ctx.strokeStyle = f.phase === 'reeling' && f.tension > 0.75 ? 'rgba(255,120,90,0.95)' : 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(rodX, rodY);
  const sag = f.phase === 'reeling' ? (1 - f.tension) * 14 : 12;
  ctx.quadraticCurveTo((rodX + bob.x) / 2, (rodY + bob.y) / 2 + sag, bob.x, bob.y + dip);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bob.x, bob.y + dip, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff5a4a';
  ctx.beginPath();
  ctx.arc(bob.x, bob.y + dip, 4, Math.PI, Math.PI * 2);
  ctx.fill();
  if (f.phase === 'reeling') {
    ctx.fillStyle = 'rgba(5,30,50,0.35)';
    ctx.beginPath();
    ctx.ellipse(bob.x + Math.sin(t * 7) * 6, bob.y + 8, 14, 5, Math.sin(t * 3), 0, Math.PI * 2);
    ctx.fill();
  }
  if (f.phase === 'bite' || bitePulse > 0) drawBiteMark(ctx, bob.x, bob.y - 26, 1 + bitePulse * 0.5);
}

function drawBiteMark(ctx: CanvasRenderingContext2D, x: number, y: number, sc: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sc, sc);
  ctx.fillStyle = '#ffd479';
  ctx.strokeStyle = '#3a2410';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#3a2410';
  ctx.font = 'bold 16px Nunito, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', 0, 1);
  ctx.restore();
}
