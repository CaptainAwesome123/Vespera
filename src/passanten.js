/* Neuaufbau Schritt 8: aus serpentine.js ausgelagert. Sichtprüfung, Menge (Crowd), Detailstufen und die Passanten der Stadt
   mit Wegen, Begegnungen und Plaudereien. serpentine.js reicht alle Exporte weiter. */
import { T, U, camera, MOBILE, scene, FOGVIS, TREE, teilUpload, R, rand, mulberry32, pick } from './core.js';
import { personLook, MAT, BL_H } from './people-skeleton.js';
import { personGeo, COL } from './figuren-geo.js';
import { personShare, HQ } from './people-model.js';
import { an } from './einstellungen.js';
import { blocks, BRIDGE_LOOPS } from './island.js';
import { FACTORY_LOOPS, FACTORY_IDLERS } from './shops.js';
import { PORT_LOOPS, PORT_PEDS } from './harbour.js';
import { segs } from './facade-shader.js';
import { buildCitizens } from './ragdoll.js';
import { DOORS, TERRACE } from './entrances.js';
import { VENUE_PEDS } from './venues.js';
import { carScenePeds } from './eating.js';
import { newsCorner, lifePeds } from './life.js';
import { gegnerPeds } from './gegner.js';
import { TRUCK_N, deliveryMen, buildDrivers } from './traffic.js';
/* ---------- V77: nur ins Bild, was im Blickfeld steht ----------
   Figuren und fahrende Wagen sind Instanzen ohne eigene Sichtprüfung: bisher ging jede im Umkreis an die Grafikkarte, auch die
   hinter dem Rücken (rund die Hälfte). outOfView prüft gegen die vier Seitenflächen des Blickfelds, mit Rand (r), einmal je Bild
   vorbereitet. Im Umkreis von 40 m bleibt alles wie bisher (Schatten, Spiegelung, schnelle Kopfdrehung). */
