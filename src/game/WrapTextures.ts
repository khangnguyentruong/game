import * as THREE from 'three';
import { RivalsWrapDef } from '../data/weapons';

const wrapTexCache = new Map<string, THREE.CanvasTexture>();

export function getWrapTexture(wrap: RivalsWrapDef): THREE.CanvasTexture | null {
  if (wrap.pattern === 'none' || wrap.pattern === 'glass') return null;

  const cached = wrapTexCache.get(wrap.id);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = wrap.primaryHex;
  ctx.fillRect(0, 0, 128, 128);

  if (wrap.pattern === 'nuclear_damascus' || wrap.pattern === 'black_damascus') {
    // Swirling topographic Damascus waves!
    ctx.strokeStyle = wrap.secondaryHex;
    ctx.lineWidth = 3.2;
    for (let y = -20; y < 150; y += 9) {
      ctx.beginPath();
      for (let x = 0; x <= 128; x += 4) {
        const wave =
          Math.sin(x * 0.09 + y * 0.05) * 8 +
          Math.cos(x * 0.04 - y * 0.08) * 6;
        const py = y + wave;
        if (x === 0) ctx.moveTo(x, py);
        else ctx.lineTo(x, py);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = wrap.accentHex;
    ctx.lineWidth = 1.2;
    for (let y = -15; y < 150; y += 18) {
      ctx.beginPath();
      for (let x = 0; x <= 128; x += 4) {
        const wave = Math.sin(x * 0.09 + y * 0.05) * 8 + 3;
        if (x === 0) ctx.moveTo(x, y + wave);
        else ctx.lineTo(x, y + wave);
      }
      ctx.stroke();
    }
  } else if (wrap.pattern === 'diamond') {
    // Faceted crystalline polygons
    const cols = ['#bae6fd', '#7dd3fc', '#e0f2fe', '#38bdf8', '#ffffff'];
    for (let gx = 0; gx < 128; gx += 32) {
      for (let gy = 0; gy < 128; gy += 32) {
        ctx.fillStyle = cols[((gx + gy) / 32) % cols.length];
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + 32, gy);
        ctx.lineTo(gx + 16, gy + 16);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = cols[(((gx + gy) / 32) + 2) % cols.length];
        ctx.beginPath();
        ctx.moveTo(gx + 32, gy);
        ctx.lineTo(gx + 32, gy + 32);
        ctx.lineTo(gx + 16, gy + 16);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = cols[(((gx + gy) / 32) + 3) % cols.length];
        ctx.beginPath();
        ctx.moveTo(gx, gy + 32);
        ctx.lineTo(gx + 32, gy + 32);
        ctx.lineTo(gx + 16, gy + 16);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (wrap.pattern === 'nebula') {
    const grad = ctx.createLinearGradient(0, 0, 128, 128);
    grad.addColorStop(0, '#1e1b4b');
    grad.addColorStop(0.5, '#6b21a8');
    grad.addColorStop(1, '#0284c7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    // Starfield
    for (let i = 0; i < 42; i++) {
      const sx = (i * 37) % 128;
      const sy = (i * 73) % 128;
      ctx.fillStyle = i % 5 === 0 ? '#fde047' : '#ffffff';
      ctx.fillRect(sx, sy, i % 4 === 0 ? 3 : 2, i % 4 === 0 ? 3 : 2);
    }
  } else if (wrap.pattern === 'magma') {
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 5;
    const cracks = [
      [0, 20, 45, 50, 90, 35, 128, 70],
      [20, 128, 55, 85, 95, 98, 128, 115],
      [15, 0, 45, 50, 55, 85, 10, 110],
    ];
    for (const c of cracks) {
      ctx.beginPath();
      ctx.moveTo(c[0], c[1]);
      ctx.lineTo(c[2], c[3]);
      ctx.lineTo(c[4], c[5]);
      ctx.lineTo(c[6], c[7]);
      ctx.stroke();
    }
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    for (const c of cracks) {
      ctx.beginPath();
      ctx.moveTo(c[0], c[1]);
      ctx.lineTo(c[2], c[3]);
      ctx.lineTo(c[4], c[5]);
      ctx.lineTo(c[6], c[7]);
      ctx.stroke();
    }
  } else if (wrap.pattern === 'dll_matrix') {
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#10b981';
    ctx.font = 'bold 12px monospace';
    const chars = ['1', '0', 'D', 'L', 'X', '1', '0'];
    for (let x = 4; x < 128; x += 14) {
      for (let y = 12; y < 128; y += 14) {
        ctx.globalAlpha = ((x * y) % 5) * 0.18 + 0.25;
        ctx.fillText(chars[(x + y) % chars.length], x, y);
      }
    }
    ctx.globalAlpha = 1;
  } else if (wrap.pattern === 'aurum') {
    const grad = ctx.createLinearGradient(0, 0, 128, 128);
    grad.addColorStop(0, '#b45309');
    grad.addColorStop(0.45, '#fbbf24');
    grad.addColorStop(0.55, '#fef08a');
    grad.addColorStop(1, '#d97706');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  } else if (wrap.pattern === 'classic_studs') {
    const colors = ['#dc2626', '#2563eb', '#eab308', '#16a34a'];
    for (let x = 0; x < 128; x += 32) {
      for (let y = 0; y < 128; y += 32) {
        ctx.fillStyle = colors[((x + y) / 32) % colors.length];
        ctx.fillRect(x, y, 32, 32);
        ctx.beginPath();
        ctx.arc(x + 16, y + 16, 8, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  wrapTexCache.set(wrap.id, tex);
  return tex;
}
