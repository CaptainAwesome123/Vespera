/* =====================================================================
   Neuaufbau Schritt 7: LATERNENLICHT-RASTER (Prinzip einer gebackenen Lichtkarte / Lightmap in Unreal)
   Bisher bekamen die Fassaden überall denselben warmen Schein von unten, egal ob eine Laterne davor stand.
   Jetzt wird einmal beim Aufbau ein Raster über die Stadt gelegt (4 m je Zelle): jede Laterne trägt in ihrem
   Umkreis Licht ein (Wandleuchten kleiner). Der Fassaden-Shader liest daraus mit einem einzigen Texturzugriff,
   wie hell die Wand an dieser Stelle von Laternen beschienen wird: helle Lichtinseln an den Laternen, dazwischen
   dunklere Wand, im Mittel so hell wie vorher. Keine neue Schleife, kein neuer Shader.
   U.uLampBox.z = 0 (Labore ohne Stadt): der Shader verhält sich wie vorher.
   ===================================================================== */
import { T, U } from './core.js';

export const LAMPENLICHT = { tex: null, w: 0, h: 0, ms: 0, mittel: 0 };
const ZELLE = 4, R = 16, R_WAND = 8, OBEN = 2.5;   // gespeichert wird Licht / (OBEN * Mittel)

export function bauLampenlicht(lamps, segs) {   // aus facade-shader.js: lamps {x, z, wall}, segs (Bauteile der Häuser)
  const t0 = performance.now();
  if (!lamps.length) return null;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const l of lamps) { x0 = Math.min(x0, l.x); z0 = Math.min(z0, l.z); x1 = Math.max(x1, l.x); z1 = Math.max(z1, l.z); }
  x0 -= R + ZELLE; z0 -= R + ZELLE; x1 += R + ZELLE; z1 += R + ZELLE;
  const W = Math.min(1024, Math.ceil((x1 - x0) / ZELLE)), H = Math.min(1024, Math.ceil((z1 - z0) / ZELLE));
  const sx = (x1 - x0) / W, sz = (z1 - z0) / H, F = new Float32Array(W * H);
  for (const l of lamps) {
    const r = l.wall ? R_WAND : R, k = l.wall ? 0.6 : 1, r2 = r * r;
    const ia = Math.max(0, Math.floor((l.x - r - x0) / sx)), ib = Math.min(W - 1, Math.ceil((l.x + r - x0) / sx));
    const ja = Math.max(0, Math.floor((l.z - r - z0) / sz)), jb = Math.min(H - 1, Math.ceil((l.z + r - z0) / sz));
    for (let j = ja; j <= jb; j++) {
      const dz = z0 + (j + 0.5) * sz - l.z;
      for (let i = ia; i <= ib; i++) {
        const dx = x0 + (i + 0.5) * sx - l.x, q = 1 - (dx * dx + dz * dz) / r2;
        if (q > 0) F[j * W + i] += k * q * q;
      }
    }
  }
  // Mittel an den Hauswänden (Mitten der vier Seiten jedes Bauteils, auch die unbeleuchteten): der Shader rechnet mit
  // Licht/Mittel, so bleibt die Stadt im Ganzen so hell wie vorher, nur ungleich verteilt
  const bei = (x, z) => { const i = Math.floor((x - x0) / sx), j = Math.floor((z - z0) / sz); return i >= 0 && j >= 0 && i < W && j < H ? F[j * W + i] : 0; };
  let s = 0, n = 0;
  for (const g of segs || []) { if (g.y0 > 3) continue; const c = Math.cos(g.ry || 0), q = Math.sin(g.ry || 0), hw = g.w / 2 + 1, hd = g.d / 2 + 1;
    for (const [a, b] of [[hw, 0], [-hw, 0], [0, hd], [0, -hd]]) { s += bei(g.x + a * c + b * q, g.z - a * q + b * c); n++; } }
  if (!n) for (let i = 0; i < F.length; i++) if (F[i] > 0.02) { s += F[i]; n++; }
  const m = n && s > 0 ? s / n : 1, D = new Uint8Array(W * H);
  for (let i = 0; i < F.length; i++) D[i] = Math.min(255, Math.round(F[i] / (m * OBEN) * 255));
  const tex = new T.DataTexture(D, W, H, T.RedFormat, T.UnsignedByteType);
  tex.magFilter = tex.minFilter = T.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  U.uLampGrid.value = tex; U.uLampBox.value.set(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0));
  Object.assign(LAMPENLICHT, { tex, w: W, h: H, mittel: +m.toFixed(3), ms: Math.round(performance.now() - t0) });
  return tex;
}
// GLSL: Laternenlicht an einer Weltstelle relativ zum Mittel (0 = dunkel, 1 = mittel, bis 2,5); ohne Raster immer 1
export const LAMPENLICHT_GLSL = `uniform sampler2D uLampGrid; uniform vec4 uLampBox;
float lampenlicht(vec3 w) {
  if (uLampBox.z <= 0.0) return 1.0;
  vec2 uv = (w.xz - uLampBox.xy) * uLampBox.zw;
  float inn = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  return texture2D(uLampGrid, uv).r * ${OBEN.toFixed(1)} * inn;
}`;