const VIEW = { t: -1, pl: new Float64Array(16), fr: new T.Frustum(), m: new T.Matrix4() };
export function viewPlanes() {
  const t = U.uTime.value;
  if (VIEW.t !== t) {
    VIEW.t = t; camera.updateMatrixWorld();
    VIEW.fr.setFromProjectionMatrix(VIEW.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (let i = 0; i < 4; i++) { const p = VIEW.fr.planes[i]; VIEW.pl[i * 4] = p.normal.x; VIEW.pl[i * 4 + 1] = p.normal.y; VIEW.pl[i * 4 + 2] = p.normal.z; VIEW.pl[i * 4 + 3] = p.constant; }
  }
  return VIEW.pl;
}
export function outOfView(P, x, y, z, r) {
  return P[0] * x + P[1] * y + P[2] * z + P[3] < -r || P[4] * x + P[5] * y + P[6] * z + P[7] < -r || P[8] * x + P[9] * y + P[10] * z + P[11] < -r || P[12] * x + P[13] * y + P[14] * z + P[15] < -r;
}
// Ein Menschen-Satz: mehrere Kleidungsarten, jede eine InstancedMesh mit Farben pro Person
export class Crowd {
  constructor(kinds, max) { this.nr = {}; this.hi = {}; this.lo = {}; this.fa = {}; this.list = []; this.max = max; this.kinds = kinds; this.vis = true; this.far = 320; }
  // Statur: jede Figur etwas schmaler oder kräftiger
  add(kind, color, face) { const fem = kind === 'lady' || kind === 'gown' || kind === 'dress' || kind === 'furcoat' || kind === 'flapper'; this.list.push({ kind, color, m: new T.Matrix4(), on: false, bw: fem ? 0.86 + Math.random() * 0.22 : 0.86 + Math.random() * 0.32, gait: [Math.random() * 6.28, 0, 0, face ?? personLook(kind)], live: [0, -9, 0, 1] }); return this.list[this.list.length - 1]; }
  finish() {
    for (const k of this.kinds) {
      const n = this.list.filter(a => a.kind === k).length;
      if (!n) continue;
      const lo = personGeo(k);
      for (const [store, geo] of [[this.nr, personShare(k, MOBILE ? 1 : 2)], [this.hi, personShare(k, 1)], [this.lo, lo], [this.fa, personGeo(k, true, lo.userData.picks)]]) {
        geo.setAttribute('aGait', new T.InstancedBufferAttribute(new Float32Array(n * 4), 4));
        if (store !== this.lo && store !== this.fa) geo.setAttribute('aLive', new T.InstancedBufferAttribute(new Float32Array(n * 4).fill(1), 4));
        const im = new T.InstancedMesh(geo, MAT.cloth, n); im.count = 0; for (let j = 0; j < n; j++) im.setColorAt(j, new T.Color(1, 1, 1));
        im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.frustumCulled = false; scene.add(im);
        store[k] = compactor(im); store[k].im = im;
      }
    }
  }
  // V29: Matrix direkt aus Gierwinkel und Neigung (statt Euler -> Quaternion -> Matrix); wer still steht oder sitzt,
  // bekommt dieselben Werte wie im letzten Bild, dann bleibt die Matrix einfach stehen
  set(a, x, y, z, yaw, sc = 1, tilt = 0) {
    a.on = true;
    const k = a.k6 || (a.k6 = [NaN, 0, 0, 0, 0, 0]);
    if (k[0] === x && k[1] === y && k[2] === z && k[3] === yaw && k[4] === sc && k[5] === tilt) return;
    k[0] = x; k[1] = y; k[2] = z; k[3] = yaw; k[4] = sc; k[5] = tilt;
    const c = Math.cos(yaw), s = Math.sin(yaw), sx = sc * a.bw, sy = sc, sz = sc * (0.55 + 0.45 * a.bw), te = a.m.elements;
    if (tilt) {
      const ct = Math.cos(tilt), st = Math.sin(tilt);
      te[0] = c * sx; te[1] = 0; te[2] = -s * sx;
      te[4] = s * st * sy; te[5] = ct * sy; te[6] = c * st * sy;
      te[8] = s * ct * sz; te[9] = -st * sz; te[10] = c * ct * sz;
    } else {
      te[0] = c * sx; te[1] = 0; te[2] = -s * sx;
      te[4] = 0; te[5] = sy; te[6] = 0;
      te[8] = s * sz; te[9] = 0; te[10] = c * sz;
    }
    te[3] = 0; te[7] = 0; te[11] = 0; te[12] = x; te[13] = y; te[14] = z; te[15] = 1;
  }
  // Nahe Figuren als feines Modell, entfernte als einfaches, ganz ferne gar nicht
  flag() {
    if (!this.vis) return;
    // V34: in der Höhe wächst der Radius nur noch mit dem halben Höhenabstand (aus 250 m waren tausende Figuren von 2 bis 3 Pixeln im Bild)
    const cp = camera.position, far2 = Math.min(this.far + Math.max(0, cp.y) * 0.5, FOGVIS.ped, FOGVIS.cap) ** 2;
    for (const k in this.hi) { this.nr[k].begin(); this.hi[k].begin(); this.lo[k].begin(); this.fa[k].begin(); }
    glances(this);
    const VP = TREE.ok ? viewPlanes() : null;
    for (const a of this.list) {
      if (!a.on || a.far8 === true) continue;   // V77: far8 = weit außerhalb der Sichtweite (setzt updatePedestrians)
      const e = a.m.elements, d2 = (e[12] - cp.x) ** 2 + (e[13] - cp.y) ** 2 + (e[14] - cp.z) ** 2;
      if (d2 < 900 && NEAR.length < 64) NEAR.push(a);
      if (d2 > 1600 && VP !== null && outOfView(VP, e[12], e[13] + 1, e[14], 4 + d2 * 0.0002)) continue;   // V77: steht nicht im Blickfeld
      if (d2 < HQ.near2) this.nr[a.kind].put(a.m, a, a.color, a.gait);
      else if (d2 < (HQ.hi2 || LOD_PERSON2)) this.hi[a.kind].put(a.m, a, a.color, a.gait);
      else if (d2 < far2) (d2 < LOD_PERSON_FAR2 ? this.lo : this.fa)[a.kind].put(a.m, a, a.color, a.gait);
    }
    for (const k in this.hi) { this.nr[k].end(); this.hi[k].end(); this.lo[k].end(); this.fa[k].end(); for (const st of [this.nr, this.hi, this.lo, this.fa]) st[k].im.visible = st[k].n > 0; }
  }
  show(v) { this.vis = v; for (const k in this.hi) { this.nr[k].im.visible = v; this.hi[k].im.visible = v; this.lo[k].im.visible = v; this.fa[k].im.visible = v; } }
}
// V24: Köpfe drehen sich zu Vorübergehenden (aus der Liste naher Figuren des letzten Bildes)
const NEAR = [];
function glances(C) {
  const now = U.uTime.value;
  if (NEAR.length > 1 && now - (C.gt || 0) > 0.2) {
    C.gt = now;
    for (let k = 0; k < 3; k++) {
      const a = NEAR[Math.floor(Math.random() * NEAR.length)];
      if (now - a.live[1] < 5 || Math.random() < 0.5) continue;
      const e = a.m.elements, anyone = Math.random() < 0.3; let best = null, bd = 25;
      for (const b of NEAR) {
        if (b === a || (!anyone && b.gait[2] < 0.05)) continue;   // meist fällt auf, wer vorbeigeht, manchmal ein Nachbar
        const f = b.m.elements, d = (f[12] - e[12]) ** 2 + (f[14] - e[14]) ** 2;
        if (d > 0.5 && d < bd) { bd = d; best = b; }
      }
      if (best) turnHead(a, best.m.elements[12], best.m.elements[14]);
    }
  }
  NEAR.length = 0;
}
// Kopf (und Blick) einer Figur für ein paar Sekunden zu einem Punkt drehen
export function turnHead(a, x, z) {
  if (!a.live) return;
  const e = a.m.elements, yaw = Math.atan2(e[8], e[10]);
  let d = Math.atan2(x - e[12], z - e[14]) - yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
  if (Math.abs(d) > 1.9) return;   // hinter sich schaut niemand
  a.live[0] = Math.max(-1.05, Math.min(1.05, d)); a.live[1] = U.uTime.value; a.gv = (a.gv | 0) + 1;
}
// V71: am Handy das feine Modell (12 000 bis 19 000 Dreiecke) nur bis 25 m: im Ballsaal standen sonst fast alle Gäste in der feinen
// Stufe (3,4 Mio. Dreiecke allein für die Menge); auf dem kleinen Bildschirm ist eine Figur in 25 m keine 50 Bildpunkte hoch
export const LOD_PERSON2 = (MOBILE ? 25 : 45) ** 2, LOD_CAR2 = (MOBILE ? 50 : 90) ** 2,   // V75: Autos am Handy/iPad ab 50 m in der einfachen Form
  LOD_PERSON_FAR2 = 140 * 140;   // V64: Fernstufe der Menschen
// Zwei Detailstufen hinter einer Schnittstelle: put() entscheidet nach Abstand
// V57: optional eine dritte Stufe 'far': gleiches Netz wie lo, wirft aber keinen Schatten (die Mondschatten-Karte reicht nur
// rund 150 m um den Blickpunkt; weiter weg kostete jeder Wagen in der Schattenkarte nur Rechenzeit)
export function lodCompactor(hi, lo, near2, far = null, far2 = Infinity) {
  const H = compactor(hi), L = compactor(lo), F = far ? compactor(far) : L;
  return { begin() { H.begin(); L.begin(); if (far) F.begin(); }, put(m, k, c, d2) { (d2 < near2 ? H : d2 < far2 ? L : F).put(m, k, c); }, end() { H.end(); L.end(); if (far) F.end(); } };
}
export const _cc = new T.Color();
// V87: fließende Wechsel zwischen Handlungen. Die Figur behält ihre gewünschte Gangart in a.gait (alle Spiellogik liest sie dort);
// hochgeladen wird die gezeigte (a.bl): wechselt die gewünschte, läuft die alte BL_H Sekunden aus (der Shader blendet sie in eine
// Mittelhaltung), dann kommt die neue. Ausgenommen: Gehen zu Gehen (nur anderes Tempo), Ragdoll (99), Arbeit am Sitz, Steuer, Halten, Fliegen
const actOf = (y, z) => z > 0.01 ? -1 : Math.floor(y + 0.001);
const noBlend = a => a > 98.5 || (a > 31.5 && a < 43.9);
export function sitAct(y, z) {
  const a = actOf(y, z), i = y - a;
  return a === 7 || a === 10 || a === 11 || a === 14 || a === 19 || a === 46 || (a === 9 && i >= 0.75) || ((a === 44 || a === 45) && i >= 0.5);
}
export function blendable(y0, z0, y1, z1) {
  if (z0 > 0.01 && z1 > 0.01) return false;
  return !noBlend(actOf(y0, z0)) && !noBlend(actOf(y1, z1));
}
const BL_OFF = !an('wechsel');   // ?wechsel=hart: Handlungen springen wie vor V87
export function shownGait(k, gait, now) {
  let b = k.bl;
  if (!b) b = k.bl = { y: gait[1], z: gait[2], t: -1, sit: false, seen: now };
  if (BL_OFF) { b.y = gait[1]; b.z = gait[2]; b.t = -1; return b; }
  if (now - b.seen > 0.5 || now < b.seen) { b.y = gait[1]; b.z = gait[2]; b.t = -1; }   // länger nicht gezeigt: gleich die neue
  b.seen = now;
  if (b.t >= 0 && now - b.t > 2 * BL_H) b.t = -1;
  if (gait[1] !== b.y || gait[2] !== b.z) {
    const s = b.t >= 0 ? now - b.t : -1;
    if (s > BL_H + 0.04) b.t = now - (2 * BL_H - s);   // mitten im Einblenden schon wieder ein Wechsel: von hier aus wieder ausblenden
    if (b.t < 0) {
      if (blendable(b.y, b.z, gait[1], gait[2])) { b.t = now; b.sit = sitAct(b.y, b.z) && sitAct(gait[1], gait[2]); }
      else { b.y = gait[1]; b.z = gait[2]; }
    }
    if (b.t >= 0 && now - b.t >= BL_H) { b.y = gait[1]; b.z = gait[2]; }
  }
  return b;
}
export function compactor(im) {
  const key = new Array(im.count).fill(null), gv = new Int32Array(im.count), sy = new Array(im.count).fill(0), sz = new Array(im.count).fill(0), st = new Array(im.count).fill(0); let DA = null;
  return {
    n: 0, dirty: false,
    begin() { this.n = 0; DA = im.geometry.attributes.aDmg || null; },
    put(m, k, c, gait) {
      const n = this.n++; im.setMatrixAt(n, m);
      if (DA) { const d = k.dmg; if (d || DA.getX(n) + DA.getY(n) + DA.getZ(n) > 0 || DA.getW(n) < 1) { DA.setXYZW(n, d ? d[0] : 0, d ? d[1] : 0, d ? d[2] : 0, d ? 1 - d[3] : 1); this.dDirty = true; } }
      const la = im.geometry.attributes.aLive, l = k.live;
      let gy = gait ? gait[1] : 0, gz = gait ? gait[2] : 0, bt = 0, bs = false;
      if (la && gait && l && l[2] < 0.5) { const b = shownGait(k, gait, U.uTime.value); gy = b.y; gz = b.z; if (b.t >= 0) { bt = Math.max(0.02, b.t); bs = b.sit; } }
      if (key[n] !== k || gv[n] !== (k.gv | 0) || sy[n] !== gy || sz[n] !== gz || st[n] !== bt) {
        key[n] = k; gv[n] = k.gv | 0; sy[n] = gy; sz[n] = gz; st[n] = bt; im.setColorAt(n, _cc.setRGB(c[0], c[1], c[2])); const ga = im.geometry.attributes.aGait; if (ga && gait) ga.setXYZW(n, gait[0], gy, gz, gait[3] || 0);
        if (la) { if (l) la.setXYZW(n, l[0], l[1], bt > 0 ? -bt : l[2], bs && bt > 0 ? -l[3] : l[3]); else la.setXYZW(n, 0, -9, 0, 1); } this.dirty = true; }
    },
    end() {
      // V77: nur den belegten Teil der Lagen hochladen (vorher jedes Bild der ganze Puffer, auch für Figuren, die es gerade nicht gibt);
      // ist die Stufe leer und war es schon, gar nichts
      if (this.n === 0 && im.count === 0) { if (!this.dirty && !this.dDirty) return; }
      im.count = this.n; teilUpload(im.instanceMatrix, 0, this.n > 0 ? this.n * 16 : -1);
      if (this.n > 0) im.instanceMatrix.needsUpdate = true; if (this.dDirty && DA) { DA.needsUpdate = true; this.dDirty = false; } if (this.dirty && im.instanceColor) { im.instanceColor.needsUpdate = true; if (im.geometry.attributes.aGait) im.geometry.attributes.aGait.needsUpdate = true; if (im.geometry.attributes.aLive) im.geometry.attributes.aLive.needsUpdate = true; this.dirty = false; } },
  };
}
export const _e = new T.Euler();
export const WORKWEAR = [[0.1, 0.14, 0.24], [0.14, 0.18, 0.28], [0.2, 0.15, 0.1], [0.12, 0.12, 0.13]];
export const SHIRTS = [[0.82, 0.8, 0.74], [0.55, 0.62, 0.72], [0.7, 0.66, 0.56], [0.42, 0.48, 0.58], [0.78, 0.74, 0.66]];
export const DRESSES = [[0.62, 0.12, 0.16], [0.08, 0.32, 0.34], [0.78, 0.66, 0.42], [0.5, 0.48, 0.6], [0.12, 0.12, 0.14], [0.72, 0.5, 0.45], [0.3, 0.42, 0.28], [0.85, 0.8, 0.7]];
export const COATS = [[0.06, 0.05, 0.05], [0.1, 0.08, 0.07], [0.16, 0.12, 0.09], [0.08, 0.08, 0.12], [0.3, 0.26, 0.2], [0.22, 0.07, 0.08], [0.05, 0.14, 0.15], [0.35, 0.3, 0.24]];
// V39: Pelzmäntel der Damen (Stoff; Pelzbesatz bleibt cremefarben): Bordeaux, Petrol, Nachtschwarz, Pflaume, Kamel, Elfenbein, Smaragd, Marine
// V56: Flapperkleider: Schwarz, Champagner, Smaragd, Bordeaux, Silbergrau, Mitternachtsblau, Elfenbein, Pflaume
export const TWEEDS = [[0.24, 0.18, 0.12], [0.3, 0.24, 0.16], [0.16, 0.14, 0.12], [0.2, 0.2, 0.18], [0.28, 0.2, 0.1], [0.14, 0.16, 0.14]];   // V56: Tweedjacken
export const TROUSERS = [[0.16, 0.14, 0.12], [0.2, 0.19, 0.17], [0.12, 0.12, 0.13], [0.22, 0.17, 0.12], [0.18, 0.18, 0.2]];   // V56: Wollhosen zu Hemdsärmeln
export const FLAPPERS = [[0.05, 0.05, 0.06], [0.78, 0.66, 0.42], [0.04, 0.3, 0.22], [0.4, 0.06, 0.1], [0.55, 0.56, 0.6], [0.06, 0.08, 0.26], [0.86, 0.82, 0.72], [0.3, 0.1, 0.3]];
export const FURCOATS = [[0.36, 0.07, 0.1], [0.05, 0.2, 0.21], [0.07, 0.07, 0.09], [0.22, 0.12, 0.28], [0.6, 0.48, 0.32], [0.88, 0.85, 0.8], [0.06, 0.26, 0.16], [0.08, 0.1, 0.22]];
// V70: mehr Farben in der Menge (Smaragd, Saphir, Pflaume, Altrosa, Silbergrau, Bernstein) neben Champagner, Schwarz und Rot
export const GOWNS = [[0.75, 0.6, 0.35], [0.85, 0.78, 0.62], [0.6, 0.62, 0.66], [0.45, 0.05, 0.08], [0.04, 0.22, 0.24], [0.06, 0.06, 0.07], [0.7, 0.45, 0.4], [0.9, 0.86, 0.8],
  [0.05, 0.3, 0.17], [0.08, 0.12, 0.4], [0.3, 0.08, 0.26], [0.78, 0.52, 0.55], [0.48, 0.5, 0.54], [0.7, 0.42, 0.12]];
/* ---------- Passanten auf den Gehsteigen ---------- */
export const peds = [];
export let pedCrowd;
export function buildPedestrians() {
  const loops = [];
  for (const b of blocks) {
    if (b.d > 640) continue;
    const i = 2.2;
    loops.push({ pts: [[b.x0 + i, b.z0 + i], [b.x1 - i, b.z0 + i], [b.x1 - i, b.z1 - i], [b.x0 + i, b.z1 - i]], y: 0.22, per: MOBILE ? 22 : 16, block: b });
  }
  loops.push(...BRIDGE_LOOPS, ...FACTORY_LOOPS, ...PORT_LOOPS);
  loops.push({ pts: [[-84, -118], [84, -118], [84, 118], [-84, 118]], y: 0.26, per: 9 });
  loops.push({ pts: [[-30, 60], [30, 60], [30, 125], [-30, 125]], y: 0.26, per: 8 });
  loops.push({ pts: [[-6.5, 140], [6.5, 140], [6.5, 468], [-6.5, 468]], y: 0.32, per: 12 });
  loops.push({ pts: [[-26, 140], [-19, 140], [-19, 468], [-26, 468]], y: 0.22, per: 16 });
  loops.push({ pts: [[19, 140], [26, 140], [26, 468], [19, 468]], y: 0.22, per: 16 });
  for (const lp of loops) {
    const segsL = []; let total = 0;
    for (let k = 0; k < 4; k++) { const a = lp.pts[k], b = lp.pts[(k + 1) % 4]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); segsL.push({ a, b, L }); total += L; }
    lp.segs = segsL; lp.total = total;
    if (lp.block) lp.doors = loopDoors(lp);
    const n = Math.max(1, Math.round(total / lp.per * (MOBILE ? 0.5 : 1))) + (lp.doors ? lp.doors.length : 0);
    for (let k = 0; k < n; k++) {
      const pd = { lp, t: R() * total, v: rand(0.9, 1.6) * (R() < 0.5 ? 1 : -1), ph: R() * 6.28, sc: rand(0.88, 1.1), st: 0, cool: R() * 20, mcool: R() * 25 };
      // ein Teil sitzt gerade schon im Lokal
      if (lp.doors && lp.doors.length && k < lp.doors.length) { pd.go = lp.doors[k]; pd.t = pd.go.t; pd.st = 2; pd.wait = R() * 40; }
      // Paare gehen Seite an Seite, im gleichen Tempo
      // V39: dazu Dreiergruppen (zwei Herren, eine Dame oder umgekehrt); Begleiter kennen einander und schauen sich beim Gehen an (pedSocial)
      else if (!lp.worker && R() < 0.15) {
        const trio = R() < 0.3, lady = () => R() < 0.35 ? 'lady' : R() < 0.55 ? 'dress' : R() < 0.75 ? 'flapper' : 'furcoat';   // V56: dazu Flapperkleider
        pd.v = Math.sign(pd.v) * rand(0.9, 1.15); pd.lat = trio ? 0.62 : 0.33; pd.cool = 1e9; pd.kind = R() < 0.4 ? 'suit' : R() < 0.6 ? 'dbl' : 'coat';
        const grp = [pd, { lp, t: pd.t, v: pd.v, ph: pd.ph, sc: rand(0.9, 1.0), st: 0, cool: 1e9, lat: trio ? -0.62 : -0.33, kind: lady() }];
        if (trio) grp.push({ lp, t: pd.t, v: pd.v, ph: pd.ph + 2, sc: rand(0.9, 1.06), st: 0, cool: 1e9, lat: 0.001, kind: R() < 0.5 ? 'coat' : lady() });
        for (const g of grp) g.pair = grp.filter(o => o !== g);
        peds.push(...grp.slice(1));
      }
      peds.push(pd);
    }
  }
  peds.push(...buildCitizens(loops));
  // Grüppchen, die vor Bars, Pubs, Cafés und Hotels stehen und plaudern
  const rd = mulberry32(4711);
  for (const d of DOORS) {
    if (d.kind === 'shop' || d.kind === 'workshop' || d.kind === 'house' || rd() < 0.32) continue;
    const n = 2 + Math.floor(rd() * 2), cx = d.x + d.nx * 2.6, cz = d.z + d.nz * 2.6, off = (rd() - 0.5) * 4, m = [];
    for (let k = 0; k < n; k++) {
      const an = k / n * 6.28 + rd(), x = cx + Math.cos(an) * 0.65 + d.nz * off, z = cz + Math.sin(an) * 0.65 + d.nx * off;
      m.push({ st: 4, x, y: 0.22, z, yaw: Math.atan2(cx + d.nz * off - x, cz + d.nx * off - z), sc: 0.9 + rd() * 0.18, v: 0, act: 0.7, eat: rd() < 0.2 });
    }
    if (n === 2 && rd() < 0.5) {
      // zwei teilen sich ein belegtes Brot: einander gegenüber, Hände treffen sich in der Mitte
      const mx = cx + d.nz * off, mz = cz + d.nx * off, an = rd() * 6.28, ux = Math.cos(an), uz = Math.sin(an);
      m.forEach((pd, i) => { const s = i ? 1 : -1; pd.x = mx + ux * 0.56 * s; pd.z = mz + uz * 0.56 * s; pd.yaw = Math.atan2(-ux * s, -uz * s); pd.act = i ? 18.75 : 18.25; pd.eat = false; pd.sc = 0.98 + rd() * 0.06; });
      peds.push(...m); CHATS.push({ m, t: 1e9, x: cx, z: cz, share: true });
    } else { peds.push(...m); CHATS.push({ m, t: rd() * 3, x: cx, z: cz }); }
  }
  // V39: Grüppchen an Straßenecken, die beisammenstehen und reden (Arbeiter bei den Fabriken, sonst Bürger)
  for (const lp of loops) {
    if (!lp.pts || lp.pts.length !== 4 || (lp.block && lp.block.d > 460) || rd() < 0.78) continue;
    const k = Math.floor(rd() * 4), p0 = lp.pts[k], pm = lp.pts[(k + 2) % 4], cx = p0[0] + Math.sign(pm[0] - p0[0]) * 1.1, cz = p0[1] + Math.sign(pm[1] - p0[1]) * 1.1;
    const n = 2 + Math.floor(rd() * 2), m = [];
    for (let i = 0; i < n; i++) { const an = i / n * 6.28 + rd() * 0.6, x = cx + Math.cos(an) * 0.62, z = cz + Math.sin(an) * 0.62;
      m.push({ st: 4, x, y: lp.y ?? 0.22, z, yaw: Math.atan2(cx - x, cz - z), sc: 0.9 + rd() * 0.18, v: 0, act: 0.7, ...(lp.worker ? { kind: 'worker', col: pick(SHIRTS) } : {}) }); }
    peds.push(...m); CHATS.push({ m, t: rd() * 3, x: cx, z: cz });
  }
  peds.push(...PORT_PEDS, ...VENUE_PEDS, ...carScenePeds());
  // Gäste auf den Café-Terrassen: sitzen sich gegenüber, reden, trinken
  for (const tr of TERRACE) {
    if (R() > (MOBILE ? 0.3 : 0.6)) continue;
    const both = R() < 0.65, m = [];
    for (const sg of both ? [-1, 1] : [R() < 0.5 ? -1 : 1]) {
      const lx = sg * 0.66, x = tr.x + lx * Math.cos(tr.a), z = tr.z - lx * Math.sin(tr.a);
      m.push({ st: 4, x, y: 0.22 + 0.5, z, yaw: tr.a - sg * Math.PI / 2, sc: 0.92 + R() * 0.14, v: 0, sit: true, act: 7.8, eat: R() < 0.3 });
    }
    peds.push(...m); if (m.length > 1) CHATS.push({ m, t: R() * 3, sit: true, x: tr.x, z: tr.z });
  }
  // Zeitungsjungen an Straßenecken halten die Abendausgabe hoch
  for (const b of blocks) { if (b.d > 520 || R() > 0.08) continue; const nb = { st: 4, x: b.x0 + 1.2, y: 0.22, z: b.z0 + 1.2, yaw: -Math.PI * 0.75, sc: 0.64, v: 0, kind: 'kid', act: 6.5 }; newsCorner(nb); peds.push(nb); }
  // V55: Kellner auf den Terrassen, Polizeistreifen, laufende Zeitungsjungen, Straßenmusiker mit Publikum (src/life.js)
  peds.push(...lifePeds(loops));
  peds.push(...gegnerPeds());   // V60: Gegner (unsichtbar, bis etwas passiert; src/gegner.js)
  {
    const rw = mulberry32(1918), F = MOBILE ? 0.5 : 1;
    const at = (d, o, side, yaw, extra) => { const tx = d.nz * side, tz = -d.nx * side; return { st: 4, x: d.x + d.nx * o.n + tx * o.t, y: 0.22, z: d.z + d.nz * o.n + tz * o.t, yaw, sc: 0.93 + rw() * 0.12, v: 0, ...extra }; };
    for (const d of DOORS) {
      const r = rw(), side = rw() < 0.5 ? -1 : 1, out = Math.atan2(d.nx, d.nz), inn = Math.atan2(-d.nx, -d.nz), along = Math.atan2(d.nz * side, -d.nx * side);
      if (d.kind === 'hotel' && r < 0.85 * F) {
        // Portiers in Livree zu beiden Seiten der Tür
        peds.push(at(d, { n: 0.9, t: 1.35 }, 1, out, { kind: 'livery', act: 36 + rw() * 0.9 }));
        if (rw() < 0.6) peds.push(at(d, { n: 0.9, t: 1.35 }, -1, out, { kind: 'livery', act: 36 + rw() * 0.9 }));
      } else if ((d.kind === 'shop' || d.kind === 'cafe') && r < 0.14 * F) peds.push(at(d, { n: 0.55, t: 1.9 }, side, inn, { kind: 'worker', col: pick(SHIRTS), act: 29 + rw() * 0.9 }));
      else if (d.kind === 'shop' && r < 0.19 * F) peds.push(at(d, { n: 0.6, t: 2.4 }, side, inn, { kind: 'worker', col: pick(WORKWEAR), act: 30 + rw() * 0.9 }));
      else if ((d.kind === 'cafe' || d.kind === 'restaurant') && r < 0.3 * F) peds.push(at(d, { n: 2.4, t: 3.2 }, side, out + (rw() - 0.5) * 0.8, { kind: rw() < 0.6 ? 'dress' : 'lady', act: 37 + rw() * 0.9 }));
      else if (d.kind === 'workshop' && r < 0.4 * F) peds.push(at(d, { n: 0.45, t: 1.3 }, side, out + side * 0.3, { kind: 'worker', col: pick(SHIRTS), act: 38 + rw() * 0.9 }));
      else if ((d.kind === 'bar' || d.kind === 'pub') && r < 0.2 * F) peds.push(at(d, { n: 0.45, t: 1.5 }, side, out - side * 0.25, { kind: rw() < 0.5 ? 'coat' : 'suit', act: 38 + rw() * 0.9 }));
      else if (d.kind === 'shop' && r < 0.25 * F) peds.push(at(d, { n: 1.3, t: 1.6 }, side, inn + 0.4, { kind: 'suit', act: 28 + rw() * 0.9 }));
      else if (r > 1 - 0.07 * F) peds.push(at(d, { n: 1.2, t: 2.6 }, side, along, { kind: 'worker', col: pick(WORKWEAR), act: 24 + rw() * 0.9 }));
      else if (r > 1 - 0.1 * F) peds.push(at(d, { n: 1.5, t: 3.0 }, side, out, { kind: rw() < 0.5 ? 'suit' : 'coat', act: 31 + rw() * 0.4 }));
    }
    // Verkehrspolizisten an den Ecken großer Kreuzungen, Blick auf die Kreuzung
    for (const b of blocks) {
      if (b.d > 420 || rw() > 0.06 * F) continue;
      const cx = rw() < 0.5 ? b.x0 : b.x1, cz = rw() < 0.5 ? b.z0 : b.z1, sx = cx === b.x0 ? 1 : -1, sz = cz === b.z0 ? 1 : -1;
      peds.push({ st: 4, x: cx + sx * 0.9, y: 0.22, z: cz + sz * 0.9, yaw: Math.atan2(-sx, -sz), sc: 1, v: 0, kind: 'police', act: 35 + rw() * 0.9 });
    }
  }
  for (let k = 0; k < TRUCK_N; k++) { const m = { st: 5, sc: 1, v: 1.3, col: WORKWEAR[2], kind: 'worker' }; deliveryMen.push(m); peds.push(m); }
  for (const w of FACTORY_IDLERS) { const r = R(); peds.push({ st: 4, x: w.x, y: 0.22, z: w.z, yaw: w.yaw, sc: 1, v: 0, col: pick(SHIRTS), kind: 'worker', act: r < 0.2 ? 15.4 : r < 0.4 ? 25.3 : r < 0.6 ? 26.3 : r < 0.85 ? 27.3 : 38.3 }); }
  for (const pd of peds) if (pd.lp && pd.lp.worker) { pd.col = pick(SHIRTS); pd.kind = 'worker'; pd.cool = 1e9; }
  pedCrowd = new Crowd(['coat', 'suit', 'worker', 'lady', 'dress', 'furcoat', 'police', 'kid', 'tux', 'gown', 'livery', 'waiter', 'sailor', 'chauffeur', 'dbl', 'braces', 'jacket', 'flapper'], peds.length);   // V56: Zweireiher, Hemdsärmel, Arbeitsjacke, Flapper
  pedCrowd.far = 420;
  peds.forEach(pd => { const r0 = R(), r1 = Math.random(), kd = r1 < 0.03 ? 'police' : r1 < 0.06 ? 'kid' : r0 < 0.24 ? 'coat' : r0 < 0.4 ? 'suit' : r0 < 0.5 ? 'dbl' : r0 < 0.64 ? 'lady' : r0 < 0.76 ? 'dress' : r0 < 0.88 ? 'flapper' : 'furcoat', k = pd.kind === 'worker' && Math.random() < 0.5 ? (Math.random() < 0.5 ? 'braces' : 'jacket') : pd.kind || kd, cl = k === 'dress' ? pick(DRESSES) : k === 'flapper' ? pick(FLAPPERS) : k === 'furcoat' ? pick(FURCOATS) : k === 'braces' || k === 'jacket' ? pick(WORKWEAR) : k === 'police' ? [0.06, 0.07, 0.16] : k === 'kid' ? pick(SHIRTS) : k === 'gown' ? pick(GOWNS) : k === 'tux' ? COL.tux : pick(COATS); if (k === 'kid') pd.sc = 0.6 + Math.random() * 0.08; pd.a = pedCrowd.add(k, k === 'jacket' ? pick(TWEEDS) : k === 'braces' ? pick(TROUSERS) : pd.col || cl); const fem = k === 'lady' || k === 'dress' || k === 'gown' || k === 'furcoat' || k === 'flapper'; pd.fem = fem; pd.a.gait[1] = Math.abs(pd.v) * (fem ? 5.4 : 4.6) / pd.sc; pd.a.gait[2] = pd.st === 4 || pd.st === 8 ? 0 : (fem ? 0.34 : 0.38) + Math.random() * 0.1; if (pd.st === 4 || pd.st === 8) pd.a.gait[1] = pd.act != null ? pd.act : Math.random() < 0.6 ? 0.6 + Math.random() * 0.35 : 0; if (pd.sit) pd.yo = (fem ? 0.8 : 0.87) * pd.sc; });
  for (const c of CHATS) if (c.share && c.m[0].a && c.m[1].a) c.m[1].a.gait[0] = c.m[0].a.gait[0];
  for (const c of CHATS) for (const m of c.m) m.chat = c;   // V55: wer zu welcher Runde gehört (Tuscheln, wenn Alexander vorbeigeht)
  pedCrowd.finish();
  buildDrivers();
}
// Eingänge, die an einem Gehweg-Rundweg liegen: Position auf dem Weg (t) und Tür
export function loopDoors(lp) {
  const out = [];
  for (const d of DOORS) {
    let acc = 0, best = null;
    for (const sg of lp.segs) {
      const ex = (sg.b[0] - sg.a[0]) / sg.L, ez = (sg.b[1] - sg.a[1]) / sg.L;
      const k = Math.max(0, Math.min(sg.L, (d.x - sg.a[0]) * ex + (d.z - sg.a[1]) * ez));
      const px = sg.a[0] + ex * k, pz = sg.a[1] + ez * k, dd = Math.hypot(px - d.x, pz - d.z);
      if (dd < 14 && (!best || dd < best.dd) && (px - d.x) * d.nx + (pz - d.z) * d.nz > 0.5) best = { t: acc + k, x: px, z: pz, dd, d };
      acc += sg.L;
    }
    if (best) out.push(best);
  }
  return out;
}
// Wie lange Leute drinnen bleiben, je nach Lokal (Sekunden)
export const STAY = { hotel: [20, 60], shop: [8, 25], restaurant: [30, 80], cafe: [15, 45], bar: [25, 70], pub: [25, 70], workshop: [20, 50] };
// Handlung einer Figur ändern (der Shader liest sie aus der Gangart)
// Position auf der Runde mit gerundeten Ecken (Bogen von 1,2 m): Ort und Blickrichtung
export function loopRound(lp, t, sgn) {
  const S = lp.segs; let u = t, i = 0;
  for (; i < S.length - 1; i++) { if (u <= S[i].L) break; u -= S[i].L; }
  const sg = S[i], R = Math.min(1.2, sg.L * 0.45), dx = (sg.b[0] - sg.a[0]) / sg.L, dz = (sg.b[1] - sg.a[1]) / sg.L;
  let C = null, d0, d1, s;
  if (sg.L - u < R) { const n = S[(i + 1) % S.length]; C = sg.b; d0 = [dx, dz]; d1 = [(n.b[0] - n.a[0]) / n.L, (n.b[1] - n.a[1]) / n.L]; s = (R - (sg.L - u)) / (2 * R); }
  else if (u < R) { const p = S[(i + S.length - 1) % S.length]; C = sg.a; d0 = [(p.b[0] - p.a[0]) / p.L, (p.b[1] - p.a[1]) / p.L]; d1 = [dx, dz]; s = 0.5 + u / (2 * R); }
  if (!C || Math.abs(d0[0] * d1[1] - d0[1] * d1[0]) < 0.05) return [sg.a[0] + dx * u, sg.a[1] + dz * u, dx * sgn, dz * sgn];
  const P0 = [C[0] - d0[0] * R, C[1] - d0[1] * R], P2 = [C[0] + d1[0] * R, C[1] + d1[1] * R], m = 1 - s;
  const x = m * m * P0[0] + 2 * m * s * C[0] + s * s * P2[0], z = m * m * P0[1] + 2 * m * s * C[1] + s * s * P2[1];
  let tx = m * (C[0] - P0[0]) + s * (P2[0] - C[0]), tz = m * (C[1] - P0[1]) + s * (P2[1] - C[1]); const L = Math.hypot(tx, tz) || 1;
  return [x, z, tx / L * sgn, tz / L * sgn];
}
export function setAct(pd, v) { const g = pd.a.gait; if (g[1] !== v || g[2] !== 0) { g[1] = v; g[2] = 0; pd.a.gv = (pd.a.gv | 0) + 1; } }
export function loopPos(lp, t) {
  let u = t, sg = lp.segs[0];
  for (const sgm of lp.segs) { if (u <= sgm.L) { sg = sgm; break; } u -= sgm.L; }
  const k = u / sg.L; return [sg.a[0] + (sg.b[0] - sg.a[0]) * k, sg.a[1] + (sg.b[1] - sg.a[1]) * k];
}
export function startMeet(A, B, d) {
  const lp = A.lp, sgn = Math.sign(A.v), mid = A.t + d / 2, wrap = t => ((t % lp.total) + lp.total) % lp.total;
  A.t = wrap(mid - 0.46 * sgn); B.t = wrap(mid + 0.46 * sgn);
  const [ax, az] = loopPos(lp, A.t), [bx, bz] = loopPos(lp, B.t);
  for (const [P, Q, x, z, ox, oz] of [[A, B, ax, az, bx, bz], [B, A, bx, bz, ax, az]]) { P.st = 7; P.mp = Q; P.mx = x; P.mz = z; P.myaw = Math.atan2(ox - x, oz - z); P.gw = [P.a.gait[1], P.a.gait[2]]; }
  A.lead = true; B.lead = false; A.mt = 0; A.md = 9 + Math.random() * 16; A.seed = Math.random();
}
export function endMeet(P) { P.st = 0; P.lead = false; P.a.gait[1] = P.gw[0]; P.a.gait[2] = P.gw[1]; P.a.gv = (P.a.gv | 0) + 1; P.mcool = 45 + Math.random() * 60; }
export let meetTimer = 0;
export const CHATS = [];
export function pedSocial(dt) {
  // Gesprächsrunden: einer erzählt, die anderen nicken, manchmal lachen alle oder jemand nimmt einen Schluck
  const cp = camera.position;
  for (const c of CHATS) {
    if (c.share || (c.x - cp.x) ** 2 + (c.z - cp.z) ** 2 > 140 * 140 || (c.t -= dt) > 0) continue;
    const n = c.m.length, spk = Math.floor(Math.random() * n), laugh = Math.random() < 0.16, base = c.sit ? 7 : 0;
    c.m.forEach((pd, i) => { if (!pd.a || pd.aw) return; let v;   // V52: wer gerade Alexander zuschaut, redet nicht weiter
      if (laugh) v = c.sit ? 7.3 : 2.6 + i * 0.05;
      else if (i === spk) v = base + 0.9;
      else { const r = Math.random(); v = c.sit ? (r < 0.3 ? 11.4 : 7.2) : (r < 0.5 ? 1.6 : r < 0.65 ? 5.6 : r < 0.8 ? 15.5 : r < 0.88 ? 16.5 : 0.3); }
      if (pd.eat && !laugh) v = c.sit ? 19.4 : 17.4;
      setAct(pd, v);
      const sp = c.m[spk].a; if (i !== spk && sp && pd.a.on && !laugh) { const f = sp.m.elements; turnHead(pd.a, f[12], f[14]); } });
    c.t = laugh ? 2.2 : 2.5 + Math.random() * 3;
  }
  // Begegnungen auf dem Gehweg: wer sich entgegenkommt, bleibt manchmal stehen
  if ((meetTimer -= dt) > 0) return; meetTimer = 0.3;
  const byLoop = new Map();
  for (const pd of peds) {
    // V39: Begleiter im Gespräch: alle paar Sekunden ein Blick zum Nachbarn (nur in Sichtweite)
    if (pd.pair && pd.a && pd.a.on && Math.random() < 0.045) { const e = pd.a.m.elements; if ((e[12] - cp.x) ** 2 + (e[14] - cp.z) ** 2 < 120 * 120) { const o = pd.pair[Math.floor(Math.random() * pd.pair.length)]; if (o.a && o.a.on) { const f = o.a.m.elements; turnHead(pd.a, f[12], f[14]); } } }
    if (pd.st !== 0 || pd.lat || !pd.lp || pd.lp.worker || !pd.a || !pd.a.on) continue;
    if ((pd.mcool = (pd.mcool ?? 10) - 0.3) > 0) continue;
    const e = pd.a.m.elements; if ((e[12] - cp.x) ** 2 + (e[14] - cp.z) ** 2 > 160 * 160) continue;
    let a = byLoop.get(pd.lp); if (!a) byLoop.set(pd.lp, a = []); a.push(pd);
  }
  for (const [lp, list] of byLoop) for (let i = 0; i < list.length; i++) {
    const A = list[i]; if (A.st !== 0) continue;
    for (let j = i + 1; j < list.length; j++) {
      const B = list[j]; if (B.st !== 0 || Math.sign(A.v) === Math.sign(B.v)) continue;
      let d = B.t - A.t; d -= Math.round(d / lp.total) * lp.total;
      if (Math.abs(d) > 1.9 || Math.sign(d) !== Math.sign(A.v)) continue;
      if (Math.random() < 0.45) { A.mcool = 25 + Math.random() * 30; B.mcool = 25 + Math.random() * 30; break; }
      startMeet(A, B, d); break;
    }
  }
}
