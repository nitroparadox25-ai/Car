import fs from 'node:fs';
import { daylight } from './daylight-v12.mjs';

// Pure-Node Radiance RGBE (.hdr) single-scattering sky & environment probe baker.
// Generates 1024x512 visible sky maps (with solar disc / stars) and 512x256 sun-disc-free IBL probes.
const R = 6371000, A = 100000, Hr = 8000, Hm = 1200;
const bR = [5.8e-6, 13.5e-6, 33.1e-6], bM = [3.6e-6, 3.6e-6, 3.6e-6];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sstep = (a, b, t) => { const u = clamp((t - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

// Tileable 256x256 smoothed value noise for continuous cloud planes
const N = 256;
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const rng = mulberry32(314159);
const rawNoise = new Float32Array(N * N);
for (let i = 0; i < N * N; i++) rawNoise[i] = rng();
// 2-pass 3x3 box/gaussian wrap blur + normalize
function blurWrap(src) {
  const dst = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let s = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const w = (dx === 0 && dy === 0) ? 4 : (dx === 0 || dy === 0) ? 2 : 1;
      s += w * src[((y + dy + N) % N) * N + ((x + dx + N) % N)];
    }
    dst[y * N + x] = s / 16;
  }
  return dst;
}
let grid = blurWrap(blurWrap(rawNoise));
let mean = 0, sq = 0;
for (let i = 0; i < grid.length; i++) mean += grid[i];
mean /= grid.length;
for (let i = 0; i < grid.length; i++) { const d = grid[i] - mean; sq += d * d; }
const std = Math.sqrt(sq / grid.length) || 1;
for (let i = 0; i < grid.length; i++) grid[i] = (grid[i] - mean) / std;

function sampleGrid(px, pz) {
  const x = ((px % N) + N) % N, z = ((pz % N) + N) % N;
  const x0 = Math.floor(x), z0 = Math.floor(z), x1 = (x0 + 1) % N, z1 = (z0 + 1) % N;
  const fx = x - x0, fz = z - z0;
  const a = grid[z0 * N + x0] * (1 - fx) + grid[z0 * N + x1] * fx;
  const b = grid[z1 * N + x0] * (1 - fx) + grid[z1 * N + x1] * fx;
  return a * (1 - fz) + b * fz;
}
function cloudField(px, pz) {
  return 0.56 * sampleGrid(px * 0.50, pz * 0.50) +
         0.27 * sampleGrid(px * 1.03, pz * 1.03) +
         0.12 * sampleGrid(px * 2.12, pz * 2.12) +
         0.05 * sampleGrid(px * 4.40, pz * 4.40);
}
function starField(dx, dy, dz) {
  if (dy <= 0.02) return 0;
  const u = Math.floor((Math.atan2(dz, dx) / (2 * Math.PI) + 0.5) * 640);
  const v = Math.floor((Math.asin(clamp(dy, -1, 1)) / Math.PI + 0.5) * 320);
  let h = Math.imul(u ^ 0x9e3779b9, 374761393) ^ Math.imul(v ^ 0x85ebca6b, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  const r = h / 4294967296;
  return r > 0.9968 ? Math.pow((r - 0.9968) / 0.0032, 2.2) * 3.2 * sstep(0.02, 0.25, dy) : 0;
}
function pathLen(px, py, pz, dx, dy, dz) {
  const dot = px * dx + py * dy + pz * dz;
  const p2 = px * px + py * py + pz * pz;
  return -dot + Math.sqrt(Math.max(0, dot * dot + (R + A) * (R + A) - p2));
}

function writeRGBE(path, W, H, data) {
  const header = Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${H} +X ${W}\n`, 'ascii');
  const chunks = [header];
  const scan = Buffer.allocUnsafe(W * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = (y * W + x) * 3;
      const r = data[k], g = data[k + 1], b = data[k + 2];
      const maxC = Math.max(r, g, b);
      if (maxC < 1e-32) {
        scan[x] = scan[W + x] = scan[2 * W + x] = scan[3 * W + x] = 0;
      } else {
        const exp = Math.floor(Math.log2(maxC)) + 1;
        const scale = 256 / Math.pow(2, exp);
        scan[x] = clamp(Math.floor(r * scale), 0, 255);
        scan[W + x] = clamp(Math.floor(g * scale), 0, 255);
        scan[2 * W + x] = clamp(Math.floor(b * scale), 0, 255);
        scan[3 * W + x] = clamp(exp + 128, 0, 255);
      }
    }
    // Emit RLE scanline header (2, 2, W>>8, W&0xff) + uncompressed runs per channel (valid RGBE RLE <= 127 literals)
    const hdr = Buffer.from([2, 2, (W >> 8) & 0xff, W & 0xff]);
    chunks.push(hdr);
    for (let c = 0; c < 4; c++) {
      let pos = 0;
      while (pos < W) {
        const run = Math.min(127, W - pos);
        chunks.push(Buffer.from([run]));
        chunks.push(Buffer.from(scan.subarray(c * W + pos, c * W + pos + run)));
        pos += run;
      }
    }
  }
  fs.writeFileSync(path, Buffer.concat(chunks));
}

const configs = [
  { coverage: 0.28, cloudOff: [58, 91], cloudTint: [1.0, 0.98, 0.94], cloudLit: [2.6, 2.5, 2.35], cloudDark: [0.28, 0.34, 0.44], skyMult: 19.5, ground: [0.15, 0.16, 0.12], disc: [36, 30, 22], discSize: [0.0045, 0.011], night: 0 },
  { coverage: 0.30, cloudOff: [24, 37], cloudTint: [1.05, 0.78, 0.56], cloudLit: [2.7, 2.1, 1.55], cloudDark: [0.22, 0.22, 0.29], skyMult: 19.0, ground: [0.14, 0.13, 0.10], disc: [34, 21, 10], discSize: [0.0055, 0.014], night: 0 },
  { coverage: 0.22, cloudOff: [24, 37], cloudTint: [1.0, 1.0, 1.0], cloudLit: [2.9, 2.85, 2.75], cloudDark: [0.30, 0.37, 0.47], skyMult: 20.5, ground: [0.16, 0.17, 0.13], disc: [38, 34, 28], discSize: [0.0042, 0.010], night: 0 },
  { coverage: 0.90, cloudOff: [11, 19], cloudTint: [0.92, 0.95, 1.0], cloudLit: [0.68, 0.72, 0.78], cloudDark: [0.22, 0.25, 0.29], skyMult: 7.5, ground: [0.08, 0.09, 0.075], disc: [0, 0, 0], discSize: [0.004, 0.009], night: 0 },
  { coverage: 0.34, cloudOff: [42, 17], cloudTint: [1.1, 0.62, 0.42], cloudLit: [1.35, 0.72, 0.48], cloudDark: [0.08, 0.09, 0.15], skyMult: 11.5, ground: [0.045, 0.04, 0.045], disc: [22, 9, 3], discSize: [0.007, 0.018], night: 0.15 },
  { coverage: 0.18, cloudOff: [71, 29], cloudTint: [0.45, 0.56, 0.78], cloudLit: [0.14, 0.18, 0.28], cloudDark: [0.018, 0.024, 0.042], skyMult: 1.5, ground: [0.012, 0.014, 0.018], disc: [2.4, 2.8, 3.6], discSize: [0.006, 0.014], night: 1 },
];

const W = 1024, H = 512, report = [];
for (let i = 0; i < daylight.length; i++) {
  const dcfg = daylight[i], c = configs[i];
  const slen = Math.hypot(...dcfg.dir);
  const sun = dcfg.dir.map(v => v / slen);
  const visible = new Float32Array(W * H * 3);
  const envSrc = new Float32Array(W * H * 3);

  for (let row = 0; row < H; row++) {
    const v = (row + 0.5) / H, theta = (0.5 - v) * Math.PI;
    const sinT = Math.sin(theta), cosT = Math.cos(theta);
    const yc = Math.max(sinT, 0.003);
    for (let col = 0; col < W; col++) {
      const u = (col + 0.5) / W, phi = (u - 0.5) * 2 * Math.PI;
      const vx = cosT * Math.cos(phi), vz = cosT * Math.sin(phi), vy = sinT;
      const nrm = Math.hypot(vx, yc, vz);
      const dx = vx / nrm, dy = yc / nrm, dz = vz / nrm;
      const mu = clamp(dx * sun[0] + dy * sun[1] + dz * sun[2], -1, 1);
      const pr = 3 / (16 * Math.PI) * (1 + mu * mu);
      const g = 0.76;
      const pm = 3 / (8 * Math.PI) * ((1 - g * g) * (1 + mu * mu)) / ((2 + g * g) * Math.pow(Math.max(1 + g * g - 2 * g * mu, 1e-4), 1.5));

      const len = pathLen(0, R + 25, 0, dx, dy, dz), step = len / 20;
      let odR = 0, odM = 0, sr0 = 0, sr1 = 0, sr2 = 0, sm0 = 0, sm1 = 0, sm2 = 0;
      for (let k = 0; k < 20; k++) {
        const dist = (k + 0.5) * step;
        const px = dx * dist, py = R + 25 + dy * dist, pz = dz * dist;
        const h = Math.max(0, Math.hypot(px, py, pz) - R);
        const r = Math.exp(-h / Hr) * step, m = Math.exp(-h / Hm) * step;
        odR += r; odM += m;
        const sl = pathLen(px, py, pz, sun[0], sun[1], sun[2]) / 8;
        let sR = 0, sM = 0;
        for (let j = 0; j < 8; j++) {
          const sd = (j + 0.5) * sl;
          const sh = Math.max(0, Math.hypot(px + sun[0] * sd, py + sun[1] * sd, pz + sun[2] * sd) - R);
          sR += Math.exp(-sh / Hr) * sl; sM += Math.exp(-sh / Hm) * sl;
        }
        const tr0 = Math.exp(-(odR + sR) * bR[0] - (odM + sM) * bM[0] * 1.1);
        const tr1 = Math.exp(-(odR + sR) * bR[1] - (odM + sM) * bM[1] * 1.1);
        const tr2 = Math.exp(-(odR + sR) * bR[2] - (odM + sM) * bM[2] * 1.1);
        sr0 += tr0 * r; sr1 += tr1 * r; sr2 += tr2 * r;
        sm0 += tr0 * m; sm1 += tr1 * m; sm2 += tr2 * m;
      }

      let rC = (sr0 * bR[0] * pr + sm0 * bM[0] * pm) * c.skyMult;
      let gC = (sr1 * bR[1] * pr + sm1 * bM[1] * pm) * c.skyMult;
      let bC = (sr2 * bR[2] * pr + sm2 * bM[2] * pm) * c.skyMult;

      if (c.night > 0) {
        // Subtle twilight horizon & deep night sky glow + pinpoint stars
        const airglow = sstep(0.35, -0.02, dy) * c.night;
        rC += 0.015 * airglow + 0.008 * c.night;
        gC += 0.024 * airglow + 0.014 * c.night;
        bC += 0.048 * airglow + 0.036 * c.night;
      }

      // Cloud plane
      const px = vx / Math.max(vy, 0.055) * 12 + c.cloudOff[0];
      const pz = vz / Math.max(vy, 0.055) * 12 + c.cloudOff[1];
      const f = cloudField(px, pz);
      const thr = 0.35 - c.coverage * 0.85;
      let mask = sstep(thr, thr + 0.50, f) * sstep(0.015, 0.14, vy);
      if (i === 3) mask = Math.max(mask, sstep(0, 0.22, vy) * 0.82);
      const lit = sstep(-0.25, 0.4, cloudField(px + sun[0] * 1.4, pz + sun[2] * 1.4) - f + 0.08);
      const cR = (c.cloudDark[0] * (1 - lit) + c.cloudLit[0] * lit) * c.cloudTint[0];
      const cG = (c.cloudDark[1] * (1 - lit) + c.cloudLit[1] * lit) * c.cloudTint[1];
      const cB = (c.cloudDark[2] * (1 - lit) + c.cloudLit[2] * lit) * c.cloudTint[2];

      rC = rC * (1 - mask) + cR * mask;
      gC = gC * (1 - mask) + cG * mask;
      bC = bC * (1 - mask) + cB * mask;

      // Ground hemisphere shading with realistic horizon bounce
      const blend = sstep(-0.12, 0.015, vy);
      const gFactor = 0.72 + 0.28 * sstep(-0.9, 0.0, vy);
      const gR = c.ground[0] * gFactor, gG = c.ground[1] * gFactor, gB = c.ground[2] * gFactor;
      rC = Math.max(0.001, rC * blend + gR * (1 - blend));
      gC = Math.max(0.001, gC * blend + gG * (1 - blend));
      bC = Math.max(0.001, bC * blend + gB * (1 - blend));

      const k = (row * W + col) * 3;
      envSrc[k] = rC; envSrc[k + 1] = gC; envSrc[k + 2] = bC;

      let vR = rC, vG = gC, vB = bC;
      if (c.night >= 0.8) {
        const star = starField(vx, vy, vz) * (1 - mask);
        vR += star * 0.85; vG += star * 0.92; vB += star * 1.05;
      }
      if (c.disc[0] > 0 && vy > -0.02) {
        const ang = Math.acos(mu);
        const disc = (1 - sstep(c.discSize[0], c.discSize[1], ang)) * (1 - mask * 0.85);
        vR += disc * c.disc[0]; vG += disc * c.disc[1]; vB += disc * c.disc[2];
      }
      visible[k] = vR; visible[k + 1] = vG; visible[k + 2] = vB;
    }
  }

  // Downsample 2x2 area average for 512x256 environment probe
  const eW = 512, eH = 256, env = new Float32Array(eW * eH * 3);
  for (let y = 0; y < eH; y++) for (let x = 0; x < eW; x++) {
    const k0 = ((y * 2) * W + (x * 2)) * 3;
    const k1 = k0 + 3, k2 = k0 + W * 3, k3 = k2 + 3;
    const d = (y * eW + x) * 3;
    env[d] = (envSrc[k0] + envSrc[k1] + envSrc[k2] + envSrc[k3]) * 0.25;
    env[d + 1] = (envSrc[k0 + 1] + envSrc[k1 + 1] + envSrc[k2 + 1] + envSrc[k3 + 1]) * 0.25;
    env[d + 2] = (envSrc[k0 + 2] + envSrc[k1 + 2] + envSrc[k2 + 2] + envSrc[k3 + 2]) * 0.25;
  }

  writeRGBE(`assets/v12-sky-${i}.hdr`, W, H, visible);
  writeRGBE(`assets/v12-env-${i}.hdr`, eW, eH, env);
  let maxLum = 0;
  for (let p = 0; p < visible.length; p += 3) {
    maxLum = Math.max(maxLum, 0.2126 * visible[p] + 0.7152 * visible[p + 1] + 0.0722 * visible[p + 2]);
  }
  report.push({ preset: dcfg.name, maxSkyLum: +maxLum.toFixed(2), skyBytes: fs.statSync(`assets/v12-sky-${i}.hdr`).size, envBytes: fs.statSync(`assets/v12-env-${i}.hdr`).size });
}
fs.writeFileSync('V12_SKY_RESULTS.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
