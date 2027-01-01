import * as THREE from 'three';

function makeCanvasTexture(size, drawFn, crisp = true) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  if (crisp) {
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
  }
  tex.needsUpdate = true;
  return tex;
}

function drawMinecraftBevel(ctx, size, lightAlpha = 0.14, darkAlpha = 0.18) {
  const p = Math.max(1, Math.floor(size / 16));
  ctx.fillStyle = `rgba(255,255,255,${lightAlpha})`;
  ctx.fillRect(0, 0, size, p);
  ctx.fillRect(0, 0, p, size);
  ctx.fillStyle = `rgba(20,16,12,${darkAlpha})`;
  ctx.fillRect(0, size - p, size, p);
  ctx.fillRect(size - p, 0, p, size);
}

export function createDioramaTexture() {
  return makeCanvasTexture(32, (ctx, s) => {
    ctx.fillStyle = '#f2f2f2';
    ctx.fillRect(0, 0, s, s);
    drawMinecraftBevel(ctx, s, 0.14, 0.18);
  });
}

export function createHologramTexture() {
  return makeCanvasTexture(
    64,
    (ctx, s) => {
      ctx.fillStyle = '#1d3058';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = 'rgba(92, 152, 255, 0.22)';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, s - 6, s - 6);
      ctx.strokeStyle = 'rgba(164, 206, 255, 0.78)';
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, s - 3, s - 3);
    },
    false
  );
}
