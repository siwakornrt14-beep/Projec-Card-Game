import * as THREE from 'three';
import { CARDS } from '../data/cards';

const TEX_WIDTH = 512;
const TEX_HEIGHT = 720;

const imageCache = new Map<string, Promise<HTMLImageElement>>();
const frontTextureCache = new Map<string, THREE.CanvasTexture>();
let backTextureSingleton: THREE.Texture | null = null;

function loadImage(src: string): Promise<HTMLImageElement> {
  const cached = imageCache.get(src);
  if (cached) return cached;

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = encodeURI(src);
  });
  imageCache.set(src, promise);
  return promise;
}

export function getCardBackTexture(): THREE.Texture {
  if (!backTextureSingleton) {
    const loader = new THREE.TextureLoader();
    const tex = loader.load('/UI/UI_card/card_frame_back_blue.png');
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    backTextureSingleton = tex;
  }
  return backTextureSingleton;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawSwordIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, color: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-Math.PI / 4);
  ctx.fillStyle = color;
  // Blade
  ctx.beginPath();
  ctx.moveTo(-size * 0.14, size * 0.2);
  ctx.lineTo(-size * 0.14, -size * 0.48);
  ctx.lineTo(0, -size * 0.68);
  ctx.lineTo(size * 0.14, -size * 0.48);
  ctx.lineTo(size * 0.14, size * 0.2);
  ctx.closePath();
  ctx.fill();
  // Crossguard
  ctx.fillRect(-size * 0.34, size * 0.14, size * 0.68, size * 0.12);
  // Grip & pommel
  ctx.fillRect(-size * 0.09, size * 0.26, size * 0.18, size * 0.26);
  ctx.beginPath();
  ctx.arc(0, size * 0.56, size * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHeartIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, color: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  const s = size * 0.55;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.82);
  ctx.bezierCurveTo(-s * 1.15, s * 0.15, -s * 1.15, -s * 0.72, -s * 0.5, -s * 0.72);
  ctx.bezierCurveTo(-s * 0.18, -s * 0.72, 0, -s * 0.45, 0, -s * 0.32);
  ctx.bezierCurveTo(0, -s * 0.45, s * 0.18, -s * 0.72, s * 0.5, -s * 0.72);
  ctx.bezierCurveTo(s * 1.15, -s * 0.72, s * 1.15, s * 0.15, 0, s * 0.82);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSnowflakeBadge(ctx: CanvasRenderingContext2D, offsetY = 0) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 51, 68, 0.38)';
  ctx.fillRect(0, 0, TEX_WIDTH, TEX_HEIGHT);

  const bw = 240;
  const bh = 68;
  const bx = (TEX_WIDTH - bw) / 2;
  const by = (TEX_HEIGHT - bh) / 2 + offsetY;

  drawRoundedRectPath(ctx, bx, by, bw, bh, 18);
  ctx.fillStyle = 'rgba(8, 47, 73, 0.92)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#38bdf8';
  ctx.stroke();

  ctx.fillStyle = '#bae6fd';
  ctx.font = '700 32px "Noto Sans Thai", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('แช่แข็ง', TEX_WIDTH / 2, TEX_HEIGHT / 2 + offsetY + 2);
  ctx.restore();
}

function drawCannotBlockBadge(ctx: CanvasRenderingContext2D, offsetY = 0) {
  ctx.save();
  const bw = 264;
  const bh = 64;
  const bx = (TEX_WIDTH - bw) / 2;
  const by = (TEX_HEIGHT - bh) / 2 + offsetY;

  drawRoundedRectPath(ctx, bx, by, bw, bh, 18);
  ctx.fillStyle = 'rgba(69, 10, 10, 0.92)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#fb7185';
  ctx.stroke();

  ctx.fillStyle = '#fecdd3';
  ctx.font = '700 30px "Noto Sans Thai", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ห้ามป้องกัน', TEX_WIDTH / 2, TEX_HEIGHT / 2 + offsetY + 2);
  ctx.restore();
}

export interface CardTextureParams {
  defId: string;
  atk?: number;
  hp?: number;
  baseAtk?: number;
  baseHp?: number;
  frozen?: boolean;
  cannotBlock?: boolean;
}

const CARD_FRAME_SRC = '/UI/UI_card/card_frame_red.png';

