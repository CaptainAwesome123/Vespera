/* Neuaufbau Schritt 8: aus serpentine.js ausgelagert. Gemalte Texturen und UV-Helfer für Böden, Wände und Pflaster
   (Marmor, Parkett, Tapete, Holz, Teppich, Platten, Kopfstein) und abgerundete Kästen. serpentine.js reicht alles weiter. */
import { T, mulberry32, canvasTex, R, MOBILE, ANISO, freeAfterUpload } from './core.js';
import { an } from './einstellungen.js';
// UVs aus Weltkoordinaten: Böden von oben, Wände entlang ihrer Fläche, damit Muster nicht gestreckt werden
// V41: Quader mit weich gerundeten Kanten und Ecken (Superellipsoid): für geschnittene Hecken und Polster
export function roundBoxGeo(w, h, d, pw = 5) {
  const g = new T.BoxGeometry(w, h, d, Math.max(2, Math.round(w)), Math.max(2, Math.round(h * 2)), Math.max(2, Math.round(d))), P = g.attributes.position.array, hx = w / 2, hy = h / 2, hz = d / 2;
  for (let i = 0; i < P.length; i += 3) { const nx = P[i] / hx, ny = P[i + 1] / hy, nz = P[i + 2] / hz, n = Math.pow(Math.abs(nx) ** pw + Math.abs(ny) ** pw + Math.abs(nz) ** pw, 1 / pw) || 1; P[i] /= n; P[i + 1] /= n; P[i + 2] /= n; }
  g.computeVertexNormals(); return g;
}
export function worldUV(g, sc) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, uv = g.attributes.uv.array;
  for (let i = 0, j = 0; i < p.length; i += 3, j += 2) {
    if (Math.abs(n[i + 1]) > 0.7) { uv[j] = p[i] / sc; uv[j + 1] = p[i + 2] / sc; }
    else { const l = Math.hypot(n[i], n[i + 2]) || 1; uv[j] = (p[i] * -n[i + 2] + p[i + 2] * n[i]) / l / sc; uv[j + 1] = p[i + 1] / sc; }
  }
  g.attributes.uv.needsUpdate = true;
}
// Marmorboden: polierte Platten im Schachbrett, Adern, feine Fugen, Messingeinlagen
export function marbleFloorTextures() {
  const rr = mulberry32(6262);
  return texSet(512, (g, gr, gh, W) => {
    const n = 4, s = W / n;
    gh.fillStyle = '#000'; gh.fillRect(0, 0, W, W);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = i * s, y = j * s, light = (i + j) % 2 === 0;
      const gg = g.createLinearGradient(x, y, x + s, y + s);
      if (light) { gg.addColorStop(0, '#ece4d4'); gg.addColorStop(1, '#d6ccb8'); } else { gg.addColorStop(0, '#1d1a19'); gg.addColorStop(1, '#121010'); }
      g.fillStyle = gg; g.fillRect(x, y, s, s);
      g.save(); g.beginPath(); g.rect(x, y, s, s); g.clip();
      for (let k = 0; k < 6; k++) {
        g.strokeStyle = light ? `rgba(120,105,90,${0.1 + rr() * 0.22})` : `rgba(170,150,120,${0.05 + rr() * 0.12})`; g.lineWidth = 0.4 + rr() * 1.4;
        g.beginPath(); let px = x + rr() * s, py = y - 4; g.moveTo(px, py);
        while (py < y + s + 4) { const nx = px + (rr() - 0.5) * 40, ny = py + 8 + rr() * 24; g.quadraticCurveTo(px + (rr() - 0.5) * 30, (py + ny) / 2, nx, ny); px = nx; py = ny; }
        g.stroke();
      }
      for (let k = 0; k < 300; k++) { g.fillStyle = light ? `rgba(150,140,120,${rr() * 0.15})` : `rgba(90,80,70,${rr() * 0.2})`; g.fillRect(x + rr() * s, y + rr() * s, 1, 1); }
      g.restore();
      const rv = Math.round(18 + rr() * 22); gr.fillStyle = `rgb(${rv},${rv},${rv})`; gr.fillRect(x, y, s, s);
      gh.fillStyle = 'rgb(220,0,0)'; gh.fillRect(x + 1.5, y + 1.5, s - 3, s - 3);
    }
    g.strokeStyle = '#b8924e'; g.lineWidth = 2; gr.strokeStyle = '#555'; gr.lineWidth = 3;
    for (let i = 0; i <= n; i++) for (const c of [g, gr]) { c.beginPath(); c.moveTo(i * s, 0); c.lineTo(i * s, W); c.moveTo(0, i * s); c.lineTo(W, i * s); c.stroke(); }
  }, 1.2);
}
// Teppich: Art-Déco-Muster mit Bordüre, Mittelmedaillon und Flor
export function rugTex() {
  return canvasTex(512, 512, (g, W, H) => {
    const rr = mulberry32(8181);
    g.fillStyle = '#4e1216'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1c2a2a'; g.fillRect(14, 14, W - 28, H - 28); g.fillStyle = '#5a161a'; g.fillRect(40, 40, W - 80, H - 80);
    g.strokeStyle = '#c9a258'; g.lineWidth = 3; g.strokeRect(20, 20, W - 40, H - 40); g.strokeRect(36, 36, W - 72, H - 72);
    for (let i = 0; i < 16; i++) { const t = 40 + i * (W - 80) / 16; for (const [x, y, r] of [[t + 14, 27, 0], [t + 14, H - 27, Math.PI], [27, t + 14, -Math.PI / 2], [W - 27, t + 14, Math.PI / 2]]) { g.save(); g.translate(x, y); g.rotate(r); g.fillStyle = '#c9a258'; g.beginPath(); g.moveTo(-8, 5); g.lineTo(0, -5); g.lineTo(8, 5); g.fill(); g.restore(); } }
    g.save(); g.translate(W / 2, H / 2);
    for (let r = 150; r > 20; r -= 26) { g.fillStyle = r % 52 === 46 ? '#1c3a36' : '#6e1c20'; g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.8, 0); g.lineTo(0, r); g.lineTo(-r * 0.8, 0); g.closePath(); g.fill(); g.strokeStyle = '#c9a258'; g.lineWidth = 2; g.stroke(); }
    g.strokeStyle = 'rgba(201,162,88,0.55)'; g.lineWidth = 1.5; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(a) * 30, Math.sin(a) * 30); g.lineTo(Math.cos(a) * 200, Math.sin(a) * 200); g.stroke(); }
    g.restore();
    for (let k = 0; k < 9000; k++) { g.fillStyle = `rgba(${rr() < 0.5 ? '0,0,0' : '255,220,200'},${rr() * 0.07})`; g.fillRect(rr() * W, rr() * H, 1, 1.5); }
  });
}
// Holzvertäfelung: Füllungen mit Rahmen und Maserung
export function woodPanelTextures() {
  const rr = mulberry32(7373);
  return texSet(256, (g, gr, gh, W) => {
    g.fillStyle = '#3a2214'; g.fillRect(0, 0, W, W); gr.fillStyle = '#6a6a6a'; gr.fillRect(0, 0, W, W); gh.fillStyle = 'rgb(120,0,0)'; gh.fillRect(0, 0, W, W);
    for (let k = 0; k < 140; k++) { g.strokeStyle = `rgba(${rr() < 0.5 ? '20,10,4' : '90,56,30'},${0.15 + rr() * 0.25})`; g.lineWidth = 0.5 + rr(); const y = rr() * W; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W * 0.3, y + (rr() - 0.5) * 8, W * 0.7, y + (rr() - 0.5) * 8, W, y); g.stroke(); }
    for (const [x, y, w, h] of [[16, 20, 96, 216], [144, 20, 96, 216]]) {
      g.fillStyle = 'rgba(70,40,20,0.35)'; g.fillRect(x, y, w, h);
      g.strokeStyle = 'rgba(200,150,80,0.35)'; g.lineWidth = 1.5; g.strokeRect(x + 4, y + 4, w - 8, h - 8);
      gh.fillStyle = 'rgb(60,0,0)'; gh.fillRect(x, y, w, h); gh.fillStyle = 'rgb(170,0,0)'; gh.fillRect(x + 8, y + 8, w - 16, h - 16);
    }
  }, 2.5);
}

