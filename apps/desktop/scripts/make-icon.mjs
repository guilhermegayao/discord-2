// Gera build/icon.png (256x256) sem dependências: a pedra de rubi da logo
// sobre um quadrado preto arredondado. O electron-builder converte o PNG
// para .ico. Uso: npm run icon -w @discord-2/desktop
//
// As faces são as mesmas da logo do site (apps/web/src/brand/RubiLogo.tsx),
// num quadro de 64x64.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const SIZE = 256;
const RADIUS = 56;
const BG = [9, 9, 11];
// Mesmo formato do atributo points do SVG: "x,y x,y ...".
const FACETS = [
  { fill: '#ff4d6d', points: '20,10 44,10 40,24 24,24' }, // mesa (topo)
  { fill: '#e11d48', points: '20,10 24,24 8,24' },
  { fill: '#a3102f', points: '44,10 56,24 40,24' },
  { fill: '#c8143c', points: '8,24 24,24 32,56' },
  { fill: '#e8264f', points: '24,24 40,24 32,56' },
  { fill: '#7a0b22', points: '40,24 56,24 32,56' },
  { fill: '#ffffff', opacity: 0.35, points: '23,12 31,12 28,19' }, // brilho
];
// A pedra ocupa 70% do ícone, centralizada (o desenho vai de y=10 a y=56).
const SCALE = (SIZE * 0.7) / 48;
const OFFSET_X = SIZE / 2 - 32 * SCALE;
const OFFSET_Y = SIZE / 2 - 33 * SCALE;
const SAMPLES = 4; // 4x4 amostras por pixel: bordas suavizadas

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const facets = FACETS.map(({ fill, opacity = 1, points }) => ({
  rgb: hex(fill),
  alpha: opacity,
  points: points
    .split(' ')
    .map((pair) => pair.split(',').map(Number))
    .map(([x, y]) => [OFFSET_X + x * SCALE, OFFSET_Y + y * SCALE]),
}));

/** Ponto dentro do polígono (regra par-ímpar). */
function inside(points, x, y) {
  let hit = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** Cobertura (0..1) do quadrado arredondado no pixel, com borda suavizada. */
function background(x, y) {
  const cx = Math.min(Math.max(x + 0.5, RADIUS), SIZE - RADIUS);
  const cy = Math.min(Math.max(y + 0.5, RADIUS), SIZE - RADIUS);
  const dist = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
  return Math.min(Math.max(RADIUS - dist + 0.5, 0), 1);
}

/** Cor do pixel: média das amostras, cada uma com as faces pintadas em ordem. */
function color(x, y) {
  const sum = [0, 0, 0];
  for (let sy = 0; sy < SAMPLES; sy++) {
    for (let sx = 0; sx < SAMPLES; sx++) {
      const px = x + (sx + 0.5) / SAMPLES;
      const py = y + (sy + 0.5) / SAMPLES;
      let c = BG;
      for (const f of facets) {
        if (inside(f.points, px, py)) c = c.map((v, i) => v * (1 - f.alpha) + f.rgb[i] * f.alpha);
      }
      c.forEach((v, i) => (sum[i] += v));
    }
  }
  return sum.map((v) => Math.round(v / SAMPLES ** 2));
}

// Cada linha do PNG começa com o byte do filtro (0 = nenhum), seguido de RGBA.
const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1));
for (let y = 0; y < SIZE; y++) {
  const row = y * (SIZE * 4 + 1);
  for (let x = 0; x < SIZE; x++) {
    raw.set([...color(x, y), Math.round(background(x, y) * 255)], row + 1 + x * 4);
  }
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

const header = Buffer.alloc(13);
header.writeUInt32BE(SIZE, 0);
header.writeUInt32BE(SIZE, 4);
header.set([8, 6, 0, 0, 0], 8); // 8 bits, RGBA, compressão/filtro/entrelaçamento padrão

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', header),
  chunk('IDAT', deflateSync(raw)),
  chunk('IEND', Buffer.alloc(0)),
]);

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'build', 'icon.png');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, png);
console.log(`ícone gerado em ${out}`);