function paintCardCanvas(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement | null,
  frameImg: HTMLImageElement | null,
  params: CardTextureParams
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const def = CARDS[params.defId];
  ctx.clearRect(0, 0, TEX_WIDTH, TEX_HEIGHT);

  // Base dark background while image loads
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, TEX_WIDTH, TEX_HEIGHT);

  // Artwork fitted inside the frame's upper art window
  const artX = Math.round(TEX_WIDTH * 0.075);
  const artY = Math.round(TEX_HEIGHT * 0.08);
  const artW = Math.round(TEX_WIDTH * 0.85);
  const artH = Math.round(TEX_HEIGHT * 0.76);

  if (img && def) {
    const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
    const boxRatio = artW / artH;

    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;

    if (imgRatio > boxRatio) {
      // Image is wider -> crop horizontally centered
      sw = img.naturalHeight * boxRatio;
      sx = (img.naturalWidth - sw) / 2;
    } else {
      // Image is taller -> crop vertically (center or top)
      sh = img.naturalWidth / boxRatio;
      sy = def.isLandscape ? (img.naturalHeight - sh) / 2 : 0;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(artX, artY, artW, artH);
    ctx.clip();
    ctx.drawImage(img, sx, sy, sw, sh, artX, artY, artW, artH);
    ctx.restore();
  }

  // Red pixel/geometric frame overlay (transparent upper window + bottom stats box)
  if (frameImg) {
    ctx.drawImage(frameImg, 0, 0, TEX_WIDTH, TEX_HEIGHT);
  }

  // Bottom box ATK / HP for unit cards
  if (def?.type === 'unit') {
    const displayAtk = params.atk ?? def.atk ?? 0;
    const displayHp = params.hp ?? def.hp ?? 0;
    const origAtk = params.baseAtk ?? def.atk ?? 0;
    const origHp = params.baseHp ?? def.hp ?? 0;

    const atkTextColor =
      displayAtk > origAtk ? '#4ade80' : displayAtk < origAtk ? '#fb7185' : '#ffffff';
    const hpTextColor =
      displayHp > origHp ? '#4ade80' : displayHp < origHp ? '#fb7185' : '#ffffff';

    const boxCenterY = Math.round(TEX_HEIGHT * 0.903);

    // ATK (left side of bottom box)
    drawSwordIcon(ctx, 132, boxCenterY, 34, '#fb7185');
    ctx.fillStyle = atkTextColor;
    ctx.font = '800 38px "Cinzel", "Noto Sans Thai", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(displayAtk), 184, boxCenterY + 2);

    // HP (right side of bottom box)
    drawHeartIcon(ctx, 326, boxCenterY, 32, '#34d399');
    ctx.fillStyle = hpTextColor;
    ctx.font = '800 38px "Cinzel", "Noto Sans Thai", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(displayHp), 378, boxCenterY + 2);
  }

  if (params.frozen && params.cannotBlock) {
    drawSnowflakeBadge(ctx, -42);
    drawCannotBlockBadge(ctx, 42);
  } else if (params.frozen) {
    drawSnowflakeBadge(ctx, 0);
  } else if (params.cannotBlock) {
    drawCannotBlockBadge(ctx, 0);
  }
}

export function getCardFrontTexture(params: CardTextureParams): THREE.CanvasTexture {
  const def = CARDS[params.defId];
  const atk = params.atk ?? def?.atk ?? 0;
  const hp = params.hp ?? def?.hp ?? 0;
  const baseAtk = params.baseAtk ?? def?.atk ?? 0;
  const baseHp = params.baseHp ?? def?.hp ?? 0;
  const frozen = Boolean(params.frozen);
  const cannotBlock = Boolean(params.cannotBlock);

  const key = `${params.defId}|${atk}|${hp}|${baseAtk}|${baseHp}|${frozen ? 1 : 0}|${cannotBlock ? 1 : 0}`;
  const existing = frontTextureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = TEX_WIDTH;
  canvas.height = TEX_HEIGHT;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  // Initial paint (stats/bg) while images load
  paintCardCanvas(canvas, null, null, params);
  texture.needsUpdate = true;

  const artPromise = def?.image ? loadImage(def.image).catch(() => null) : Promise.resolve(null);
  const framePromise = loadImage(CARD_FRAME_SRC).catch(() => null);

  Promise.all([artPromise, framePromise]).then(([img, frameImg]) => {
    paintCardCanvas(canvas, img, frameImg, params);
    texture.needsUpdate = true;
  });

  frontTextureCache.set(key, texture);
  return texture;
}

export interface PlayerAvatarTextureParams {
  name: string;
  hp: number;
  maxHp: number;
  isEnemy: boolean;
  isActiveTurn: boolean;
  barrierActive: boolean;
}