/* ---------- Boden ---------- */
// Farbe, Rauheit und Relief (Normalenkarte aus einer Höhenkarte) aus einer Zeichenfunktion
// Unscharfmaskierung (nahtlos): Farbe + k * (Farbe - 3x3-Mittel) lässt Fugen und Körnung schärfer wirken
export function sharpen(g, N, k) {
  // V37: 3x3-Mittel getrennt in Zeilen und Spalten (gleiches Ergebnis, ein Drittel der Lesezugriffe)
  const im = g.getImageData(0, 0, N, N), d = im.data, src = new Uint8ClampedArray(d), h = new Uint16Array(N * N * 4), R = N * 4;
  for (let y = 0; y < N; y++) {
    const r = y * R;
    for (let x = 0; x < N; x++) {
      const i = r + x * 4, im4 = r + (x === 0 ? N - 1 : x - 1) * 4, ip4 = r + (x === N - 1 ? 0 : x + 1) * 4;
      h[i] = src[im4] + src[i] + src[ip4]; h[i + 1] = src[im4 + 1] + src[i + 1] + src[ip4 + 1]; h[i + 2] = src[im4 + 2] + src[i + 2] + src[ip4 + 2];
    }
  }
  // V64: die drei Farbkanäle ausgeschrieben statt innerer Schleife (gleiche Rechnung, gleiches Ergebnis, schneller beim Laden)
  for (let y = 0; y < N; y++) {
    const r = y * R, rm = (y === 0 ? N - 1 : y - 1) * R - r, rp = (y === N - 1 ? 0 : y + 1) * R - r;
    for (let i = r, e = r + R; i < e; i += 4) {
      let v = src[i]; d[i] = v + k * (v - (h[rm + i] + h[i] + h[rp + i]) / 9);
      v = src[i + 1]; d[i + 1] = v + k * (v - (h[rm + i + 1] + h[i + 1] + h[rp + i + 1]) / 9);
      v = src[i + 2]; d[i + 2] = v + k * (v - (h[rm + i + 2] + h[i + 2] + h[rp + i + 2]) / 9);
    }
  }
  g.putImageData(im, 0, 0);
}
export function texSet(W, draw, strength = 2.2, S = 0) {
  // am PC feiner: kleine Kacheln dreifach, große zweieinhalbfach aufgelöst (S = 0); S fest vorgegeben gilt nur am PC
  if (MOBILE) S = 1; else if (!S) S = W <= 256 ? 3 : 2.5;
  const N = W * S;
  // V64: Leinwände, die danach ausgelesen werden (Farbe zum Schärfen, Höhe für die Normalenkarte), gleich im Arbeitsspeicher anlegen;
  // mit Grafikbeschleunigung musste Chrome sonst jedes Bild erst von der Grafikkarte zurückholen
  const mk = rd => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', rd ? { willReadFrequently: true } : undefined); g.scale(S, S); return [c, g]; };
  const [c, g] = mk(!MOBILE), [r, gr] = mk(false), [, gh] = mk(true);
  draw(g, gr, gh, W);
  if (!MOBILE) sharpen(g, N, 0.5);
  const hd = gh.getImageData(0, 0, N, N).data, nc = document.createElement('canvas'); nc.width = nc.height = N;
  const nctx = nc.getContext('2d'), out = nctx.createImageData(N, N), o = out.data;
  // Höhe als Zahl 0..1 einmal vorab, Nachbarn ohne Modulo je Pixel (gleiche Rechnung wie vorher, nur schneller)
  const hf = new Float64Array(N * N); for (let j = 0; j < N * N; j++) hf[j] = hd[j * 4] / 255;
  for (let y = 0; y < N; y++) {
    const r0 = y * N, rm = ((y + N - 1) % N) * N, rp = ((y + 1) % N) * N;
    for (let x = 0; x < N; x++) {
      const xm = x === 0 ? N - 1 : x - 1, xp = x === N - 1 ? 0 : x + 1;
      const dx = (hf[r0 + xp] - hf[r0 + xm]) * strength * S / 2, dy = (hf[rp + x] - hf[rm + x]) * strength * S / 2, l = Math.sqrt(dx * dx + dy * dy + 1), i = (r0 + x) * 4;
      o[i] = (-dx / l * 0.5 + 0.5) * 255; o[i + 1] = (dy / l * 0.5 + 0.5) * 255; o[i + 2] = (1 / l * 0.5 + 0.5) * 255; o[i + 3] = 255;
    }
  }
  nctx.putImageData(out, 0, 0);
  const map = new T.CanvasTexture(c), rough = new T.CanvasTexture(r), normal = new T.CanvasTexture(nc);
  for (const t of [map, rough, normal]) { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = ANISO; freeAfterUpload(t); }   // V64: auch am PC (vorher nur am Handy)
  return { map, rough, normal };
}
// Gehwegplatten: Betonplatten mit Fugen, Körnung, Rissen, Flecken und nassen Stellen
export function slabTextures() {
  const rr = mulberry32(4242);
  return texSet(512, (g, gr, gh, W) => {
    g.fillStyle = '#2a2e31'; g.fillRect(0, 0, W, W); gr.fillStyle = '#404040'; gr.fillRect(0, 0, W, W); gh.fillStyle = '#000'; gh.fillRect(0, 0, W, W);
    const n = 3, s = W / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = i * s, y = j * s, v = 0.9 + rr() * 0.14, warm = rr() * 6;
      g.fillStyle = `rgb(${Math.round((74 + warm) * v)},${Math.round(78 * v)},${Math.round((84 - warm) * v)})`; g.fillRect(x + 2, y + 2, s - 4, s - 4);
      for (let k = 0; k < 1400; k++) { g.fillStyle = `rgba(${rr() < 0.5 ? '20,20,22' : '120,122,120'},${0.05 + rr() * 0.09})`; g.fillRect(x + 2 + rr() * (s - 4), y + 2 + rr() * (s - 4), 0.5 + rr(), 0.5 + rr()); }
      for (let k = 0; k < 5; k++) { const rg = g.createRadialGradient(0, 0, 0, 0, 0, 1); rg.addColorStop(0, `rgba(${rr() < 0.6 ? '25,24,22' : '140,140,135'},0.12)`); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(x + rr() * s, y + rr() * s); g.scale(10 + rr() * 30, 8 + rr() * 22); g.fillStyle = rg; g.fillRect(-1, -1, 2, 2); g.restore(); }
      g.strokeStyle = 'rgba(160,160,155,0.12)'; g.lineWidth = 1.5; g.strokeRect(x + 3.5, y + 3.5, s - 7, s - 7);
      if (rr() < 0.25) { g.strokeStyle = 'rgba(15,15,16,0.7)'; g.lineWidth = 1; g.beginPath(); let px = x + rr() * s, py = y + 2; g.moveTo(px, py); for (let k = 0; k < 7; k++) { px += (rr() - 0.5) * 22; py += s / 7; g.lineTo(px, py); } g.stroke(); }
      if (rr() < 0.4) { g.fillStyle = 'rgba(20,18,16,0.25)'; g.beginPath(); g.ellipse(x + rr() * s, y + rr() * s, 6 + rr() * 22, 4 + rr() * 14, rr() * 3, 0, Math.PI * 2); g.fill(); }
      const wet = rr(); const rv = Math.round(60 + 130 * (1 - wet * 0.8));
      gr.fillStyle = `rgb(${rv},${rv},${rv})`; gr.fillRect(x + 2, y + 2, s - 4, s - 4);
      if (wet > 0.55) { gr.fillStyle = 'rgb(25,25,25)'; gr.beginPath(); gr.ellipse(x + s * 0.5, y + s * 0.5, s * 0.35 * wet, s * 0.25 * wet, rr() * 3, 0, Math.PI * 2); gr.fill(); }
      const hgr = gh.createLinearGradient(x, y, x + s, y + s); hgr.addColorStop(0, 'rgb(210,0,0)'); hgr.addColorStop(1, 'rgb(180,0,0)');
      gh.fillStyle = hgr; gh.fillRect(x + 2, y + 2, s - 4, s - 4); gh.fillStyle = 'rgb(225,0,0)'; gh.fillRect(x + 5, y + 5, s - 10, s - 10);
    }
  }, 2.0);
}
// Stabparkett für Innenräume: versetzte Eichendielen mit Maserung, Astlöchern, Fugen und Glanz
export function parquetTextures() {
  const rr = mulberry32(5151);
  return texSet(512, (g, gr, gh, W) => {
    g.fillStyle = '#1a0f08'; g.fillRect(0, 0, W, W); gr.fillStyle = '#707070'; gr.fillRect(0, 0, W, W); gh.fillStyle = '#000'; gh.fillRect(0, 0, W, W);
    const B = W / 24;
    for (let row = 0; row < 24; row++) {
      const y = row * B; let x = -rr() * 200;
      while (x < W) {
        const len = 90 + rr() * 140, v = 0.72 + rr() * 0.42, c = [128 * v, 78 * v, 42 * v];
        // Nahtlos: Dielen, die über den Rand laufen, werden auf der anderen Seite fortgesetzt
        for (const ox of [0, -W, W]) {
          const x0 = x + ox; if (x0 > W || x0 + len < 0) continue;
          const gg = g.createLinearGradient(0, y, 0, y + B); gg.addColorStop(0, `rgb(${c.map(q => Math.round(q * 1.08)).join(',')})`); gg.addColorStop(1, `rgb(${c.map(q => Math.round(q * 0.86)).join(',')})`);
          g.fillStyle = gg; g.fillRect(x0 + 0.7, y + 0.7, len - 1.4, B - 1.4);
          const r2 = mulberry32(Math.floor(x * 1000 + row));
          for (let k = 0; k < 7; k++) { g.strokeStyle = `rgba(${r2() < 0.5 ? '45,22,8' : '170,110,60'},${0.12 + r2() * 0.22})`; g.lineWidth = 0.4 + r2() * 0.8; const yy = y + 2 + r2() * (B - 4), a1 = (r2() - 0.5) * 3, a2 = (r2() - 0.5) * 3; g.beginPath(); g.moveTo(x0 + 1, yy); g.bezierCurveTo(x0 + len * 0.33, yy + a1, x0 + len * 0.66, yy + a2, x0 + len - 1, yy + (a1 + a2) * 0.3); g.stroke(); }
          if (r2() < 0.25) { const kx = x0 + 10 + r2() * (len - 20), ky = y + B * (0.3 + r2() * 0.4); g.fillStyle = 'rgba(40,18,6,0.65)'; g.beginPath(); g.ellipse(kx, ky, 2 + r2() * 2.5, 1.2 + r2(), 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = 'rgba(50,24,8,0.3)'; g.lineWidth = 0.6; g.beginPath(); g.ellipse(kx, ky, 6, 2.6, 0, 0, Math.PI * 2); g.stroke(); }
          const hv = Math.round(170 + r2() * 60); gh.fillStyle = `rgb(${hv},0,0)`; gh.fillRect(x0 + 0.7, y + 0.7, len - 1.4, B - 1.4);
          const rv = Math.round(60 + r2() * 60); gr.fillStyle = `rgb(${rv},${rv},${rv})`; gr.fillRect(x0 + 0.7, y + 0.7, len - 1.4, B - 1.4);
        }
        x += len;
      }
    }
    // Gebrauchsspuren: Kratzer und matte Laufwege
    for (let k = 0; k < 120; k++) { g.strokeStyle = `rgba(200,160,110,${rr() * 0.08})`; g.lineWidth = 0.4; const x = rr() * W, y = rr() * W; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rr() - 0.5) * 30, y + (rr() - 0.5) * 8); g.stroke(); }
  }, 1.4);
}
// Tapete mit Art-Déco-Fächermuster
export function wallpaperTex(base = '#3b2c22', ink = 'rgba(214,170,90,0.35)') {
  return canvasTex(256, 256, (g, W, H) => {
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    g.strokeStyle = ink; g.lineWidth = 2;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const cx = i * 64 + (j % 2) * 32, cy = j * 64 + 48;
      for (let r = 10; r <= 34; r += 8) { g.beginPath(); g.arc(cx, cy, r, Math.PI, 0); g.stroke(); }
      for (let k = 0; k <= 6; k++) { const a = Math.PI + k * Math.PI / 6; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34); g.stroke(); }
    }
    g.fillStyle = 'rgba(255,255,255,0.03)'; for (let x = 0; x < W; x += 8) g.fillRect(x, 0, 3, H);
  });
}
export function cobbleTextures() {
  // Kleinpflaster mit Fugen, nassen Glanzflecken und einem Relief (Normalenkarte) aus einer Höhenkarte
  return texSet(512, (g, gr, gh, W) => {
    g.fillStyle = '#10181b'; g.fillRect(0, 0, W, W);
    gr.fillStyle = '#5a5a5a'; gr.fillRect(0, 0, W, W);
    gh.fillStyle = '#000'; gh.fillRect(0, 0, W, W);
    const rr = mulberry32(777);
    const cw = 26, ch = 20;
    for (let y = -ch; y < W + ch; y += ch) for (let x = ((y / ch + 2) % 2) * cw / 2 - cw; x < W + cw; x += cw) {
      const v = 0.72 + rr() * 0.55, wet = rr(), tint = rr();
      const px = x + rr() * 2 - 1, py = y + rr() * 2 - 1, w0 = cw - 2.6 - rr() * 1.2, h0 = ch - 2.6 - rr() * 1.2;
      // V30: hellere Steine mit mehr Farbchargen (bläulicher und warmer Granit), damit das Pflaster im Nachtlicht lesbar bleibt
      const base = [74 + 22 * tint, 80 + 4 * tint, 88 - 14 * tint].map(q => Math.round(q * v));
      const gg = g.createLinearGradient(0, py, 0, py + h0);
      gg.addColorStop(0, `rgb(${base.map(q => Math.min(255, q + 14)).join(',')})`); gg.addColorStop(1, `rgb(${base.map(q => Math.round(q * 0.78)).join(',')})`);
      g.fillStyle = gg; g.beginPath(); g.roundRect(px + 1.3, py + 1.3, w0, h0, 5); g.fill();
      for (let k = 0; k < 6; k++) { g.fillStyle = `rgba(${rr() < 0.5 ? '0,0,0' : '255,255,255'},${0.04 + rr() * 0.05})`; g.fillRect(px + 2 + rr() * (w0 - 4), py + 2 + rr() * (h0 - 4), 1 + rr() * 2, 1 + rr() * 2); }
      g.fillStyle = 'rgba(120,200,210,' + (0.04 + 0.1 * wet) + ')';
      g.beginPath(); g.roundRect(px + 4, py + 3, w0 - 7, 4, 2); g.fill();
      const rough = Math.round(70 + 120 * (1 - wet) * (0.6 + 0.4 * rr()));
      gr.fillStyle = `rgb(${rough},${rough},${rough})`; gr.beginPath(); gr.roundRect(px + 1.3, py + 1.3, w0, h0, 5); gr.fill();
      const hg = gh.createRadialGradient(px + 1.3 + w0 / 2, py + 1.3 + h0 / 2, 1, px + 1.3 + w0 / 2, py + 1.3 + h0 / 2, w0 * 0.62);
      hg.addColorStop(0, `rgb(${200 + Math.round(rr() * 55)},0,0)`); hg.addColorStop(0.7, 'rgb(150,0,0)'); hg.addColorStop(1, 'rgb(40,0,0)');
      gh.fillStyle = hg; gh.beginPath(); gh.roundRect(px + 1.3, py + 1.3, w0, h0, 5); gh.fill();
    }
  }, MOBILE ? 4.4 : 2.2, 2);
}
// Straßendetails im Shader, damit keine Stelle der anderen gleicht: Farbchargen der Steine, ausgebesserte Flecken,
// Pfützen mit Spiegelglanz, Kanaldeckel und Gitterroste, Laub, Zeitungsfetzen, Ölflecken; auf dem Gehweg Kaugummi und Versorgungsdeckel
export const NASSGLANZ = an('nassglanz');