const avatarTextureCache = new Map<string, THREE.CanvasTexture>();

export function getPlayerAvatarTexture(params: PlayerAvatarTextureParams): THREE.CanvasTexture {
  const key = `avatar|${params.name}|${params.hp}|${params.maxHp}|${params.isEnemy ? 1 : 0}|${params.isActiveTurn ? 1 : 0}|${params.barrierActive ? 1 : 0}`;
  const existing = avatarTextureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = TEX_WIDTH;
  canvas.height = TEX_HEIGHT;
  const ctx = canvas.getContext('2d')!;

  // Background radial gradient
  const grad = ctx.createRadialGradient(
    TEX_WIDTH / 2,
    TEX_HEIGHT * 0.38,
    30,
    TEX_WIDTH / 2,
    TEX_HEIGHT * 0.45,
    TEX_HEIGHT * 0.72
  );
  if (params.isEnemy) {
    grad.addColorStop(0, '#7f1d1d');
    grad.addColorStop(0.55, '#3b0712');
    grad.addColorStop(1, '#0f0a14');
  } else {
    grad.addColorStop(0, '#0c4a6e');
    grad.addColorStop(0.55, '#172554');
    grad.addColorStop(1, '#090d1a');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, TEX_WIDTH, TEX_HEIGHT);

  // Subtle decorative crest ring behind silhouette
  const cx = TEX_WIDTH / 2;
  const cy = TEX_HEIGHT * 0.37;
  ctx.beginPath();
  ctx.arc(cx, cy, 132, 0, Math.PI * 2);
  ctx.fillStyle = params.isEnemy ? 'rgba(244, 63, 94, 0.14)' : 'rgba(56, 189, 248, 0.14)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = params.isEnemy ? 'rgba(251, 113, 133, 0.45)' : 'rgba(125, 211, 252, 0.45)';
  ctx.stroke();

  // Simple stylized player silhouette / hood avatar
  ctx.fillStyle = params.isEnemy ? '#fda4af' : '#7dd3fc';
  // Head
  ctx.beginPath();
  ctx.arc(cx, cy - 34, 46, 0, Math.PI * 2);
  ctx.fill();
  // Shoulders / Cloak
  ctx.beginPath();
  ctx.moveTo(cx - 92, cy + 96);
  ctx.quadraticCurveTo(cx - 88, cy + 20, cx, cy + 22);
  ctx.quadraticCurveTo(cx + 88, cy + 20, cx + 92, cy + 96);
  ctx.closePath();
  ctx.fill();

  // Active turn badge at top
  if (params.isActiveTurn) {
    const bw = 220;
    const bh = 46;
    drawRoundedRectPath(ctx, (TEX_WIDTH - bw) / 2, 24, bw, bh, 23);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.92)';
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 24px "Noto Sans Thai", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('กำลังเล่น', cx, 48);
  }

  // Barrier shield badge
  if (params.barrierActive) {
    const bw = 210;
    const bh = 46;
    drawRoundedRectPath(ctx, (TEX_WIDTH - bw) / 2, 82, bw, bh, 14);
    ctx.fillStyle = 'rgba(14, 116, 144, 0.92)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#38bdf8';
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '700 24px "Noto Sans Thai", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🛡️ บาเรียทำงาน', cx, 106);
  }

  // Player Name
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 34px "Noto Sans Thai", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = params.isEnemy ? params.name : `${params.name} (คุณ)`;
  ctx.fillText(label.slice(0, 16), cx, TEX_HEIGHT - 148);

  // Prominent HP pill
  const hpW = 240;
  const hpH = 82;
  const hpX = (TEX_WIDTH - hpW) / 2;
  const hpY = TEX_HEIGHT - 108;
  drawRoundedRectPath(ctx, hpX, hpY, hpW, hpH, 20);
  ctx.fillStyle = params.isEnemy ? 'rgba(69, 10, 10, 0.92)' : 'rgba(7, 41, 74, 0.92)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = params.isEnemy ? '#fb7185' : '#38bdf8';
  ctx.stroke();

  drawHeartIcon(ctx, hpX + 58, hpY + hpH / 2, 42, params.isEnemy ? '#fb7185' : '#38bdf8');
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 48px "Cinzel", "Noto Sans Thai", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${params.hp}`, hpX + 150, hpY + hpH / 2 + 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  avatarTextureCache.set(key, texture);
  return texture;
}
