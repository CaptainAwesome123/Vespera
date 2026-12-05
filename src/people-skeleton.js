import { shared, U, canvasTex, T, renderer, mergeGeos, geoView, snowy, STOFFE, HAUT, srgb, THREE_REV } from './core.js';
import { HL, FACE_ATLAS, FACE_MAT } from './people-model.js';
import { mocapGLSL, MOCAP } from './mocap.js';
import { TEXTUREN } from './texturen.js';

/* =====================================================================
   V18 · SKELETT IM SHADER: weiche Gelenke (Schulter, Ellbogen, Handgelenk,
   Finger, Hüfte, Knie), Gang mit Fußzielen (die Füße bleiben am Boden
   stehen), Laufen, Arme mit Zielpunkten (Lenkrad, Besen, Schaufel, Kiste),
   Blick zur Kamera, Kopfformen und Statur je Person, Arbeitsbewegungen,
   Gesten, Tänze. Haare, Röcke, Fransen und Ketten schwingen nach
   ===================================================================== */
// V35: Alexanders Bewegungen für den Shader (8 × vec4, Belegung bei playerPose); player-model.js schreibt sie jedes Bild
// V87: halbe Dauer eines Wechsels zwischen zwei Handlungen (alte ausblenden, neue einblenden), Sekunden
export const BL_H = 0.28;
export const PL_U = { value: Array.from({ length: 12 }, () => new T.Vector4()) };   // V112: 8..11 Einsteigen und Gesten
export const PL_W = { value: [new T.Vector4(), new T.Vector4()] };   // V88: Luft gegen Alexander (Körperraum, m/s) und Nachschwingen des Stoffs (m)
export const DANCE = { fox: 2.0, charl: 2.6, sway: 2.0 };   // Schläge pro Sekunde
// Lenkräder und Steuerräder: Mitte (Körperraum), Radius, Neigung der Achse nach oben
export const WHEEL = { car: [0, 1.19, 0.47, 0.18, 0.5], boat: [0, 1.08, 0.42, 0.17, 0.5], ship: [0, 1.15, 0.52, 0.36, 0.0] };
// V22: Gelenkpunkte je Figurenart. Gebaute Figuren (V17) haben feste Maße; MakeHuman-Figuren (aMH.w >= 2, src/people-mh.js)
// bringen ihre eigenen mit (assets/people/people.json), damit Schultern, Ellbogen, Knie und Kopf am richtigen Ort drehen
export const HRIG = { m: null, f: null, tex: null, tile: 0.25 };
const PROC_RIG = { m: { top: 1.34, shX: 0.215, shZ: 0, el: [0.237, 1.06, -0.025], wr: [0.223, 0.78, 0.05], hip: 0.95, hx: 0.1, knee: 0.494, ank: 0.09, headC: 1.62, headZ: 0.004, neck: 1.47, neckZ: 0, waist: 1.02, kn: [0.086, 0.12] },
  f: { top: 1.31, shX: 0.178, shZ: 0, el: [0.2, 1.04, -0.025], wr: [0.186, 0.77, 0.05], hip: 0.88, hx: 0.085, knee: 0.4576, ank: 0.1, headC: 1.58, headZ: 0.004, neck: 1.43, neckZ: 0, waist: 1.0, kn: [0.086, 0.12] } };
function rigGLSL() {
  const f = x => (+x).toFixed(4), P = PROC_RIG, M = { m: HRIG.m || P.m, f: HRIG.f || P.f };
  const v = (k, i) => { const g = o => i === undefined ? o[k] : o[k][i]; return `mix(mix(${f(g(P.m))}, ${f(g(P.f))}, fem), mix(${f(g(M.m))}, ${f(g(M.f))}, fem), mh)`; };
  return `void rigSet(float fem, float mh) {
  rTop = ${v('top')}; rShX = ${v('shX')}; rShZ = ${v('shZ')};
  rElX = ${v('el', 0)}; rElY = ${v('el', 1)}; rElZ = ${v('el', 2)}; rWrX = ${v('wr', 0)}; rWrY = ${v('wr', 1)}; rWrZ = ${v('wr', 2)};
  hHip = ${v('hip')}; hHx = ${v('hx')}; rKnee = ${v('knee')}; rAnk = ${v('ank')};
  rHeadC = ${v('headC')}; rHeadZ = ${v('headZ')}; rNeck = ${v('neck')}; rNeckZ = ${v('neckZ')}; rWaist = ${v('waist')}; rKn1 = ${v('kn', 0)}; rKn2 = ${v('kn', 1)};
  ${faceGLSL()}
}`;
}
// V24: Gesichtsmerkmale relativ zur Kopfmitte (Augen, Brauen, Nase, Mund, Kinn); gebaute Köpfe nach HL, MakeHuman nach people.json
function faceGLSL() {
  const f = x => (+x).toFixed(4), P = { eyeX: HL.eyeX, eyeY: HL.eyeY, browY: HL.browY, noseY: HL.noseY, mouthY: HL.mouthY, mouthW: 0.02, chinY: HL.chinY, eyeZ: 0.1, mouthZ: 0.12 };
  const M = g => { const r = HRIG[g], fc = r && r.face; if (!fc) return P;
    return { eyeX: fc.eyeX, eyeY: fc.eyeY - r.headC, browY: fc.browY - r.headC, noseY: fc.noseY - r.headC, mouthY: fc.mouthY - r.headC, mouthW: fc.mouthW, chinY: fc.chinY - r.headC, eyeZ: r.eye[2], mouthZ: fc.mouthZ }; };
  const m = M('m'), w = M('f');
  const v = k => `mix(${f(P[k])}, mix(${f(m[k])}, ${f(w[k])}, fem), mh)`;
  return ['eyeX', 'eyeY', 'browY', 'noseY', 'mouthY', 'mouthW', 'chinY', 'eyeZ', 'mouthZ'].map(k => `f${k[0].toUpperCase() + k.slice(1)} = ${v(k)};`).join(' ');
}
// V32: Fingergelenke der MakeHuman-Hände (rechte Hand; die linke wird gespiegelt): je Finger Grund-, Mittel- und Endgelenk mit
// Lage und Beugeachse in der Ruhehaltung (people.json rig.hand). Die Ruhehaltung ist schon entspannt gebeugt; fgC beugt weiter
// zur Faust oder streckt die Finger
function handGLSL() {
  const f = x => (+x).toFixed(4), m = HRIG.m && HRIG.m.hand, w = HRIG.f && HRIG.f.hand;
  if (!m || !w) return 'void handJ(float f, float fem, out vec3 J1, out vec3 J2, out vec3 J3, out vec3 A1, out vec3 A2, out vec3 A3) { J1 = J2 = J3 = A1 = A2 = A3 = vec3(0.0, 1.0, 0.0); }';
  const v3 = (a, b, o) => `mix(vec3(${f(a[o])}, ${f(a[o + 1])}, ${f(a[o + 2])}), vec3(${f(b[o])}, ${f(b[o + 1])}, ${f(b[o + 2])}), fem)`;
  const body = [0, 1, 2, 3, 4].map(k => `${k ? 'else ' : ''}${k < 4 ? `if (f < ${k + 1.5}) ` : ''}{ ${[0, 1, 2].map(j => `J${j + 1} = ${v3(m[k][j], w[k][j], 0)}; A${j + 1} = ${v3(m[k][j], w[k][j], 3)};`).join(' ')} }`).join('\n  ');
  return `void handJ(float f, float fem, out vec3 J1, out vec3 J2, out vec3 J3, out vec3 A1, out vec3 A2, out vec3 A3) {\n  ${body}\n}`;
}
export const HUM_VS_HEAD = () => `
attribute vec2 aLimb; attribute vec4 aGait; attribute float aOpt; attribute vec3 aSoft;
attribute vec4 aMH;   // V22: Atlas-UV, Stoffart, Mischgewicht + 2 (fehlt bei gebauten Figuren = 0)
attribute vec4 aLive; // V24: Kopfdrehung zu jemandem (rad), Beginn der Drehung (s) bzw. Schrittphase des Spielers, 1 = Spieler, 1 + Lächeln (fehlt = 0,0,0,1)
uniform float uTime; uniform vec4 uWind;
uniform vec4 uPl[12]; uniform vec4 uPlW[2];   // V88: uPlW Luftstrom und Nachschwingen am Spieler (Stoff, Haar)
// V35: Alexanders eigene Bewegungen (nur die Spielerfigur liest sie), siehe PL_U
vec4 gG;               // V35: Gangdaten dieser Pose (sonst aGait; beim Überblenden die vorige Haltung des Spielers)
varying vec2 vFaceUV; varying float vFaceId; varying vec3 vClP; varying float vPnt; varying vec3 vSoft; varying float vBlink; varying vec2 vGaze; varying vec4 vLook;
varying vec2 vTexUV; varying float vTexK; varying float vFold;
float fEyeX, fEyeY, fBrowY, fNoseY, fMouthY, fMouthW, fChinY, fEyeZ, fMouthZ, gPh, gPlayer, gSmile, gTurn;
float rTop, rShX, rShZ, rElX, rElY, rElZ, rWrX, rWrY, rWrZ, rKnee, rAnk, rHeadC, rHeadZ, rNeck, rNeckZ, rWaist, rKn1, rKn2, hMH;
vec2 thP, thA, thY, knF, anF, uaP, uaA, uaT, elF, wrF, fgC, fgP;   // V32: fgP = Zeigefinger ausgestreckt (je Hand)
float spP, spR, spY, nkP, nkY, nkR, pvP, pvR, pvY, sitK, chew, jawO, danceK, flareK, bounceV, walkC, walkA, hAct, runK, carryK, toolOn, legIKon;
vec3 pvO, toolO, toolX, toolY, toolZ, camB;
float lookK, lookY, lookP, hHip, hHx, hFem;
${rigGLSL()}
${handGLSL()}
float hh(float n) { return fract(sin(n * 12.9898 + 4.1) * 43758.5453); }
float cb(float c, float m, float w) { float d = c - m; d -= floor(d + 0.5); d /= w; return exp(-d * d); }
float s01(float x) { return clamp(x, 0.0, 1.0); }
float sst(float x) { x = s01(x); return x * x * x * (x * (6.0 * x - 15.0) + 10.0); }
vec3 rotA(vec3 v, vec3 a, float t) { float c = cos(t), s = sin(t); return v * c + cross(a, v) * s + a * dot(a, v) * (1.0 - c); }
vec3 rX(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); }
vec3 rY(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); }
vec3 rZ(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z); }
// Zwei Knochen: Hüfte H, Fußziel F -> Beugung nach vorn, seitliches Abspreizen, Kniewinkel
void legIK(vec3 H, vec3 F, float L1, float L2, out float p, out float a, out float k) {
  vec3 d = F - H; float D = clamp(length(d), 0.35 * (L1 + L2), 0.999 * (L1 + L2));
  k = 3.14159 - acos(clamp((L1 * L1 + L2 * L2 - D * D) / (2.0 * L1 * L2), -1.0, 1.0));
  float al = acos(clamp((L1 * L1 + D * D - L2 * L2) / (2.0 * L1 * D), -1.0, 1.0));
  p = atan(d.z + 1e-5, -d.y) + al; a = atan(d.x + 1e-5, -d.y);   // +1e-5: atan(-0.0, x) liefert auf manchen GPUs -pi
}
// Fußziele im Körperraum -> Becken-Raum (das Becken dreht, kippt und verschiebt sich), dann Hüft- und Kniewinkel
vec3 toPelvis(vec3 F) { vec3 v = F - pvO - vec3(0.0, hHip, 0.0); v = rY(v, -pvY); v = rX(v, -pvP); v = rZ(v, -pvR); return v + vec3(0.0, hHip, 0.0); }
void legsTo(vec3 fR, vec3 fL) {
  float kY = rKnee, L1 = hHip - kY, L2 = kY - mix(0.09, rAnk, hMH), p, a, k;
  legIK(vec3(-hHx, hHip, 0.0), toPelvis(fR), L1, L2, p, a, k); thP.x = p; thA.x = -a; knF.x = k;
  legIK(vec3(hHx, hHip, 0.0), toPelvis(fL), L1, L2, p, a, k); thP.y = p; thA.y = a; knF.y = k;
  legIKon = 1.0;
}
// Arm zum Zielpunkt H (Faustmitte, Körperraum vor der Drehung des Oberkörpers). tw: Drehung im Oberarm (Ellbogen nach außen).
// Rechnet mit den wirklichen Ruhelagen von Schulter, Ellbogen und Faust, damit die Hand genau am Griff liegt
float wrapA(float x) { return mod(x + 3.14159265, 6.2831853) - 3.14159265; }
void armIK(float sd, vec3 H, float tw, out float ap, out float aa, out float e, out float at) {
  float top = rTop;
  vec3 S = vec3(sd * rShX, top, rShZ), E = vec3(sd * rElX, rElY, rElZ), G = vec3(sd * (rWrX - 0.012), rWrY - 0.088, rWrZ + 0.008);
  vec3 u = E - S, f = G - E; float L1 = length(u), L2 = length(f);
  vec3 d = H - S; float D = clamp(length(d), 0.15, 0.995 * (L1 + L2)); d = normalize(d) * D;
  float uyz = length(u.yz), fyz = length(f.yz), tu = atan(u.z, u.y), tf = atan(f.z, f.y);
  float k = clamp((D * D - L1 * L1 - L2 * L2 - 2.0 * u.x * f.x) / (2.0 * uyz * fyz), -1.0, 1.0);
  float e1 = wrapA(-(tu - tf - acos(k))), e2 = wrapA(-(tu - tf + acos(k)));
  e = (e1 > -0.3 && e1 < 2.9) ? e1 : e2;
  if (e2 > -0.3 && e2 < 2.9 && abs(e2 - 1.0) < abs(e - 1.0)) e = e2;
  vec3 w = u + rX(f, -e);
  at = tw; w = rY(w, -sd * at);
  float R = length(w.xy), ph0 = atan(w.y, w.x), ac = acos(clamp(d.x / max(R, 1e-4), -1.0, 1.0));
  float b = wrapA(ac - ph0), b2 = wrapA(-ac - ph0);
  if (abs(b2) < abs(b)) b = b2;
  vec3 v = rZ(w, b);
  ap = -wrapA(atan(d.z, d.y) - atan(v.z, v.y)); aa = sd * b;
}
void armTo(float sd, vec3 H, float tw) {
  float ap, aa, e, at; armIK(sd, H, tw, ap, aa, e, at);
  if (sd < 0.0) { uaP.x = ap; uaA.x = aa; elF.x = e; uaT.x = at; } else { uaP.y = ap; uaA.y = aa; elF.y = e; uaT.y = at; }
}
${mocapGLSL()}
// V35: eine ganze Haltung zum Merken und Überblenden (nur für die Spielerfigur gebraucht)
struct HPose { vec2 thP, thA, thY, knF, anF, uaP, uaA, uaT, elF, wrF, fgC, fgP; float spP, spR, spY, nkP, nkY, nkR, pvP, pvR, pvY, jawO, runK; vec3 pvO; };
HPose poseGet() { HPose s; s.thP = thP; s.thA = thA; s.thY = thY; s.knF = knF; s.anF = anF; s.uaP = uaP; s.uaA = uaA; s.uaT = uaT; s.elF = elF; s.wrF = wrF; s.fgC = fgC; s.fgP = fgP;
  s.spP = spP; s.spR = spR; s.spY = spY; s.nkP = nkP; s.nkY = nkY; s.nkR = nkR; s.pvP = pvP; s.pvR = pvR; s.pvY = pvY; s.jawO = jawO; s.runK = runK; s.pvO = pvO; return s; }
void poseSet(HPose s) { thP = s.thP; thA = s.thA; thY = s.thY; knF = s.knF; anF = s.anF; uaP = s.uaP; uaA = s.uaA; uaT = s.uaT; elF = s.elF; wrF = s.wrF; fgC = s.fgC; fgP = s.fgP;
  spP = s.spP; spR = s.spR; spY = s.spY; nkP = s.nkP; nkY = s.nkY; nkR = s.nkR; pvP = s.pvP; pvR = s.pvR; pvY = s.pvY; jawO = s.jawO; runK = s.runK; pvO = s.pvO; }
void poseMix(HPose s, float w) { thP = mix(thP, s.thP, w); thA = mix(thA, s.thA, w); thY = mix(thY, s.thY, w); knF = mix(knF, s.knF, w); anF = mix(anF, s.anF, w);
  uaP = mix(uaP, s.uaP, w); uaA = mix(uaA, s.uaA, w); uaT = mix(uaT, s.uaT, w); elF = mix(elF, s.elF, w); wrF = mix(wrF, s.wrF, w); fgC = mix(fgC, s.fgC, w); fgP = mix(fgP, s.fgP, w);
  spP = mix(spP, s.spP, w); spR = mix(spR, s.spR, w); spY = mix(spY, s.spY, w); nkP = mix(nkP, s.nkP, w); nkY = mix(nkY, s.nkY, w); nkR = mix(nkR, s.nkR, w);
  pvP = mix(pvP, s.pvP, w); pvR = mix(pvR, s.pvR, w); pvY = mix(pvY, s.pvY, w); jawO = mix(jawO, s.jawO, w); runK = mix(runK, s.runK, w); pvO = mix(pvO, s.pvO, w); }
// die eben gesetzte Haltung mit Gewicht w über die gemerkte b legen
void poseOver(HPose b, float w) { HPose c = poseGet(); poseSet(b); poseMix(c, w); }
// Punkt im Körperraum (nach Becken und Oberkörper) <-> Raum vor der Drehung des Oberkörpers (für armTo)
vec3 toTorso(vec3 W) { vec3 v = W - pvO - vec3(0.0, hHip, 0.0); v = rZ(rX(rY(v, -pvY), -pvP), -pvR) + vec3(0.0, hHip - rWaist, 0.0); v = rZ(rX(rY(v, -spY), -spP), spR); return v + vec3(0.0, rWaist, 0.0); }
vec3 fromTorso(vec3 v) { v = rY(rX(rZ(v - vec3(0.0, rWaist, 0.0), -spR), spP), spY) + vec3(0.0, rWaist - hHip, 0.0); return rY(rX(rZ(v, pvR), pvP), pvY) + vec3(0.0, hHip, 0.0) + pvO; }
// Werkzeug im Körperraum: Ursprung, Stiel entlang -Y; side zeigt grob in Richtung der lokalen Z-Achse
void toolFrame(vec3 o, vec3 up, vec3 side) { toolO = o; toolY = normalize(up); toolX = normalize(cross(toolY, side)); toolZ = cross(toolX, toolY); toolOn = 1.0; }
vec3 toolPt(vec3 l) { return toolO + toolX * l.x + toolY * l.y + toolZ * l.z; }
// Werkzeug so legen, dass sein Punkt la (lokal) bei W liegt
void toolAt(vec3 W, vec3 la, vec3 up, vec3 side) { toolFrame(vec3(0.0), up, side); toolO = W - (toolX * la.x + toolY * la.y + toolZ * la.z); }
// ---------- Gehen: Fußziele wie gemessen (Ferse auf, abrollen, Zehen ab), Becken senkt, verschiebt und dreht sich; der Kopf bleibt ruhig ----------
void footWalk(float c, float L, float ank, float x, out vec3 F, out float phi) {
  float b = 0.6, zA = 0.44 * b * L, zB = -0.56 * b * L;
  if (c < b) {
    float u = c / b, z = mix(zA, zB, u);
    phi = 0.24 * (1.0 - smoothstep(0.0, 0.16, u)) - 0.85 * pow(smoothstep(0.5, 1.0, u), 1.5);
    F = vec3(x, ank + 0.13 * sin(max(0.0, -phi)) + 0.02 * max(0.0, phi), z);
  } else {
    float s = (c - b) / (1.0 - b), z = mix(zB, zA, sst(s * 1.04));
    phi = mix(-0.85, 0.0, smoothstep(0.0, 0.45, s)) + 0.24 * smoothstep(0.6, 1.0, s);
    F = vec3(x * (1.0 - 0.08 * sin(3.14159 * s)), ank + 0.098 * (1.0 - s) * (1.0 - s) + 0.085 * sin(3.14159 * pow(s, 0.85)), z);
  }
}
// ---------- Laufen: kurze Standphase, Flugphase, Ferse hoch zum Gesäß, Knie nach vorn ----------
void footRun(float c, float L, float ank, float x, out vec3 F, out float phi) {
  float b = 0.32, zA = 0.36 * b * L, zB = -0.64 * b * L;
  if (c < b) {
    float u = c / b, z = mix(zA, zB, u);
    phi = 0.05 - 0.9 * smoothstep(0.45, 1.0, u);
    F = vec3(x, ank + 0.12 * sin(max(0.0, -phi)), z);
  } else {
    float s = (c - b) / (1.0 - b);
    // Weg des Knöchels: hinten hoch, unter dem Gesäß nach vorn, Unterschenkel schwingt aus, setzt auf
    vec3 P0 = vec3(x, ank + 0.11, zB), P1 = vec3(x, 0.52, -0.32), P2 = vec3(x, 0.5, 0.18), P3 = vec3(x, 0.3, zA + 0.12), P4 = vec3(x, ank, zA);
    float t = s * 4.0;
    if (t < 1.0) F = mix(P0, P1, sst(t)); else if (t < 2.0) F = mix(P1, P2, sst(t - 1.0)); else if (t < 3.0) F = mix(P2, P3, sst(t - 2.0)); else F = mix(P3, P4, sst(t - 3.0));
    phi = mix(-0.9, 0.1, smoothstep(0.0, 0.5, s)) + 0.1 * smoothstep(0.7, 1.0, s);
  }
}
void poseWalk(float ph, float amp, float fem, float gs) {
  float c = fract(ph / 6.2832), cL = fract(c + 0.5);
  runK = smoothstep(0.66, 0.74, amp); carryK = step(0.495, amp) * (1.0 - step(0.6, amp));
  float A = clamp(amp / 0.4, 0.75, 1.25) * (1.0 - runK) + runK, ank = mix(0.09, 0.1, fem), hx = hHx * 0.92;
  walkC = c; walkA = A;
  vec3 FR, FL; float pR, pL;
  if (runK < 0.5) {
    float L = mix(1.366, 1.164, fem);
    footWalk(c, L, ank, -hx, FR, pR); footWalk(cL, L, ank, hx, FL, pL);
    pvO.y = -0.02 * A * (0.5 + 0.5 * cos(12.566 * (c - 0.04))) + 0.003;
    pvO.x = -(0.016 - 0.004 * fem) * A * sin(6.2832 * (c - 0.06));
    pvR = -(0.035 + 0.025 * fem) * A * sin(6.2832 * c);
    pvY = (0.06 + 0.02 * fem) * A * cos(6.2832 * c);
    spR = 0.9 * pvR; spY = -1.55 * pvY; spP = 0.035 + 0.012 * A + 0.008 * cos(12.566 * c);
    float aS = (0.3 - 0.08 * fem) * A;
    uaP = vec2(-aS, aS) * cos(6.2832 * (c - 0.05)) + 0.04;
    elF = vec2(0.2) + 0.55 * max(uaP, vec2(0.0)) + 0.1 * vec2(sin(6.2832 * (c - 0.15)), -sin(6.2832 * (c - 0.15))) * A;
    uaA = vec2(0.07 - 0.02 * fem); uaT = vec2(0.14); thY = vec2(0.06 - 0.03 * fem);
    bounceV = sin(12.566 * c - 1.3) * A;
    fgC = vec2(0.35);
  } else {
    float L = mix(2.3, 2.0, fem);
    footRun(c, L, ank, -hx * 0.8, FR, pR); footRun(cL, L, ank, hx * 0.8, FL, pL);
    pvO.y = 0.015 - 0.055 * (cb(c, 0.16, 0.12) + cb(c, 0.66, 0.12)) - 0.02;
    pvO.x = -0.012 * sin(6.2832 * (c - 0.08));
    pvR = -0.04 * sin(6.2832 * c); pvY = 0.11 * cos(6.2832 * c); pvP = 0.1;
    spR = 0.8 * pvR; spY = -1.7 * pvY; spP = 0.2 + 0.03 * cos(12.566 * c);
    uaP = vec2(-0.75, 0.75) * cos(6.2832 * (c - 0.04)) + 0.2;
    elF = vec2(1.45) + 0.3 * vec2(cos(6.2832 * (c - 0.04)), -cos(6.2832 * (c - 0.04)));
    uaA = vec2(0.14); uaT = vec2(0.35); thY = vec2(0.03);
    bounceV = sin(12.566 * c - 0.6) * 1.8;
    fgC = vec2(0.9);
  }
  if (uMocapOn > 0.5) {
    // V26: Gang und Lauf aus der Aufnahme; Phase c = 0 beim Aufsetzen der rechten Ferse, z auf die Schrittlänge L gestreckt
    float mir = step(0.5, hh(aGait.x * 6.1)), L = runK < 0.5 ? mix(1.366, 1.164, fem) : mix(2.3, 2.0, fem);
    mcSample(runK > 0.5 ? MC_RUN : (fem > 0.5 ? MC_WALKF : MC_WALKM), mir > 0.5 ? c + 0.5 : c, mir);
    mcApply(L, fem, 1.0);
    // gemächlich oder eilig: Ausschlag der Arme und des Beckens mit dem Tempo
    float k = mix(0.8, 1.15, s01((A - 0.75) / 0.5)) * (1.0 - runK) + runK;
    uaP = mix(vec2(0.03), uaP, k); pvR *= k; pvY *= k;
    fgC = vec2(mix(0.35, 0.9, runK));
  } else {
  legsTo(FR, FL);
  anF = vec2(pR + knF.x - thP.x + pvP, pL + knF.y - thP.y + pvP);
  // Kopf ruhig halten: Drehung und Neigung des Beckens und Oberkörpers ausgleichen
  nkY = -(pvY + spY); nkR = pvR - spR; nkP = -0.55 * (spP + pvP) + 0.04;
  }
  // Kiste vor dem Bauch tragen
  if (carryK > 0.5) {
    toolFrame(vec3(0.0, 1.02 + 0.012 * sin(12.566 * c), 0.33), vec3(0.0, 1.0, 0.0), vec3(0.0, 0.0, 1.0));
    armTo(-1.0, toolPt(vec3(-0.25, -0.02, 0.0)), 0.6); armTo(1.0, toolPt(vec3(0.25, -0.02, 0.0)), 0.6);
    wrF = vec2(0.2); fgC = vec2(1.1); spP -= 0.06; nkP += 0.05;
  }
  // V26: kleines Ding (Flasche, Glas, Ware) in der rechten Hand vor sich tragen
  if (amp > 0.6 && amp < 0.655) { armTo(-1.0, vec3(-0.13, 1.12, 0.4), 0.5); wrF.x = 0.1; fgC.x = 1.0; }
}
// V26: im Stand etwas tragen (Spieler): groß mit beiden Händen vor dem Bauch, klein in der Rechten
void poseHold(float small) {
  if (small > 0.5) { armTo(-1.0, vec3(-0.13, 1.12, 0.4), 0.5); wrF.x = 0.1; fgC.x = 1.0; }
  else { armTo(-1.0, vec3(-0.25, 1.0, 0.33), 0.6); armTo(1.0, vec3(0.25, 1.0, 0.33), 0.6); wrF = vec2(0.2); fgC = vec2(1.1); spP -= 0.06; nkP += 0.05; }
}
// ---------- Stehen: Gewicht wandert langsam von einem Bein aufs andere ----------
void poseStand(float fem, float gs) {
  float w = clamp(sin(uTime * 0.11 + aGait.x * 3.0) * 1.6, -1.0, 1.0);
  pvO.x = 0.024 * w; pvR = 0.04 * w; spR = 0.6 * pvR; nkR = 0.3 * (pvR - spR) + 0.04 * sin(uTime * 0.07 + aGait.x);
  knF = vec2(0.03) + 0.16 * vec2(max(0.0, w), max(0.0, -w));
  thP = vec2(0.02) + 0.06 * vec2(max(0.0, w), max(0.0, -w));
  thA = 0.03 * vec2(max(0.0, -w), max(0.0, w)); thY = vec2(0.12 - 0.05 * fem);
  anF = -0.05 * vec2(max(0.0, w), max(0.0, -w));
  elF = vec2(0.2); uaA = vec2(0.05); uaT = vec2(0.15); fgC = vec2(0.4);
  nkY = 0.45 * sin(uTime * 0.17 + aGait.x * 5.0) * sin(uTime * 0.05 + aGait.x);
  nkP = 0.04 * sin(uTime * 0.23 + aGait.x * 2.0);
}
// ---------- Kleine Handlungen im Stand, je Figur in eigener Folge ----------
// V80: überlappende Bewegung statt Gleichtakt: der Blick geht voraus, dann Schulter, Ellbogen, zuletzt Handgelenk und Finger;
// beim Zurücknehmen in umgekehrter Folge, der Ellbogen schwingt beim Ankommen ein wenig nach. Neun neue Handlungen (15 bis 23),
// viele passend zur Polarnacht: in die Hände hauchen, frösteln, umsehen, Taschen abklopfen, Fussel vom Ärmel, Rücken strecken,
// ungeduldig mit dem Fuß wippen, Manschetten richten, Gewicht verlagern mit Händen in den Hüften
// V80: welche Hand frei ist (1) und welche etwas trägt (0): Aktentasche, Stock und Schirm links, Handtasche und Zeitung rechts
// (Variante der Tragedinge wie in people-model carry(), aOpt 31..33); so hebt niemand die Aktentasche an den Hut
vec2 handsFree(float fem) {
  float w = mod(floor(aGait.w / 207360.0), 4.0);
  if (w > 2.5) return vec2(1.0);
  return fem > 0.5 ? (w < 0.5 ? vec2(1.0, 0.0) : vec2(0.0, 1.0)) : vec2(1.0, 0.0);
}
void poseIdle(float wgt, float fem) {
  float gc = uTime / 15.0 + hh(aGait.x * 7.1) * 15.0, gi = floor(gc), gu = fract(gc);
  float eH = wgt * sst((gu - 0.02) / 0.09) * (1.0 - sst((gu - 0.58) / 0.1));
  if (eH < 0.001) return;
  float eS = wgt * sst((gu - 0.04) / 0.1) * (1.0 - sst((gu - 0.55) / 0.11));
  float eE = wgt * sst((gu - 0.07) / 0.1) * (1.0 - sst((gu - 0.52) / 0.1));
  float eF = wgt * sst((gu - 0.1) / 0.09) * (1.0 - sst((gu - 0.5) / 0.09));
  float os = 1.0 + 0.07 * sin(3.14159 * s01((gu - 0.15) / 0.12)) * wgt;
  float g = floor(hh(gi * 3.7 + aGait.x * 1.3) * 24.0);
  vec2 P = uaP, Aa = uaA, Tw = uaT, E = elF, F = fgC, W = wrF; float np = nkP, ny = nkY, nr = nkR, sp = spP, jw = jawO, sy = spY;
  float osc = sin(uTime * 9.0), slow = sin(uTime * 2.3 + aGait.x * 4.0);
  if (g < 0.5) { P.y = 0.6; E.y = 1.95; Tw.y = 1.0; Aa.y = 0.12; np = 0.38; ny = 0.28; W.y = -0.3; }                         // auf die Armbanduhr schauen
  else if (g < 1.5) { P.x = 0.95; E.x = 2.35; Tw.x = 0.7; Aa.x = 0.05 + 0.03 * osc; np = -0.12; F.x = 1.0; }     // Kragen und Krawatte richten
  else if (g < 2.5) { P = vec2(-0.12); Aa = vec2(0.6); E = vec2(1.65); Tw = vec2(1.5); sp = -0.02; W = vec2(0.35); }                 // Hände in die Hüften
  else if (g < 3.5) { P = vec2(0.62); Aa = vec2(0.14); Tw = vec2(1.45); E = vec2(1.95, 1.85); sp = -0.04; np = -0.04; F = vec2(0.8); ny = 0.2 * slow; }  // Arme verschränkt
  else if (g < 4.5) { P.x = 1.65; Aa.x = 0.55; E.x = 2.5 + 0.08 * osc; Tw.x = 0.6; np = 0.18; nr = 0.14; F.x = 0.7; }       // am Hinterkopf kratzen
  else if (g < 5.5) { P = vec2(-0.3); Aa = vec2(0.1); Tw = vec2(1.5); E = vec2(1.45); sp = -0.05; ny = 0.35 * slow; }                // Hände auf dem Rücken
  else if (g < 6.5) { np = -0.55; sp = -0.07; ny = 0.35 * sin(uTime * 0.3 + aGait.x); P.x = 1.25; E.x = 2.25; Tw.x = 0.95; fgP.x = eF; F.x = 1.1; }   // hinaufschauen zu den Türmen (V32: und hinzeigen)
  else if (g < 7.5) { nr = 0.32 * sin(uTime * 1.3); np = 0.12 + 0.1 * cos(uTime * 1.3); }                         // Nacken dehnen
  else if (g < 8.5) { P = vec2(0.55); E = vec2(1.6); Tw = vec2(0.82 + 0.08 * osc); Aa = vec2(0.05); np = 0.12; F = vec2(0.6); }    // Hände reiben
  else if (g < 9.5) { P.x = 2.25; Aa.x = 0.3; E.x = 2.0; Tw.x = 0.4; np = 0.1; W.x = 0.3; }                                    // Hut oder Haar richten
  else if (g < 10.5) { if (fem > 0.5) { P = vec2(0.32); E = vec2(1.4); Tw = vec2(0.95); } else { P = vec2(-0.06); Aa = vec2(0.13); E = vec2(0.4); Tw = vec2(-0.3); F = vec2(1.2); } }   // Hände gefaltet / in den Taschen
  else if (g < 11.5) { sp = 0.1; np = 0.2; P = vec2(0.25); E = vec2(0.3); ny = 0.5 * sin(uTime * 0.7 + aGait.x); }                  // sich vorbeugen und umsehen
  else if (g < 12.5) { float y = smoothstep(0.1, 0.25, gu) * (1.0 - smoothstep(0.4, 0.55, gu)); P = mix(P, vec2(2.9), y); Aa = mix(Aa, vec2(0.35), y); E = mix(E, vec2(0.5), y); sp = -0.12 * y; np = -0.35 * y; jw = 1.6 * y; F = vec2(1.0 - 0.8 * y); }   // gähnen und strecken
  else if (g < 13.5) { if (fem > 0.5) { P.x = 1.05; E.x = 2.45; Tw.x = 0.55; Aa.x = 0.18; np = 0.05; nr = -0.1; P.y = 0.5; E.y = 1.7; Tw.y = 0.9; F = vec2(0.9); }   // Ohrring zurechtrücken, Handtasche halten
                       else { P.y = 0.42; E.y = 1.75; Tw.y = 1.05; Aa.y = 0.1; np = 0.42; ny = 0.18; P.x = 0.3; E.x = 1.6; Tw.x = 0.9; F = vec2(1.0); } }  // Taschenuhr aus der Weste ziehen
  else if (g < 14.5) { P.x = 0.75; E.x = 2.1; Tw.x = 0.8; Aa.x = 0.12; np = 0.08; F.x = 1.2; jw = 0.15; }                           // nachdenklich am Kinn
  else if (g < 15.5) { float bl = pow(max(0.0, sin(uTime * 2.2 + aGait.x)), 4.0); P = vec2(0.95); Aa = vec2(0.02); E = vec2(2.35); Tw = vec2(0.75 + 0.06 * osc); F = vec2(0.75); np = 0.16; jw = 0.5 * bl; sp = 0.05; }   // in die hohlen Hände hauchen (Kälte)
  else if (g < 16.5) { P = vec2(0.5); Aa = vec2(0.08); Tw = vec2(1.55); E = vec2(2.25); F = vec2(0.6); Tw += 0.12 * sin(uTime * 6.0); nr = 0.03 * sin(uTime * 23.0); sp = 0.07; np = 0.1; }   // frösteln, sich die Oberarme reiben
  else if (g < 17.5) { float sc = sin(6.2832 * s01((gu - 0.06) / 0.5) * 1.5); ny = 0.75 * sc; sy = 0.22 * sc; np = -0.05; }                // sich umsehen, links und rechts
  else if (g < 18.5) { float k = step(0.3, gu); P.x = mix(0.35, -0.1, k); Aa.x = mix(0.0, 0.2, k); E.x = mix(1.85, 0.6, k); Tw.x = mix(1.1, 0.2, k); F.x = 0.6 + 0.3 * abs(osc); np = 0.32; ny = 0.15; }   // Taschen abklopfen, etwas suchen
  else if (g < 19.5) { P.x = 1.0; Aa.x = 0.25; E.x = 2.3; Tw.x = 1.4 + 0.1 * sin(uTime * 11.0); W.x = 0.25 * sin(uTime * 11.0 - 0.8); F.x = 0.2; np = 0.18; ny = 0.42; }   // Fussel von der Schulter wischen
  else if (g < 20.5) { P = vec2(-0.4); Aa = vec2(0.28); E = vec2(1.75); Tw = vec2(1.25); W = vec2(0.4); sp = -0.13; np = -0.22; nr = 0.06 * slow; }   // Rücken strecken, Hände ins Kreuz
  else if (g < 21.5) { float tp = max(0.0, sin(uTime * 7.5)); anF.x -= 0.28 * tp * eS; knF.x += 0.06 * eS; P = vec2(0.62); Aa = vec2(0.14); Tw = vec2(1.45); E = vec2(1.95, 1.85); ny = 0.25 * slow; np = -0.03; }   // ungeduldig mit dem Fuß wippen, Arme verschränkt
  else if (g < 22.5) { P = vec2(0.5, 0.55); E = vec2(1.95, 1.7); Tw = vec2(1.05, 0.45); Aa = vec2(-0.12, 0.06); W = vec2(-0.2, 0.3); F = vec2(0.95, 0.4); np = 0.35; ny = 0.12; }   // Manschetten richten
  else { P = vec2(-0.12, 0.05); Aa = vec2(0.6, 0.05); E = vec2(1.65, 0.3); Tw = vec2(1.5, 0.1); W.x = 0.35; pvO.x += 0.03 * eS; pvR += 0.05 * eS; knF.y += 0.12 * eS; sp = -0.03; ny = -0.25; }   // Gewicht auf ein Bein, eine Hand in der Hüfte
  vec2 hf = handsFree(fem), hS = eS * hf, hE = eE * hf, hF = eF * hf;
  uaP = mix(uaP, P, hS); uaA = mix(uaA, Aa, hS); uaT = mix(uaT, Tw, hE); elF = mix(elF, E * os, hE); fgC = mix(fgC, F, hF); wrF = mix(wrF, W, hF);
  nkP = mix(nkP, np, eH); nkY = mix(nkY, ny, eH); nkR = mix(nkR, nr, eH); spP = mix(spP, sp, eS); spY = mix(spY, sy, eS); jawO = mix(jawO, jw, eE);
}
// ---------- Reden mit den Händen ----------
// V80: zehn Gesten statt fünf; Schulter vor Ellbogen vor Hand (überlappend), betonte Silben als kurzer Schlag mit weichem
// Rücklauf (statt Sinus), der Kopf nickt auf den Schlag, der Oberkörper neigt sich zum Gegenüber
void poseTalk(float talk) {
  float tc = uTime / 3.3 + aGait.x, ti = floor(tc), tu = fract(tc), g = floor(hh(ti + aGait.x * 3.0) * 10.0);
  float eS = talk * sst(tu / 0.2) * (1.0 - sst((tu - 0.78) / 0.2));
  if (eS < 0.001) { jawO = talk * 0.5 * (0.5 + 0.5 * sin(uTime * 11.0 + aGait.x * 9.0)); return; }
  float eE = talk * sst((tu - 0.05) / 0.2) * (1.0 - sst((tu - 0.74) / 0.2)), eF = talk * sst((tu - 0.1) / 0.18) * (1.0 - sst((tu - 0.7) / 0.18));
  float bp = fract(uTime * 0.95 + aGait.x * 1.7), b = (1.0 - exp(-bp * 30.0)) * exp(-bp * 5.0) * 1.6, r = uTime * 4.0 + aGait.x;
  vec2 P = uaP, E = elF, Aa = uaA, Tw = uaT, F = fgC, W = wrF; float nr = nkR, np = nkP + 0.05 * b, sp = spP + 0.03, ny = nkY;
  if (g < 0.5) { P.y = 0.5 + 0.12 * b; E.y = 1.25; Tw.y = -0.2; F.y = 0.1; W.y = -0.2 * b; }
  else if (g < 1.5) { P = vec2(0.42 + 0.1 * b); E = vec2(1.3); Aa = vec2(0.22); Tw = vec2(-0.35); F = vec2(0.15); }
  else if (g < 2.5) { P.x = 0.62 + 0.1 * b; E.x = 1.55 - 0.15 * b; Tw.x = 0.3; np += 0.05 * b; F.x = 1.0; fgP.x = eF; }   // V32: mit dem Zeigefinger unterstreichen
  else if (g < 3.5) { P.x = 0.55; E.x = 2.15; Tw.x = 1.0; P.y = 0.3 * b; E.y = 0.9; }                                       // Hand aufs Herz
  else if (g < 4.5) { Aa = vec2(0.28 + 0.08 * b); E = vec2(1.45); Tw = vec2(-0.7); P = vec2(0.2); nr = 0.14; F = vec2(0.1); }
  else if (g < 5.5) { float sh = sst(s01((tu - 0.15) / 0.12)) * (1.0 - sst(s01((tu - 0.45) / 0.15))); P = vec2(0.18); Aa = vec2(0.22 + 0.1 * sh); E = vec2(1.45 + 0.15 * sh); Tw = vec2(-0.85); F = vec2(0.12); W = vec2(-0.25); nr = 0.13 * sh; np -= 0.06 * sh; sp -= 0.04 * sh; }   // Achselzucken
  else if (g < 6.5) { float k = floor(fract(uTime * 0.5 + aGait.x) * 4.0); P = vec2(0.5, 0.45); E = vec2(1.7, 1.6); Tw = vec2(0.9 - 0.06 * k, 0.5); Aa = vec2(-0.05, 0.05); F = vec2(0.9, 0.3); fgP.x = eF; np += 0.2; }   // an den Fingern abzählen
  else if (g < 7.5) { P.x = 0.55 + 0.16 * b; E.x = 1.45 - 0.25 * b; Tw.x = 0.15; F.x = 0.05; W.x = 0.1; np += 0.04 * b; }        // Handkante: Punkt für Punkt
  else if (g < 8.5) { P = vec2(0.42 - 0.05 * b); E = vec2(1.25); Tw = vec2(0.25); Aa = vec2(0.12); W = vec2(-0.45); F = vec2(0.1); np += 0.04; }   // beschwichtigen, Handflächen nach unten
  else { P.x = 0.5 + 0.08 * sin(r); E.x = 1.5 + 0.15 * cos(r); Tw.x = 0.2 + 0.2 * sin(r); W.x = 0.3 * sin(r - 1.0); F.x = 0.2; ny += 0.1 * sin(r * 0.25); }   // Hand kreist: und so weiter
  vec2 hf = handsFree(hFem), hS = eS * hf, hE = eE * hf, hF = eF * hf;
  uaP = mix(uaP, P, hS); uaA = mix(uaA, Aa, hS); elF = mix(elF, E, hE); uaT = mix(uaT, Tw, hE); fgC = mix(fgC, F, hF); wrF = mix(wrF, W, hF);
  nkR = mix(nkR, nr, eS); nkP = mix(nkP, np, eS); nkY = mix(nkY, ny, eS); spP = mix(spP, sp, eS);
  jawO = talk * 0.5 * (0.5 + 0.5 * sin(uTime * 11.0 + aGait.x * 9.0)) * step(0.15, b + 0.3);
}
// ---------- Foxtrott ----------
vec2 foxBody(float u) {
  float s0 = s01(u / 2.0), s1 = s01((u - 2.0) / 2.0), s2 = s01(u - 4.0), s3 = s01(u - 5.0);
  return vec2(0.15 * smoothstep(0.1, 1.0, s2) + 0.15 * smoothstep(0.1, 1.0, s3), 0.5 * smoothstep(0.1, 1.0, s0) + 0.5 * smoothstep(0.1, 1.0, s1));
}
void poseFox(float follow, float fem) {
  float b = uTime * ${DANCE.fox.toFixed(2)} + floor(aGait.x * 3.0) * 6.0, u = mod(b, 6.0);
  float s0 = s01(u / 2.0), s1 = s01((u - 2.0) / 2.0), s2 = s01(u - 4.0), s3 = s01(u - 5.0);
  float f0 = smoothstep(0.0, 0.7, s0), f1 = smoothstep(0.0, 0.7, s1), f2 = smoothstep(0.0, 0.7, s2), f3 = smoothstep(0.0, 0.7, s3);
  vec2 L = vec2(0.09, 0.0) + vec2(0.0, 0.5) * f0 + vec2(0.3, 0.5) * f2, Rf = vec2(-0.09, 0.0) + vec2(0.0, 1.0) * f1 + vec2(0.3, 0.0) * f3;
  float lL = sin(3.14159 * f0) + sin(3.14159 * f2), lR = sin(3.14159 * f1) + sin(3.14159 * f3);
  vec2 B = foxBody(u); L -= B; Rf -= B;
  float quick = step(4.0, u), slow = 1.0 - quick;
  // V24: weichere Knie und deutliches Heben und Senken (tief im Schritt, hoch beim Schließen)
  pvO.y = slow * (-0.055 + 0.035 * sin(3.14159 * fract(u / 2.0))) + quick * (-0.01 + 0.02 * sin(3.14159 * fract(u)));
  float ank = mix(0.09, 0.1, fem);
  vec3 FR, FL;
  if (follow > 0.5) { FR = vec3(-L.x, ank + 0.055 * lL, -L.y); FL = vec3(-Rf.x, ank + 0.055 * lR, -Rf.y); }
  else { FR = vec3(Rf.x, ank + 0.055 * lR, Rf.y); FL = vec3(L.x, ank + 0.055 * lL, L.y); }
  pvY = 0.07 * sin(3.14159 * u / 2.0) * slow; spY = -pvY * 1.3;
  spR = 0.06 * sin(3.14159 * u / 3.0 + 1.0); pvR = 0.045 * (lR - lL);
  legsTo(FR, FL);
  anF = vec2(-0.3 * quick) + 0.25 * vec2(follow > 0.5 ? -lL : lR, follow > 0.5 ? -lR : lL) + vec2(knF.x - thP.x, knF.y - thP.y);
  thY = vec2(0.05);
  if (follow > 0.5) { uaP = vec2(0.11, 0.81); uaA = vec2(0.92, 0.56); uaT = vec2(-0.98, 0.49); elF = vec2(1.53, 1.68); spP = -0.08; nkY = 0.55; nkP = -0.12; nkR = -0.08; fgC = vec2(0.5, 0.3); }
  else { uaP = vec2(0.94, 0.18); uaA = vec2(0.42, 0.74); uaT = vec2(1.05, -0.63); elF = vec2(1.04, 1.83); spP = -0.04; nkY = 0.18; nkP = -0.05; fgC = vec2(0.3, 0.8); }
  danceK = 1.0; flareK = 0.35 + 0.65 * quick; bounceV = quick * sin(6.2832 * b);
}
// ---------- Charleston ----------
void poseCharleston(float fem, float gs) {
  if (uMocapOn > 0.5) {
    // V26: Charleston aus drei Aufnahmen (CMU, Person 93), je Figur eine, manche gespiegelt, jede an anderer Stelle
    float v = floor(hh(aGait.x * 9.3) * 3.0), mir = step(0.5, hh(aGait.x * 4.7));
    vec3 clip = v < 0.5 ? MC_CH1 : (v < 1.5 ? MC_CH2 : MC_CH3);
    mcSample(clip, uTime / clip.z + hh(aGait.x * 2.3), mir);
    // Paare tanzen nah beieinander: nicht zu weit vor und zurück
    mcC0.z *= 0.75; mcC3.z *= 0.75; mcC4.z *= 0.75;
    mcApply(1.0, fem, 0.0);
    fgC = vec2(0.15); danceK = 1.0; flareK = 0.8; bounceV = sin(uTime * 6.2832 * ${DANCE.charl.toFixed(2)} * 0.5);
    return;
  }
  float b = uTime * ${DANCE.charl.toFixed(2)} + floor(aGait.x * 4.0), bt = mod(b, 4.0), ph = floor(b / 8.0);
  float v = floor(hh(ph * 1.7 + aGait.x * 9.0) * 4.0);
  float hx = hHx, ank = mix(0.09, 0.1, fem);
  float fwd = bt < 2.0 ? sin(3.14159 * bt / 2.0) : 0.0, kick = bt >= 2.0 ? sin(3.14159 * (bt - 2.0) / 2.0) : 0.0;
  float sw = cos(6.2832 * b);
  pvO.y = -0.05 - 0.045 * (0.5 + 0.5 * sw);   // V24: tiefer federn, Knie arbeiten mit
  vec3 FR = vec3(-hx - 0.02, ank + 0.1 * fwd, 0.3 * fwd), FL = vec3(hx + 0.02, ank + 0.24 * kick, -0.26 * kick);
  if (v > 2.5) { FR = vec3(-hx - 0.06 - 0.05 * sw, ank, 0.0); FL = vec3(hx + 0.06 + 0.05 * sw, ank, 0.0); pvO.y = -0.12 - 0.03 * sw; }
  pvY = 0.1 * sw * step(v, 2.5); pvR = 0.05 * (fwd - kick);
  legsTo(FR, FL);
  thY = vec2(0.42 * sw);
  anF = vec2(-0.35 * fwd - 0.15, -0.6 * kick - 0.15);
  uaP = vec2(0.85 * cos(3.14159 * b), -0.85 * cos(3.14159 * b)) + 0.2; uaA = vec2(0.42); elF = vec2(0.55) + 0.35 * abs(vec2(sin(3.14159 * b), cos(3.14159 * b))); uaT = vec2(-0.2); fgC = vec2(0.1);
  spP = 0.16 * kick - 0.1 * fwd; spY = 0.12 * sin(3.14159 * b); nkP = 0.08 * sw; nkY = -0.5 * spY;
  if (v > 0.5 && v < 1.5) { uaP = vec2(2.5 + 0.15 * sin(uTime * 14.0)); uaA = vec2(0.65); elF = vec2(0.35); uaT = vec2(-0.6); fgC = vec2(0.05 + 0.3 * abs(sin(uTime * 14.0))); }
  else if (v > 1.5 && v < 2.5) { spR = 0.14 * sin(uTime * 18.0); uaA = vec2(0.85); uaP = vec2(0.35); elF = vec2(0.6); }
  else if (v > 2.5) { thA = vec2(0.32 * (0.5 + 0.5 * sw)); uaP = vec2(0.55); elF = vec2(0.25); uaA = vec2(0.12 + 0.25 * (0.5 - 0.5 * sw)); spP = 0.42; nkP = -0.35; }
  danceK = 1.0; flareK = 0.8; bounceV = sw;
}
// ---------- Wippen zur Musik ----------
void poseSway(float fem) {
  float b = uTime * ${DANCE.sway.toFixed(2)} + aGait.x * 0.1, sw = cos(6.2832 * b), v = floor(hh(floor(uTime / 12.0) + aGait.x * 5.0) * 3.0);
  pvO.y = -0.012 * (0.5 + 0.5 * sw); knF += 0.08 * (0.5 + 0.5 * sw); nkP = 0.07 * sw; spY = 0.06 * sin(3.14159 * b); pvO.x += 0.02 * sin(3.14159 * b);
  if (v < 0.5) { uaP.x = 0.45; elF.x = 1.6 + 0.12 * sw; uaT.x = 0.4; fgC.x = 0.2; }
  else if (v < 1.5) { float c = abs(sin(3.14159 * b * 2.0)); uaP = vec2(0.8); elF = vec2(1.25); uaT = vec2(1.2 - 0.25 * c); fgC = vec2(0.1); }
  danceK = 0.4; bounceV = sw;
}
// ---------- Sitzen: Oberschenkel waagrecht, Unterschenkel hängen ----------
void poseSit() { sitK = 1.0; thP = vec2(1.5); knF = vec2(1.5); thA = vec2(0.04); thY = vec2(0.06); anF = vec2(0.1); pvO = vec3(0.0); pvR = 0.0; spR = 0.0;
  // V26: im Sitzen arbeitet der Oberkörper ein wenig (Aufnahme: Frau auf dem Stuhl, nur die Bewegung um die Mittellage)
  if (uMocapOn > 0.5) { mcSample(MC_SIT, uTime / MC_SIT.z + hh(aGait.x * 3.1), step(0.5, hh(aGait.x * 8.3))); spP += 0.7 * (mcC1.z + mcC0.w); spR += 0.7 * (mcC1.w - mcC1.x); spY += 0.7 * (mcC2.x + mcC1.y); nkP += 0.6 * mcC2.y; nkR += 0.6 * mcC2.z; nkY += 0.6 * mcC2.w; }
}
// ---------- Am Steuer: Hände am Kranz, das Rad dreht mit, der Kopf schaut in die Kurve ----------
void poseWheel(vec4 W, float tilt, float ang, float tt, float seated, float tool) {
  // W: Mitte xyz (Körperraum), Radius; Achse zeigt nach vorn und ist um tilt nach oben geneigt
  vec3 ax = normalize(vec3(0.0, sin(tilt), cos(tilt))), up = normalize(vec3(0.0, cos(tilt), -sin(tilt)));
  toolO = W.xyz; toolZ = ax; toolY = rY(up, 0.0); toolX = cross(toolY, toolZ);
  // Drehung um die Achse
  vec3 X2 = toolX * cos(ang) + toolY * sin(ang), Y2 = -toolX * sin(ang) + toolY * cos(ang); toolX = X2; toolY = Y2;
  toolOn = tool;
  float a0 = 0.95, r = W.w;
  // Hand über Hand: bei großem Einschlag greift eine Hand um
  vec3 hR = toolPt(vec3(-r * sin(a0), r * cos(a0), -0.015)), hL = toolPt(vec3(r * sin(a0), r * cos(a0), -0.015));
  armTo(-1.0, hR, 0.45); armTo(1.0, hL, 0.45);
  wrF = vec2(-0.3); fgC = vec2(1.25);
  nkY = clamp(ang * 0.55, -0.7, 0.7) + 0.6 * smoothstep(0.75, 0.95, sin(tt * 0.27)) * sign(sin(tt * 0.13)) ; nkP = 0.05;
  spR = -ang * 0.04; spP = seated > 0.5 ? -0.08 : 0.02;
}
// ---------- V80: Winken. Der Oberarm hebt sich zuerst, der Unterarm folgt, die Hand schwingt mit Verzögerung am Ellbogen und im
// Handgelenk (Überlappung statt Gleichtakt); der Körper verlagert das Gewicht, neigt sich ein wenig, der Kopf geht mit, man lächelt.
// Je Figur eine von vier Arten (freundlich, begeistert hoch, höflich klein, damenhaft mit drehender Hand), manche mit links ----------
void poseWave(float tt, float actI, float fem) {
  float v = floor(hh(aGait.x * 6.7) * 4.0), sd = hh(aGait.x * 2.1) < 0.22 ? 1.0 : -1.0;
  if (fem > 0.5 && v < 0.5) v = 3.0;
  float cy = fract(tt / 6.5), cont = step(0.5, actI);
  float up = max(cont, sst((cy - 0.02) / 0.13) * (1.0 - sst((cy - 0.5) / 0.16)));
  float amp = max(cont, sst((cy - 0.1) / 0.1) * (1.0 - sst((cy - 0.44) / 0.1)));
  if (up < 0.002) return;
  float sp = v > 0.5 && v < 1.5 ? 9.5 : v > 1.5 && v < 2.5 ? 12.0 : 7.6, w = tt * sp + aGait.x * 3.0;
  float s1 = sin(w), s2 = sin(w - 0.9), s3 = sin(w - 1.7);
  HPose b = poseGet();
  vec3 S = vec3(sd * rShX, rTop, rShZ), H;
  float tw = 0.45;
  if (v < 0.5) { H = S + vec3(sd * (0.2 + 0.07 * s1 * amp), 0.3 - 0.02 * abs(s1) * amp, 0.15); }                                     // freundlich: Unterarm schwingt am Ellbogen
  else { H = S + vec3(sd * (0.12 + 0.13 * s1 * amp), 0.5 - 0.04 * abs(s1) * amp, 0.1); tw = 0.3; }                                // begeistert: hoch über dem Kopf, ganzer Arm
  if (v < 1.5) armTo(sd, H, tw);
  else {
    // höflich (2): Oberarm hängt, Unterarm steht vor der Brust, die Hand pendelt durch Drehen im Oberarm; damenhaft (3): Ellbogen
    // etwas seitlich, Hand in Kinnhöhe, langsames Drehen. Positives uaT dreht den Unterarm zur Mitte, negatives nach außen
    vec4 F = v < 2.5 ? vec4(0.28, 0.25, 2.25, -0.15 + 0.22 * s1 * amp) : vec4(0.42, 0.5, 2.05, -0.4 + 0.16 * s1 * amp);
    if (sd < 0.0) { uaP.x = F.x; uaA.x = F.y; elF.x = F.z; uaT.x = F.w; } else { uaP.y = F.x; uaA.y = F.y; elF.y = F.z; uaT.y = F.w; }
  }
  float wr = (v > 1.5 ? 0.3 : 0.22) * s2 * amp - (v > 1.5 ? 0.25 : 0.1), fc = v > 1.5 && v < 2.5 ? 0.25 + 0.3 * (0.5 + 0.5 * s3) * amp : 0.06 + 0.06 * (0.5 + 0.5 * s3);
  if (sd < 0.0) { wrF.x = wr; fgC.x = fc; fgP.x = 0.0; } else { wrF.y = wr; fgC.y = fc; fgP.y = 0.0; }
  poseOver(b, up);
  // Körper: Gewicht aufs andere Bein, leicht zur Seite geneigt, der Oberkörper schwingt ein wenig mit, Kopf leicht schief und zum Gegenüber
  float big = v > 0.5 && v < 1.5 ? 1.0 : 0.0;
  pvO.x -= sd * 0.018 * up; pvR -= sd * 0.03 * up; spR += sd * (0.05 + 0.05 * big) * up; spY += sd * 0.04 * s3 * amp * (0.5 + big);
  nkR -= sd * 0.08 * up; nkP -= 0.05 * up + 0.025 * s3 * amp; nkY += sd * 0.06 * up;
  pvO.y += 0.012 * big * abs(s1) * amp;
  gSmile = clamp(gSmile + 0.6 * up, 0.0, 1.0);
}
void poseReset() {
  thP = thA = thY = knF = anF = uaP = uaA = uaT = elF = wrF = fgC = fgP = vec2(0.0);
  spP = spR = spY = nkP = nkY = nkR = pvP = pvR = pvY = sitK = chew = jawO = danceK = flareK = bounceV = walkC = walkA = runK = carryK = toolOn = legIKon = 0.0;
  pvO = vec3(0.0); toolO = toolX = toolY = toolZ = vec3(0.0);
}
void humanPose(float fem, float gs, float elder) {
  poseReset();
  // V87: fließender Wechsel zwischen zwei Handlungen. Die Stadt (serpentine.js, shownGait) zeigt die alte Handlung noch BL_H Sekunden
  // weiter und blendet sie dabei in eine ruhige Mittelhaltung aus (Stehen, oder Sitzen, wenn vorher und nachher gesessen wird);
  // dann kommt die neue Handlung aus dieser Mittelhaltung. aLive.z = -Beginn des Wechsels, aLive.w < 0 = Mittelhaltung im Sitzen.
  // Kein zweites humanPose: nur poseStand und ein paar Werte fürs Sitzen kommen dazu (kleiner Shader, siehe V36d)
  float blW = 1.0; HPose blN;
  if (aLive.z < -0.01 && gPlayer < 0.5) {
    float s = uTime + aLive.z;
    blW = sst((abs(s - ${BL_H.toFixed(3)}) - 0.04) / ${(BL_H - 0.04).toFixed(3)});
    if (blW < 0.999) {
      poseStand(fem, gs);
      if (aLive.w < 0.0) { sitK = 1.0; thP = vec2(1.5); knF = vec2(1.5); thA = vec2(0.04); thY = vec2(0.06); anF = vec2(0.1); pvO = vec3(0.0); pvR = 0.0; spR = 0.0; spP = 0.06; uaP = vec2(0.42); elF = vec2(0.95); uaT = vec2(0.5); }
      blN = poseGet(); poseReset();
    }
  }
  float walking = step(0.01, gG.z), amp = gG.z;
  float act = (1.0 - walking) * floor(gG.y + 0.001), actI = fract(gG.y); hAct = act;
  if (act > 98.5) return;
  float tt = uTime * (0.9 + 0.2 * fract(aGait.x * 3.7)) + aGait.x * 7.0;
  if (walking > 0.5) { poseWalk(gPh, amp, fem, gs); }
  else if (act > 19.5 && act < 23.5) {
    if (act < 21.5) poseFox(act - 20.0, fem);
    else if (act < 22.5) poseCharleston(fem, gs);
    else { poseStand(fem, gs); poseSway(fem); }
  } else if (act > 40.5 && act < 41.9) {
    poseStand(fem, gs);
    if (uMocapOn > 0.5) { mcSample(MC_IDLE, uTime / MC_IDLE.z + hh(aGait.x * 5.9), 0.0); mcApply(1.0, fem, 0.0); nkY *= 0.5; }
    poseHold(step(0.25, actI));
  } else if (act > 42.5 && act < 43.9) {
    // ---------- V33/V35: Alexander fliegt (nur der Spieler). actI = Tempo 0..1; die Neigung des ganzen Körpers kommt aus der Lage der Figur ----------
    float k = clamp(actI, 0.0, 1.0), br = gPlayer * uPl[5].y, bo = gPlayer * uPl[5].z, bob = sin(uTime * 1.4), br2 = sin(uTime * 0.9), ankH = mix(0.09, rAnk, hMH);
    // Schweben wie ein Herrscher über der Stadt: aufrecht, Brust heraus, Schultern zurück, Fäuste geballt ein wenig vom Körper;
    // Beine geschlossen, das linke Knie leicht angewinkelt, Fußspitzen gestreckt; ruhiger Atem
    thP = vec2(0.03, 0.2 + 0.04 * bob); knF = vec2(0.1, 0.42 + 0.05 * bob); thA = vec2(-0.025); thY = vec2(0.02); anF = vec2(-0.6, -0.7);
    uaP = vec2(-0.1 + 0.03 * br2); uaA = vec2(0.36); elF = vec2(0.3); uaT = vec2(0.4); fgC = vec2(1.22); wrF = vec2(0.12);
    spP = -0.1 - 0.015 * br2; nkP = -0.08 + 0.02 * bob; nkY = 0.22 * sin(uTime * 0.19); pvO.y = 0.012 * bob; pvR = 0.015 * sin(uTime * 0.7);
    // V47: schneller Flug: beide Arme gestreckt nach hinten, eng am Körper vorbei, die Hände offen und flach (keine Faust mehr voraus);
    // Beine geschlossen und gestreckt, Kopf gehoben in Flugrichtung; im Schnellflug (Shift) alles noch straffer, der Fahrtwind zerrt an den Gliedern
    if (k > 0.001) {
      float fl = 0.03 * k * sin(uTime * 21.0) * (0.4 + bo);
      uaP = mix(uaP, vec2(-0.32 - 0.12 * bo + fl, -0.32 - 0.12 * bo - fl), k); uaA = mix(uaA, vec2(0.16 - 0.05 * bo), k); elF = mix(elF, vec2(0.08), k);
      uaT = mix(uaT, vec2(0.9), k); fgC = mix(fgC, vec2(0.3), k); wrF = mix(wrF, vec2(-0.12), k);
      thP = mix(thP, vec2(-0.05 + fl, 0.05 + 0.12 * (1.0 - bo) - fl), k); knF = mix(knF, vec2(0.04, 0.24 * (1.0 - bo)), k); thA = mix(thA, vec2(-0.03), k); anF = mix(anF, vec2(-0.85), k);
      spP = mix(spP, -0.12, k); nkP = mix(nkP, -1.0, k); nkY *= 1.0 - k; pvO.y *= 1.0 - k;
    }
    // scharf abbremsen: aufrichten, Beine nach vorn, Arme ausgebreitet, Hände offen
    if (br > 0.001) {
      thP = mix(thP, vec2(0.75, 0.55), br); knF = mix(knF, vec2(0.7, 0.95), br); anF = mix(anF, vec2(0.0), br);
      uaP = mix(uaP, vec2(0.35), br); uaA = mix(uaA, vec2(1.05), br); elF = mix(elF, vec2(0.35), br); uaT = mix(uaT, vec2(-0.3), br); fgC = mix(fgC, vec2(0.15), br); spP = mix(spP, -0.18, br); nkP = mix(nkP, 0.1, br);
    }
#ifdef HUM_PLAYER
    // Abheben vom Boden: tief in die Knie, Fäuste nach hinten, Blick nach oben; dann explosiv gestreckt, die rechte Faust voraus
    float to = gPlayer * uPl[5].x;
    if (to > 0.001) {
      float cr = smoothstep(0.0, 0.2, to) * (1.0 - smoothstep(0.36, 0.5, to)), up = smoothstep(0.36, 0.52, to) * (1.0 - smoothstep(0.75, 1.0, to));
      HPose b = poseGet();
      pvO = vec3(0.0, -0.3, -0.06); pvP = 0.25; pvR = 0.0; pvY = 0.0;
      legsTo(vec3(-hHx - 0.05, ankH, 0.04), vec3(hHx + 0.05, ankH, -0.06));
      anF = vec2(knF.x - thP.x + pvP, knF.y - thP.y + pvP);
      spP = 0.35; spR = 0.0; spY = 0.0; nkP = -0.55; nkY = 0.0; nkR = 0.0;
      uaP = vec2(-0.45); uaA = vec2(0.22); elF = vec2(0.5); uaT = vec2(0.3); fgC = vec2(1.3); wrF = vec2(0.0);
      poseOver(b, cr);
      if (up > 0.001) {
        // V47: beim Hochschießen gehen beide Arme gestreckt nach hinten (keine Faust voraus)
        uaP = mix(uaP, vec2(-0.5), up); uaA = mix(uaA, vec2(0.18), up); elF = mix(elF, vec2(0.1), up); uaT = mix(uaT, vec2(0.9), up); fgC = mix(fgC, vec2(0.3), up);
        thP = mix(thP, vec2(-0.08, 0.1), up); knF = mix(knF, vec2(0.05, 0.25), up); anF = mix(anF, vec2(-0.9), up); spP = mix(spP, -0.1, up); nkP = mix(nkP, -0.35, up);
      }
    }
#endif
  } else if (act > 23.5 && act < 40.5) {
    // ---------- Arbeit und Steuer ----------
    poseStand(fem, gs); nkY *= 0.3;
    if (act < 24.5) {
      // Fegen: Besen schräg vor dem Körper, Kopf schwingt über den Boden
      float s = sin(tt * 1.9), s2 = cos(tt * 1.9);
      vec3 H = vec3(-0.06 + 0.3 * s, 0.02 + 0.03 * max(0.0, s2), 0.6 + 0.05 * s2), Tp = vec3(0.1, 1.12, 0.16 + 0.03 * s);
      toolAt(H, vec3(0.0, -1.31, 0.0), Tp - H, vec3(1.0, 0.0, 0.0));
      armTo(1.0, toolPt(vec3(0.0, -0.02, 0.0)), 0.3); armTo(-1.0, toolPt(vec3(0.0, -0.5, 0.0)), 0.5);
      spP = 0.16; spY = 0.12 * s; nkP = 0.32; nkY = 0.15 * s; knF += 0.12; fgC = vec2(1.2);
    } else if (act < 25.5) {
      // Hämmern: links festhalten, rechts ausholen und schlagen
      float cy = fract(tt * 1.1), up = smoothstep(0.05, 0.55, cy) * (1.0 - smoothstep(0.78, 0.86, cy));
      spP = 0.3; nkP = 0.28; knF += 0.08;
      uaP.y = 0.75; elF.y = 1.05; uaT.y = 0.6; uaA.y = 0.05; fgC.y = 1.0;
      uaP.x = mix(0.55, 1.45, up); elF.x = mix(0.7, 2.0, up); uaA.x = 0.18 + 0.3 * up; uaT.x = 0.35 - 0.5 * up; wrF.x = mix(0.2, 0.7, up); fgC.x = 1.3;
      spY = -0.06 * up; jawO = 0.15 * (1.0 - up);
    } else if (act < 26.5) {
      // Schaufeln: einstechen, heben, mit Schwung nach links werfen
      float cy = fract(tt / 3.2), dig = smoothstep(0.0, 0.25, cy) * (1.0 - smoothstep(0.3, 0.45, cy)), lift = smoothstep(0.3, 0.5, cy) * (1.0 - smoothstep(0.75, 0.95, cy)), thr = smoothstep(0.55, 0.72, cy) * (1.0 - smoothstep(0.78, 0.98, cy));
      vec3 B = mix(vec3(0.22, 0.12, 0.85), vec3(0.18, 0.08, 0.95), dig);
      B = mix(B, vec3(0.05, 0.75, 0.62), lift); B = mix(B, vec3(-0.55, 1.05, 0.5), thr);
      vec3 Tp = mix(vec3(-0.12, 0.88, 0.12), vec3(-0.08, 1.05, 0.1), lift); Tp = mix(Tp, vec3(0.2, 1.05, 0.12), thr);
      toolAt(B, vec3(0.0, -1.1, 0.0), Tp - B, mix(vec3(0.0, 1.0, 0.3), vec3(-0.6, 0.6, 0.2), thr));
      armTo(1.0, toolPt(vec3(0.0, 0.0, 0.0)), 0.4); armTo(-1.0, toolPt(vec3(0.0, -0.42, 0.0)), 0.6);
      spP = 0.42 * (1.0 - lift * 0.6) + 0.1 * dig; spY = 0.15 - 0.6 * thr; knF += 0.35 * (1.0 - lift * 0.5); pvO.y = -0.06 * (1.0 - lift); nkP = 0.25; fgC = vec2(1.25);
    } else if (act < 27.5) {
      // Kisten stapeln: bücken, heben, tragen, absetzen, zurück
      float cy = fract(tt / 6.0), pick = smoothstep(0.0, 0.12, cy) * (1.0 - smoothstep(0.18, 0.3, cy)), hold = smoothstep(0.16, 0.22, cy) * (1.0 - smoothstep(0.62, 0.66, cy)), put = smoothstep(0.45, 0.6, cy) * (1.0 - smoothstep(0.7, 0.85, cy));
      vec3 C = mix(vec3(-0.25, 0.2, 0.55), vec3(0.0, 1.0, 0.36), smoothstep(0.18, 0.35, cy));
      C = mix(C, vec3(0.42, 0.95, 0.42), smoothstep(0.42, 0.6, cy));
      float bend = max(pick, 1.0 - smoothstep(0.0, 0.3, cy)) * (1.0 - smoothstep(0.3, 0.4, cy)) + smoothstep(0.8, 0.95, cy) * 0.0;
      toolFrame(C, vec3(0.0, 1.0, 0.0), vec3(sin(0.6 * put), 0.0, cos(0.6 * put)));
      toolOn = hold;
      vec3 gR = toolPt(vec3(-0.25, -0.03, 0.0)), gL = toolPt(vec3(0.25, -0.03, 0.0));
      vec3 rR = vec3(-0.25, 0.8, 0.3), rL = vec3(0.25, 0.8, 0.3);
      float reach = smoothstep(0.0, 0.12, cy) * (1.0 - smoothstep(0.66, 0.75, cy));
      armTo(-1.0, mix(rR, gR, reach), 0.55); armTo(1.0, mix(rL, gL, reach), 0.55);
      spP = 0.75 * bend + 0.12 * put; knF += 0.6 * bend; pvO.y = -0.18 * bend; spY = 0.45 * put - 0.3 * pick; nkP = 0.2 + 0.2 * bend; fgC = vec2(1.0);
    } else if (act < 28.5) {
      // Notizen: Block in der Linken, Bleistift in der Rechten; ab und zu aufschauen
      float up = smoothstep(0.6, 0.75, fract(tt / 7.0)) * (1.0 - smoothstep(0.85, 0.98, fract(tt / 7.0))), wr = sin(tt * 9.0) * (1.0 - up);
      armTo(1.0, vec3(0.04, 1.12, 0.33), 0.9); armTo(-1.0, vec3(-0.02 + 0.03 * wr, 1.16 + 0.01 * sin(tt * 13.0), 0.35), 0.7);
      wrF = vec2(0.2 - 0.4 * up, 0.5); fgC = vec2(1.1, 0.9);
      nkP = 0.42 * (1.0 - up) - 0.05 * up; nkY = 0.2 * up * sin(tt * 0.3); spP = 0.05;
    } else if (act < 29.5) {
      // Fenster putzen: kreisend, mal hoch, mal tief
      float hgt = 1.25 + 0.3 * sin(tt * 0.31);
      vec3 Hd = vec3(-0.05 + 0.16 * cos(tt * 3.4), hgt + 0.13 * sin(tt * 3.4), 0.5);
      armTo(-1.0, Hd, 0.2); uaP.y = -0.12; uaA.y = 0.55; elF.y = 1.65; uaT.y = 1.5;
      nkP = 0.2 - 0.35 * (hgt - 1.25); nkY = -0.1 + 0.15 * cos(tt * 3.4); spY = 0.06 * cos(tt * 3.4); fgC = vec2(0.7, 0.3);
    } else if (act < 30.5) {
      // Schild malen: Pinselstriche auf und ab, die Linke hält den Farbtopf
      float st = sin(tt * 2.6);
      armTo(-1.0, vec3(-0.05 + 0.03 * sin(tt * 0.5), 1.55 + 0.22 * st, 0.48), 0.2);
      armTo(1.0, vec3(0.2, 0.98, 0.26), 0.4); wrF.x = 0.3 * st; fgC = vec2(1.2, 1.3);
      nkP = -0.25 - 0.2 * st; spP = -0.04;
    } else if (act < 31.5) {
      // Zeitung lesen: aufgeschlagen in beiden Händen, ab und zu umblättern
      float turn = smoothstep(0.86, 0.92, fract(tt / 14.0)) * (1.0 - smoothstep(0.94, 0.99, fract(tt / 14.0)));
      toolFrame(vec3(0.0, 1.24, 0.38), vec3(0.0, 1.0, -0.45), vec3(0.0, -0.3, 1.0));
      armTo(-1.0, toolPt(vec3(-0.27, -0.05, 0.0)), 0.8); armTo(1.0, toolPt(vec3(0.27 - 0.3 * turn, -0.05 + 0.1 * turn, 0.02)), 0.8);
      nkP = 0.32; nkY = 0.12 * sin(tt * 0.35); wrF = vec2(0.3); fgC = vec2(0.9);
      if (actI > 0.5) { poseSit(); spP += 0.05; }
    } else if (act < 32.5) {
      // Auto: sitzt, Füße an den Pedalen, Hände am Lenkrad
      poseSit(); thP = vec2(1.15); knF = vec2(0.9); anF = vec2(-0.1);
      poseWheel(vec4(${WHEEL.car.slice(0, 4).join(', ')}), ${WHEEL.car[4].toFixed(3)}, (actI * 2.0 - 1.0) * 1.7, tt, 1.0, 1.0);
      spP = -0.12;
    } else if (act < 33.5) {
      poseWheel(vec4(${WHEEL.ship.slice(0, 4).join(', ')}), ${WHEEL.ship[4].toFixed(3)}, (actI * 2.0 - 1.0) * 1.2, tt, 0.0, 0.0);
    } else if (act < 34.5) {
      poseSit(); thP = vec2(1.3); knF = vec2(1.2);
      poseWheel(vec4(${WHEEL.boat.slice(0, 4).join(', ')}), ${WHEEL.boat[4].toFixed(3)}, (actI * 2.0 - 1.0) * 1.5, tt, 1.0, 0.0);
    } else if (act < 35.5) {
      // Verkehrspolizist: ein Arm hält an, der andere winkt durch; alle paar Sekunden Seitenwechsel
      float ph2 = fract(tt / 9.0), sdw = step(0.5, ph2), wv = sin(tt * 4.5);
      float a = smoothstep(0.02, 0.1, fract(ph2 * 2.0)) * (1.0 - smoothstep(0.9, 0.98, fract(ph2 * 2.0)));
      if (sdw < 0.5) { uaA.x = 1.45 * a; uaP.x = 0.1; elF.x = 0.05; uaT.x = -1.2 * a; wrF.x = -1.0 * a; uaP.y = 1.2 * a; elF.y = (0.9 + 0.6 * wv) * a; uaA.y = 0.2; uaT.y = 0.6; nkY = -0.8 * a; }
      else { uaA.y = 1.45 * a; uaP.y = 0.1; elF.y = 0.05; uaT.y = -1.2 * a; wrF.y = -1.0 * a; uaP.x = 1.2 * a; elF.x = (0.9 + 0.6 * wv) * a; uaA.x = 0.2; uaT.x = 0.6; nkY = 0.8 * a; }
      fgC = vec2(0.05);
    } else if (act < 36.5) {
      // Portier: Hände auf dem Rücken, verbeugt sich und weist mit der Rechten zur Tür
      float cy = fract(tt / 11.0), bow = smoothstep(0.0, 0.08, cy) * (1.0 - smoothstep(0.18, 0.28, cy)), sh = smoothstep(0.2, 0.3, cy) * (1.0 - smoothstep(0.5, 0.6, cy));
      uaP = vec2(-0.3); uaA = vec2(0.1); uaT = vec2(1.5); elF = vec2(1.45);
      uaP.x = mix(uaP.x, 0.75, sh); uaA.x = mix(uaA.x, 0.9, sh); elF.x = mix(elF.x, 0.35, sh); uaT.x = mix(uaT.x, -0.6, sh); fgC.x = 0.1 * sh;
      spP = 0.35 * bow - 0.03; nkP = 0.2 * bow; nkY = -0.5 * sh;
    } else if (act < 37.5) {
      // Blumen anbieten: Korb am linken Arm, rechte Hand streckt einen Strauß hin
      float cy = fract(tt / 6.0), off = smoothstep(0.1, 0.25, cy) * (1.0 - smoothstep(0.6, 0.75, cy));
      uaP.y = 0.35; elF.y = 1.55; uaT.y = 0.9; fgC.y = 1.2;
      armTo(-1.0, mix(vec3(-0.18, 1.05, 0.3), vec3(-0.1, 1.25, 0.58), off), 0.3); fgC.x = 1.1;
      nkP = 0.05; spP = 0.05 * off;
    } else {
      // Schuhputzer, Schaufenster, Pause: an die Wand gelehnt, rauchend
      float cy = fract(tt / 8.0), k = smoothstep(0.0, 0.1, cy) * (1.0 - smoothstep(0.26, 0.38, cy));
      uaP.x = 0.3 + 0.6 * k; elF.x = 1.15 + 1.2 * k; uaA.x = 0.12; uaT.x = 0.5; fgC.x = 0.5; uaP.y = -0.2; uaT.y = 1.5; elF.y = 1.3;
      spP = -0.08; nkP = -0.08 * k; pvO.z = -0.05;
    }
  } else {
    poseStand(fem, gs);
    // V26: Stehen und Warten aus der Aufnahme (Gewicht verlagern, umsehen, Hände); Gesten und Reden legen sich darüber
    if (uMocapOn > 0.5 && act < 1.5) {
#ifdef HUM_PLAYER
      plStand();   // V47: Alexander steht ruhig und mächtig, kein Gewichtwechseln und Umsehen aus der Aufnahme
#else
      mcSample(MC_IDLE, uTime / MC_IDLE.z + hh(aGait.x * 5.9), step(0.5, hh(aGait.x * 2.9)));
#endif
      mcApply(1.0, fem, 0.0); nkY *= 0.8; fgC = vec2(0.45);
      // Kopf nicht hängen lassen (die Aufnahme schaut oft zu Boden); der Spieler schaut geradeaus
      spP = min(spP, 0.1); nkP = min(nkP, mix(0.14, 0.0, gPlayer) - spP - pvP);
    }
    float talk = act < 0.5 ? actI : (act > 6.5 && act < 7.5 ? step(0.5, actI) * 0.8 : 0.0);
    if (act < 1.5) {
      poseIdle((act < 0.5 ? 1.0 - smoothstep(0.02, 0.25, actI) : 0.55) * (1.0 - gPlayer), fem);   // V47: Alexander ohne Zappeln (Uhr, Kragen, Gähnen)
      if (act > 0.5) nkP += 0.17 * pow(max(0.0, sin(tt * 1.6)), 3.0);
      poseTalk(talk);
      elF += 0.04;
    } else {
      // die Handlungen von früher (u: Oberarm, f: Ellbogen, a: Abspreizen, hp: Kopf)
      float uR = 0.04, uL = 0.04, fR = -0.2, fL = -0.2, aR = 0.0, aL = 0.0, hp = 0.0;
      if (act > 43.5) {
        // V79: neue Handlungen. 44 anstoßen und trinken, 45 Tasse mit Untertasse, 46 mit Messer und Gabel essen (Sitz), 47 auf die
        // Taschenuhr sehen, 48 den Hut ziehen, 49 Zeitung lesen. Nachkommateil über 0,5: im Sitzen (44, 45)
        float cy = fract(tt / 8.0), k = smoothstep(0.42, 0.52, cy) * (1.0 - smoothstep(0.64, 0.76, cy)), ts = smoothstep(0.04, 0.14, cy) * (1.0 - smoothstep(0.26, 0.36, cy));
        sitK = step(0.5, actI) * step(act, 45.5);
        if (act < 44.5) { uR = -0.3 - 0.95 * ts - 0.5 * k; fR = -1.0 + 0.35 * ts - 1.3 * k; aR = 0.1 * ts; fL = -0.3; hp = -0.15 * k - 0.05 * ts; fgC.x = 0.9; }
        else if (act < 45.5) { uR = -0.35 - 0.5 * k; fR = -1.25 - 1.1 * k; uL = -0.3; fL = -1.35; hp = 0.06 - 0.16 * k; fgC = vec2(0.95, 0.5); }
        else if (act < 46.5) { float cut = 1.0 - smoothstep(0.34, 0.42, cy), sw = sin(tt * 9.0) * cut; sitK = 1.0; uR = -0.6 - 0.3 * k + 0.04 * sw; fR = -0.7 - 1.5 * k - 0.08 * sw; uL = -0.6; fL = -0.7; hp = 0.2 * cut - 0.05 * k; chew = step(0.66, cy); fgC = vec2(1.0); }
        else if (act < 47.5) { float w = ts + k; uL = -0.5 * w; fL = -0.25 - 1.5 * w; hp = 0.36 * w; nkY = 0.25 * w; fgC.y = 0.5; }
        else if (act < 48.5) { uR = -2.2 * ts; fR = -0.2 - 1.85 * ts; aR = 0.3 * ts; hp = 0.22 * smoothstep(0.14, 0.2, cy) * (1.0 - smoothstep(0.26, 0.34, cy)); fgC.x = 0.4 + 0.5 * ts; }
        else { uR = -0.32; uL = -0.32; fR = -1.3; fL = -1.3; aR = -0.06; aL = -0.06 + 0.1 * ts; hp = 0.3 + 0.04 * sin(tt * 0.4); nkY = 0.12 * sin(tt * 0.35); fgC = vec2(1.0); }
      }
      else if (act < 2.5) { float lg = max(0.0, sin(tt * 0.9)); hp = -0.08 - 0.16 * lg - 0.05 * abs(sin(tt * 12.0)) * lg; uR = -0.25; fR = -1.5; fL = -0.35; jawO = 0.6 * lg; spP = -0.05 * lg; }
      else if (act < 3.5) { uR = -0.02; fR = -0.28; fL = -0.3; }   // V80: Winken in poseWave (nach dem Umrechnen unten)
      else if (act < 4.5) { uR = -0.72; fR = -0.75 + 0.16 * sin(tt * 11.0); hp = 0.06; spP = 0.05; fgC.x = 1.0; }
      else if (act < 5.5) { float cy = fract(tt / 7.0), k = smoothstep(0.0, 0.12, cy) * (1.0 - smoothstep(0.32, 0.46, cy)); uR = -0.3 - 0.5 * k; fR = -1.0 - 1.3 * k; fL = -0.3; hp = -0.15 * k; fgC.x = 0.9; }
      else if (act < 6.5) { float cy = fract(tt / 9.0), k = smoothstep(0.15, 0.3, cy) * (1.0 - smoothstep(0.7, 0.85, cy)); uL = -1.45 * k; fL = -0.08; aL = 0.3 * k; nkY = 0.3 * k; fgC.y = 0.9; }
      else if (act < 7.5) { sitK = 1.0; uR = -0.42; uL = -0.42; fR = -0.95; fL = -0.95; }
      else if (act < 8.5) { uR = -1.0; uL = -1.0; fR = -0.8; fL = -0.8; aR = -0.1; aL = -0.1; hp = 0.15; spP = 0.12; }
      else if (act < 9.5) { float c = abs(sin(tt * 8.5)); sitK = step(0.75, actI); uR = -0.8; uL = -0.8; fR = -1.2; fL = -1.2; aR = -0.32 + 0.16 * c; aL = aR; fgC = vec2(0.0); }
      else if (act < 10.5) { float cy = fract(tt / 5.5), k = smoothstep(0.05, 0.2, cy) * (1.0 - smoothstep(0.32, 0.48, cy)); sitK = 1.0; uR = -0.62 - 0.3 * k; fR = -0.85 - 1.25 * k; uL = -0.6; fL = -0.9 + 0.08 * sin(tt * 5.0) * (1.0 - k); hp = 0.12 - 0.22 * k; spP = 0.08 * k; fgC = vec2(1.0); }
      else if (act < 11.5) { float cy = fract(tt / 8.0), k = smoothstep(0.0, 0.14, cy) * (1.0 - smoothstep(0.3, 0.44, cy)); sitK = 1.0; uR = -0.5 - 0.42 * k; fR = -0.9 - 1.3 * k; uL = -0.45; fL = -0.95; hp = -0.12 * k; fgC.x = 0.9; }
      else if (act < 12.5) { uR = -0.38; fR = -1.45; aR = 0.12; fL = -0.25; fgC.x = 0.2; }
      else if (act < 13.5) { float sh = sin(tt * 15.0); uR = -0.95 - 0.18 * sh; uL = -0.95 - 0.18 * sh; fR = -1.35 + 0.15 * sh; fL = -1.35 + 0.15 * sh; aR = -0.25; aL = -0.25; spR = 0.03 * sh; fgC = vec2(1.1); }
      else if (act < 14.5) { float pr = sin(tt * 9.0), pl = sin(tt * 7.3 + 1.0); sitK = 1.0; uR = -0.78; uL = -0.78; fR = -0.72 + 0.1 * pr; fL = -0.72 + 0.1 * pl; aR = -0.08 + 0.12 * sin(tt * 0.8); aL = -0.08 - 0.12 * sin(tt * 0.8); hp = 0.08 + 0.05 * sin(tt * 1.7); spY = 0.05 * sin(tt * 0.8); fgC = vec2(0.3 + 0.3 * abs(pr), 0.3 + 0.3 * abs(pl)); }
      else if (act < 15.5) { float cy = fract(tt / 9.0), k = smoothstep(0.0, 0.1, cy) * (1.0 - smoothstep(0.26, 0.38, cy)); uR = -0.3 - 0.6 * k; fR = -1.15 - 1.2 * k; aR = 0.12; uL = 0.08; fL = -0.35; aL = 0.06; hp = -0.08 * k; fgC.x = 0.5; }
      else if ((act > 16.5 && act < 17.5) || (act > 18.5 && act < 19.5)) { float cy = fract(tt / 9.0), up = smoothstep(0.02, 0.12, cy) * (1.0 - smoothstep(0.2, 0.32, cy)), bite = smoothstep(0.12, 0.15, cy) * (1.0 - smoothstep(0.17, 0.21, cy));
        sitK = step(18.5, act); uR = mix(-0.38, -0.82, up); fR = mix(-1.28, -2.3, up); aR = 0.06 + 0.1 * up; uL = sitK > 0.5 ? -0.55 : 0.04; fL = sitK > 0.5 ? -0.95 : -0.32; hp = 0.08 * up + 0.12 * bite; chew = step(0.17, cy) * (1.0 - smoothstep(0.52, 0.58, cy)); jawO = bite; fgC.x = 1.0; }
      else if (act > 17.5 && act < 18.5) { float cyc = floor(tt / 10.0), u = fract(tt / 10.0), giver = abs(step(0.5, actI) - step(0.5, mod(cyc, 2.0)));
        float reach = giver > 0.5 ? smoothstep(0.02, 0.16, u) * (1.0 - smoothstep(0.3, 0.42, u)) : smoothstep(0.1, 0.24, u) * (1.0 - smoothstep(0.3, 0.42, u));
        float eat = (1.0 - giver) * smoothstep(0.5, 0.58, u) * (1.0 - smoothstep(0.64, 0.74, u)), holdK = giver > 0.5 ? 1.0 - smoothstep(0.3, 0.4, u) : smoothstep(0.3, 0.4, u);
        uR = mix(mix(-0.05, -0.38, holdK), -1.2, reach); fR = mix(mix(-0.25, -1.28, holdK), -0.12, reach);
        uR = mix(uR, -0.82, eat); fR = mix(fR, -2.3, eat); aR = 0.04 + 0.1 * eat - 0.06 * reach;
        hp = 0.06 * reach + 0.12 * eat; uL = 0.04; fL = -0.3; chew = (1.0 - giver) * step(0.62, u) * (1.0 - smoothstep(0.88, 0.95, u)); spP = 0.06 * reach; fgC.x = 0.9 - 0.6 * reach; }
      else if (act < 16.5) { float cy = fract(tt / 12.0), k = smoothstep(0.05, 0.15, cy) * (1.0 - smoothstep(0.45, 0.55, cy)); uL = -0.1 - 0.5 * k; fL = -0.3 - 1.2 * k; aL = -0.18 * k; hp = 0.32 * k; }
      if (talk > 0.0) { float tk = talk * (0.5 + 0.5 * sin(uTime * 1.3 + aGait.x * 5.0)), tf = talk * (0.5 + 0.5 * sin(uTime * 1.9 + aGait.x * 3.0)); uL -= tk * 0.35; uR -= tk * 0.08; fL -= tf * 1.1; fR -= tf * 0.4; jawO = talk * 0.5 * (0.5 + 0.5 * sin(uTime * 11.0 + aGait.x * 9.0)); }
      uaP = -vec2(uR, uL); elF = -vec2(fR, fL); uaA = vec2(aR, aL); uaT = vec2(0.1 + 0.4 * sitK); nkP += hp;
      // V80: Leben in den Handlungen: die Arme stehen nie ganz still (Atmen, kleines Nachgeben der Ellbogen), Finger spielen
      { float lf = uTime * 0.8 + aGait.x * 5.0; uaP += 0.025 * vec2(sin(lf), sin(lf * 1.13 + 1.7)); elF += 0.04 * vec2(sin(lf * 1.31 + 0.4), sin(lf * 0.93 + 2.1));
        uaA += 0.015 * sin(uTime * 1.5 + aGait.x); wrF += 0.06 * vec2(sin(lf * 0.71 + 2.0), sin(lf * 0.83)); nkR += 0.03 * sin(lf * 0.51); }
      if (sitK > 0.5) { poseSit(); spP += 0.06; }
      if (act > 2.5 && act < 3.5) poseWave(tt, actI, fem);
    }
  }
  if (blW < 0.999) poseOver(blN, blW);   // V87: aus der Mittelhaltung (oder in sie hinein)
  // Blick: wer die Kamera bemerkt, dreht den Kopf (und ein wenig die Schultern) zu ihr; manche grüßen im Vorbeigehen
  {
    vec3 hd = camB - vec3(0.0, rHeadC, rHeadZ + 0.026); float dist = length(hd);
    float yaw = atan(hd.x, hd.z), pit = atan(hd.y, length(hd.xz));
    float want = step(hh(aGait.x * 3.3), 0.78) * smoothstep(0.15, 0.45, 0.5 + 0.5 * sin(uTime * (0.23 + 0.1 * hh(aGait.x)) + aGait.x * 9.0));
    float busy = max(danceK, step(23.5, act) * (1.0 - step(31.5, act)) * 0.7) + step(31.5, act) * step(act, 34.5) * 0.6;
    lookK = want * smoothstep(8.0, 4.0, dist) * smoothstep(2.2, 1.5, abs(yaw)) * (1.0 - busy) * (1.0 - step(98.5, act)) * (1.0 - gPlayer);
    float hy = clamp(yaw, -1.15, 1.15);
    spY += 0.22 * hy * lookK; nkY = mix(nkY, hy * 0.97 - (pvY + spY), lookK); nkP = mix(nkP, -pit * 0.8 - (spP + pvP) + 0.03, lookK * 0.85);
    lookY = clamp(yaw - hy * 0.97, -0.6, 0.6) * lookK; lookP = clamp(pit - pit * 0.8, -0.4, 0.4) * lookK;
    // Gruß im Vorbeigehen: Hand an die Hutkrempe (Männer) oder ein Nicken
    float greet = walking * (1.0 - runK) * (1.0 - carryK) * lookK * smoothstep(3.4, 2.2, dist) * step(hh(aGait.x * 9.1), 0.4);
    if (greet > 0.001) {
      if (fem < 0.5) { uaP.x = mix(uaP.x, 2.45, greet); elF.x = mix(elF.x, 2.3, greet); uaA.x = mix(uaA.x, 0.35, greet); uaT.x = mix(uaT.x, 0.5, greet); fgC.x = mix(fgC.x, 0.2, greet); }
      nkP += 0.14 * greet * (0.5 + 0.5 * sin(uTime * 3.0));
    }
    // V24: Kopf zu Vorübergehenden oder zum Gesprächspartner drehen (Ziel und Zeitpunkt aus aLive), lächeln beim Grüßen und Tanzen
    float tk = gTurn * (1.0 - lookK) * (1.0 - danceK) * (1.0 - 0.7 * busy);
    spY += 0.22 * tk; nkY += 0.78 * tk;
    gSmile = clamp(gSmile + 0.7 * greet + 0.45 * danceK + 0.25 * lookK * step(hh(aGait.x * 2.9), 0.5), 0.0, 1.0);
  }
  // Ältere: gebeugt; gemächliche Leute lassen den Kopf etwas hängen
  spP += elder * (0.1 + 0.05 * walking); nkP += elder * 0.08 + step(0.33, gs) * (1.0 - step(0.66, gs)) * 0.06 * walking;
}
// ---------- V35: Alexanders eigene Bewegungen über der Grundhaltung (nur die Spielerfigur) ----------
// uPl[1] Luft (Gewicht, Steigen -1..1, langer Sturz, kurz vor dem Aufprall), uPl[2] Landung (Zeit seit Aufprall, Heldenlandung, Federn),
// uPl[3] Telekinese (Gewicht, schwer, Wurf 0..1, Zugriff 0..1), uPl[4] Richtung zum Gehaltenen im Körperraum + Anstrengung,
// uPl[5] Flug (Abheben 0..1, Bremsen, Schnellflug, breiter Stand), uPl[6] Fahrtwind im Sturz,
// V59: Energieschub (energy.js) im Telekinese-Block: uPl[7] (an, rechte Hand, linke Hand, Aufladen), uPl[6].yzw (Ausfallschritt, Drehung, beidhändig)
#ifdef HUM_PLAYER
void playerPose(float fem) {
  float ankH = mix(0.09, rAnk, hMH), hx = hHx;
  vec3 aHR = vec3(0.0), aHL = vec3(0.0); vec2 aW = vec2(0.0), aTw = vec2(0.3);   // V112: Griffe der Hände (gemeinsamer Schluss)
  // ---------- Sprung und Sturz ----------
  float airW = uPl[1].x;
  if (airW > 0.001) {
    HPose b = poseGet();
    float rise = smoothstep(-0.15, 0.5, uPl[1].y), fall = uPl[1].z, prep = uPl[1].w, fl = uPl[6].x;
    pvO = vec3(0.0); pvP = 0.0; pvR = 0.0; pvY = 0.0; spR = 0.0; spY = 0.0; nkY = 0.0; nkR = 0.0; thY = vec2(0.04); thA = vec2(0.03); wrF = vec2(0.0); fgP = vec2(0.0); uaT = vec2(0.25);
    // abwärts: die Beine strecken sich dem Boden entgegen, die Arme gehen zur Seite
    thP = vec2(0.32, 0.12); knF = vec2(0.5, 0.32); anF = vec2(-0.3);
    uaP = vec2(0.3, 0.42); uaA = vec2(0.62, 0.55); elF = vec2(0.45, 0.6); fgC = vec2(0.6); spP = 0.06; nkP = 0.12;
    // aufwärts: führendes Knie hoch, das andere Bein bleibt zurück, die Arme schwingen mit nach oben
    thP = mix(thP, vec2(1.05, 0.12), rise); knF = mix(knF, vec2(1.45, 0.75), rise); anF = mix(anF, vec2(-0.45, -0.6), rise);
    uaP = mix(uaP, vec2(0.95, 0.55), rise); uaA = mix(uaA, vec2(0.28), rise); elF = mix(elF, vec2(1.0, 0.8), rise); fgC = mix(fgC, vec2(0.85), rise); spP = mix(spP, 0.1, rise); nkP = mix(nkP, -0.12, rise);
    // langer Sturz: er fällt, wie er es will: rechtes Bein gestreckt, linkes Knie angezogen, Fäuste schräg nach unten, Blick zum Boden; der Fahrtwind zerrt
    if (fall > 0.001) {
      float f1 = sin(uTime * 23.0) * fl, f2 = sin(uTime * 19.0 + 1.3) * fl;
      thP = mix(thP, vec2(0.08 + 0.04 * f1, 0.95), fall); knF = mix(knF, vec2(0.12, 1.55), fall); anF = mix(anF, vec2(-0.55, -0.35), fall); thA = mix(thA, vec2(0.06, 0.02), fall);
      uaP = mix(uaP, vec2(-0.2 + 0.06 * f1), fall); uaA = mix(uaA, vec2(0.8 + 0.07 * f2), fall); elF = mix(elF, vec2(0.3), fall); uaT = mix(uaT, vec2(0.35), fall); fgC = mix(fgC, vec2(1.28), fall);
      spP = mix(spP, 0.04, fall); nkP = mix(nkP, 0.42, fall);
    }
    // kurz vor dem Aufprall: Knie hoch, die rechte Faust holt aus
    if (prep > 0.001) {
      thP = mix(thP, vec2(0.45, 0.85), prep); knF = mix(knF, vec2(1.0, 1.25), prep); anF = mix(anF, vec2(-0.6, -0.2), prep);
      uaP.x = mix(uaP.x, -0.55, prep); uaA.x = mix(uaA.x, 0.35, prep); elF.x = mix(elF.x, 1.7, prep); uaT.x = mix(uaT.x, 0.3, prep); fgC.x = mix(fgC.x, 1.3, prep);
      uaP.y = mix(uaP.y, -0.4, prep); uaA.y = mix(uaA.y, 1.0, prep); elF.y = mix(elF.y, 0.2, prep); fgC.y = mix(fgC.y, 0.2, prep);
      spP = mix(spP, 0.28, prep); nkP = mix(nkP, 0.3, prep);
    }
    poseOver(b, airW);
  }
  // ---------- Heldenlandung: rechtes Knie am Boden, linker Fuß vorn, rechte Faust auf dem Pflaster, linker Arm weit nach hinten; Blick erst nach unten, dann hinauf ----------
  float hero = uPl[2].y;
  if (hero > 0.001) {
    HPose b = poseGet();
    float t = uPl[2].x, sq = 1.0 + 0.1 * exp(-t * 8.0) * sin(min(t * 16.0, 3.14159));
    pvO = vec3(0.03, -0.47 * sq, -0.04); pvP = 0.32; pvR = 0.05; pvY = 0.22;
    legsTo(vec3(-hx - 0.03, ankH + 0.05, -0.44), vec3(hx + 0.12, ankH, 0.4));
    anF = vec2(-1.1, knF.y - thP.y + pvP); thY = vec2(0.05, -0.05);
    spP = 0.55 + 0.3 * (sq - 1.0); spR = -0.04; spY = -0.16;
    float lu = smoothstep(0.3, 0.85, t);
    nkP = mix(0.3, -0.62, lu); nkY = 0.12 * lu; nkR = 0.0; jawO = 0.0;
    armTo(-1.0, toTorso(vec3(-0.2, 0.12, 0.36)), 0.5); fgC.x = 1.3; wrF.x = 0.25;
    uaP.y = -0.8; uaA.y = 0.85; elF.y = 0.22; uaT.y = 0.15; fgC.y = 0.12; wrF.y = -0.2; fgP = vec2(0.0);
    poseOver(b, hero);
  }
  // kleine Landung: in die Knie federn
  float dip = uPl[2].z;
  if (dip > 0.001) { pvO.y -= 0.1 * dip; knF += vec2(0.32, 0.28) * dip; thP += vec2(0.18, 0.15) * dip; anF += vec2(0.12) * dip; spP += 0.1 * dip; nkP -= 0.05 * dip; uaA += 0.12 * dip; }
  // ---------- Telekinese ----------
  float tkW = uPl[3].x;
  if (tkW > 0.001) {
    HPose b = poseGet();
    vec3 d = uPl[4].xyz; d.z = max(d.z, -0.15); d = normalize(d + vec3(0.0, 0.0, 1e-4));
    float heavy = uPl[3].y, thr = uPl[3].z, grab = uPl[3].w, eff = uPl[4].w, brace = uPl[5].w;
    // V59: Energieschub: je Hand -1 an der Hüfte, 0 ausgeholt, 1 gestoßen; ext = wie weit er sich hineinlegt
    float pm = uPl[7].x, two = uPl[6].w, hR = uPl[7].y, hL = uPl[7].z, ch = uPl[7].w, ext = max(max(hR, hL), 0.0) * pm;
    float yaw = atan(d.x, d.z), pit = asin(clamp(d.y, -1.0, 1.0));
    float tr = eff * (sin(uTime * 31.0) + 0.6 * sin(uTime * 47.0 + 1.0));   // Zittern vor Anstrengung
    // im Stand: fester, breiter Stand, bei Schwerem tiefer
    if (brace > 0.001) {
      HPose b2 = poseGet();
      float sx = uPl[6].y;   // V59: Ausfallschritt, der Fuß gegenüber der stoßenden Hand vorn
      pvO = vec3(0.0, -0.05 - 0.05 * heavy - pm * (0.03 + 0.05 * two + 0.04 * ch), 0.07 * ext); pvP = 0.04 + 0.08 * ext; pvR = 0.0; pvY = 0.18 * (1.0 - pm);
      legsTo(mix(vec3(-hx - 0.1, ankH, -0.18), vec3(-hx - 0.08, ankH, 0.02 + 0.3 * sx), pm), mix(vec3(hx + 0.09, ankH, 0.2), vec3(hx + 0.08, ankH, 0.02 - 0.3 * sx), pm));
      anF = vec2(knF.x - thP.x + pvP, knF.y - thP.y + pvP); thY = vec2(0.1, 0.1 * pm);
      poseOver(b2, brace);
    }
    // Oberkörper und Kopf zum Gehaltenen
    spY = clamp(yaw * 0.35, -0.5, 0.5) - pvY * brace + pm * uPl[6].z; spP = mix(spP, 0.05 + 0.1 * heavy, 0.8) + pm * (0.1 * ext - 0.05 * two * (1.0 - ext)); spR = 0.0;
    nkY = clamp(yaw - spY - pvY, -1.1, 1.1); nkP = clamp(-pit * 0.8 - spP - pvP, -0.8, 0.6); nkR = 0.0;
    // Zugriff: die Hand stößt nach vorn und spreizt sich; Wurf: weit ausholen, dann mit der ganzen Schulter nach vorn
    float g1 = clamp(grab, 0.0, 1.0), reach = mix(0.3, 0.58, smoothstep(0.0, 0.35, g1)) + 0.08 * sin(3.14159 * smoothstep(0.25, 0.9, g1));
    float wu = smoothstep(0.0, 0.35, thr) * (1.0 - smoothstep(0.38, 0.5, thr)), st = smoothstep(0.38, 0.5, thr) * (1.0 - smoothstep(0.72, 1.0, thr));
    spY += -0.45 * wu + 0.3 * st;
    vec3 S = fromTorso(vec3(-rShX, rTop, rShZ)), Hr = S + d * reach + vec3(0.004, 0.006, 0.0) * tr;
    Hr = mix(Hr, fromTorso(vec3(-0.34, rTop + 0.22, -0.2)), wu); Hr = mix(Hr, S + d * 0.7, st);
    fgC.x = mix(mix(1.3, 0.02, smoothstep(0.05, 0.3, g1)) + 0.05 * tr, 1.3, wu); fgP.x = 0.0; wrF.x = mix(-0.45, 0.2, wu);
    // linke Hand: bei Leichtem zwei Finger an die Schläfe, bei Schwerem (Wagen, Menschen) beide Hände zum Ziel
    vec3 Sl = fromTorso(vec3(rShX, rTop, rShZ));
    vec3 Hl = mix(vec3(0.15, rHeadC - 0.01, rHeadZ + 0.1), toTorso(Sl + normalize(d + vec3(0.2, -0.06, 0.0)) * (reach - 0.04) + vec3(-0.004, 0.006, 0.0) * tr), heavy);
    fgP.y = 1.0 - heavy; fgC.y = mix(0.9, 0.1 + 0.06 * tr, heavy); wrF.y = mix(0.2, -0.4, heavy);
    // V59: Energieschub: ausgeholt an der Schulter (beidhändig: Hände an der rechten Hüfte, als hielten sie eine Kugel), gestoßen die
    // offene Handfläche zum Ziel, die andere Hand zieht zur Hüfte zurück
    if (pm > 0.5) {
      vec3 Wr = mix(fromTorso(vec3(-0.27, rTop - 0.1, -0.14)), fromTorso(vec3(-0.2, rWaist + 0.1, 0.13)), two);
      vec3 Wl = mix(fromTorso(vec3(0.27, rTop - 0.1, -0.14)), fromTorso(vec3(-0.1, rWaist + 0.27, 0.15)), two);
      vec3 Fr = S + d * 0.64 + vec3(0.09 * two, 0.0, 0.0), Fl = Sl + d * 0.64 - vec3(0.09 * two, 0.0, 0.0);
      Hr = (hR < 0.0 ? mix(Wr, fromTorso(vec3(-0.24, rWaist + 0.02, -0.06)), -hR) : mix(Wr, Fr, hR)) + vec3(0.004, 0.006, 0.0) * tr;
      Hl = toTorso((hL < 0.0 ? mix(Wl, fromTorso(vec3(0.24, rWaist + 0.02, -0.06)), -hL) : mix(Wl, Fl, hL)) + vec3(-0.004, 0.006, 0.0) * tr);
      vec2 hv = vec2(hR, hL), ho = clamp(hv, 0.0, 1.0);
      fgC = mix(mix(vec2(mix(0.85, 0.5, two)), vec2(0.03), ho), vec2(1.15), clamp(-hv, 0.0, 1.0)); wrF = mix(vec2(0.15 * (1.0 - two)), vec2(-0.6), ho); fgP = vec2(0.0);
    }
    // V112: die Arme setzt der gemeinsame Schluss unten (eine Stelle für alle Griffe, hält den Shader klein)
    aHR = toTorso(Hr); aHL = Hl; aTw = vec2(mix(0.2 + 0.3 * heavy, 0.3, pm), mix(mix(0.9, 0.3, heavy), 0.3, pm)); aW = vec2(tkW);
    jawO = 0.0;
    poseOver(b, tkW);
  }
  // ---------- V112: Einsteigen und Aussteigen, ruhige Gesten im Stand ----------
  // uPl[8]/uPl[9] Ziel der rechten/linken Hand im Körperraum + Gewicht, uPl[10] (Ducken, Sitzen mit Füßen auf dem Trittbrett,
  // Beine anheben, Schritt: + rechtes / − linkes Bein), uPl[11] Mitte der Füße im Körperraum (Sohle) + Blick über die Schulter
  vec4 bq = uPl[10];
  if (bq.y > 0.001) {
    // vom Stehen ins Sitzen und zurück: das Becken sinkt mit der Figur auf den Sitz, die Füße bleiben, wo sie stehen
    HPose b = poseGet();
    vec3 fc = uPl[11].xyz;
    pvO = vec3(0.0); pvP = 0.0; pvR = 0.0; pvY = 0.0; spR = 0.0; spY = 0.0; spP = 0.08; thY = vec2(0.06);
    legsTo(vec3(fc.x - hx - 0.03, fc.y + ankH, fc.z), vec3(fc.x + hx + 0.03, fc.y + ankH, fc.z));
    anF = knF - thP;
    uaP = vec2(0.42); uaA = vec2(0.06); elF = vec2(0.95); uaT = vec2(0.5); wrF = vec2(0.0); fgC = vec2(0.5); fgP = vec2(0.0);
    poseOver(b, bq.y);
    sitK = max(sitK, step(0.6, bq.y));
  }
  if (bq.z > 0.001) { thP += vec2(0.55 * bq.z); knF += vec2(0.5 * bq.z); anF -= vec2(0.25 * bq.z); }   // über die Schwelle
  if (abs(bq.w) > 0.001) { vec2 m = bq.w > 0.0 ? vec2(bq.w, 0.0) : vec2(0.0, -bq.w); thP += 0.8 * m; knF += 1.15 * m; anF -= 0.3 * m; }
  if (bq.x > 0.001) { spP += 0.36 * bq.x; nkP += 0.24 * bq.x; }   // Kopf einziehen unter dem Dach
  spY += 0.22 * uPl[11].w; nkY += 0.62 * uPl[11].w;
  vec2 hw = vec2(uPl[8].w, uPl[9].w);
  if (hw.x + hw.y > 0.001) { aHR = toTorso(uPl[8].xyz); aHL = toTorso(uPl[9].xyz); aTw = vec2(0.35); aW = hw; fgC = mix(fgC, vec2(0.85), hw); wrF = mix(wrF, vec2(0.0), hw); fgP = mix(fgP, vec2(0.0), hw); }
  // gemeinsamer Schluss: Hände an ihre Ziele (Oberkörperraum), je Arm gewichtet
  if (aW.x + aW.y > 0.001) {
    vec2 u0 = uaP, a0 = uaA, t0 = uaT, e0 = elF;
    if (aW.x > 0.001) armTo(-1.0, aHR, aTw.x);
    if (aW.y > 0.001) armTo(1.0, aHL, aTw.y);
    uaP = mix(u0, uaP, aW); uaA = mix(a0, uaA, aW); uaT = mix(t0, uaT, aW); elF = mix(e0, elF, aW);
  }
}
#endif
// Drehung eines Arms (Oberarm-Winkel gewichtet)
vec3 armRot(vec3 v, float sd, float ap, float aa, float at, float w) { return rX(rZ(rY(v, -sd * at * w), sd * aa * w), -ap * w); }
// Pose auf einen Punkt (und seine Normale) anwenden; L Glied, piv Drehpunkthöhe, sk Schwungart, sw Gewicht, op Variante
void humanRig(inout vec3 p, inout vec3 n, float L, float piv, float fem, float sk, float sw, float op) {
  float hipY = hHip, hx = hHx, kneeY = rKnee, waistY = rWaist;
  float headC = rHeadC, neckY = rNeck;
  bool tool = L > 8.5, leg = (L > 0.5 && L < 2.5) || (L > 4.5 && L < 6.5), arm = !tool && ((L > 2.5 && L < 4.5) || L > 6.5);
  float rgt = (L < 1.5 || (L > 2.5 && L < 3.5) || (L > 4.5 && L < 5.5) || (L > 6.5 && L < 7.5)) ? 1.0 : 0.0;
  float sd = rgt > 0.5 ? -1.0 : 1.0;
  bool rigid = op > 30.5;   // Requisiten bleiben starr an ihrem Glied
  if (tool) {
    // Werkzeug mit zwei Händen: liegt im Körperraum, folgt dem Oberkörper
    p = toolO + toolX * p.x + toolY * p.y + toolZ * p.z; n = toolX * n.x + toolY * n.y + toolZ * n.z;
  } else if (leg) {
    float pivY = piv > 0.1 ? piv : hipY, kY = mix(pivY * 0.52, rKnee, hMH), ank = rAnk;
    vec3 hj = vec3(sd * hx, pivY, 0.0);
    float k = rgt > 0.5 ? knF.x : knF.y;
    if (L > 4.5 && p.y < ank + 0.05) { vec3 aj = vec3(sd * hx, ank, 0.0); float a = rgt > 0.5 ? anF.x : anF.y; float wA = smoothstep(ank + 0.05, ank - 0.01, p.y); p = mix(p, aj + rX(p - aj, -a), wA); n = mix(n, rX(n, -a), wA); }
    // Knie weich: Ober- und Unterschenkel teilen sich die Beugung am Gelenk
    float wk = rigid ? (L > 4.5 ? 1.0 : 0.0) : smoothstep(kY + 0.045, kY - 0.045, p.y);
    if (wk > 0.0) { vec3 kj = vec3(sd * hx, kY, 0.006); p = kj + rX(p - kj, k * wk); n = rX(n, k * wk); }
    float tp = rgt > 0.5 ? thP.x : thP.y, ta = rgt > 0.5 ? thA.x : thA.y, ty = rgt > 0.5 ? thY.x : thY.y;
    // oben an der Hüfte folgt der Stoff halb dem Becken
    float wh = rigid ? 1.0 : 1.0 - 0.35 * smoothstep(hipY - 0.08, hipY + 0.03, p.y) * (1.0 - sitK);
    p = hj + rX(rZ(rY(p - hj, sd * ty * wh), sd * ta * wh), -tp * wh); n = rX(rZ(rY(n, sd * ty * wh), sd * ta * wh), -tp * wh);
  } else if (arm) {
    float shX = sd * rShX, top = piv, elY = top - (rTop - rElY), wrY = top - (rTop - rWrY);
    vec3 wj = vec3(sd * rWrX, wrY, rWrZ);
    float isHand = (!rigid && p.y < wrY + 0.004 && aSoft.x < 6.5 && (aSoft.x < 1.5 || aSoft.x > 5.5)) ? 1.0 : 0.0;
    // V32: MakeHuman-Hände: jeder Finger beugt sich in seinen drei Gelenken (Vorwärtskinematik, vom Endglied zum Grundgelenk).
    // fgC 0,35 = entspannt (so ist die Hand gebaut), größer = Greifen bis zur Faust, kleiner = gestreckte Finger
    float hc = -op;
    if (hMH > 0.5 && hc > 32767.5) {
      float c = rgt > 0.5 ? fgC.x : fgC.y, fi = floor(hc / 32768.0 + 1e-4), r = hc - fi * 32768.0;
      float q1 = floor(r / 1024.0 + 1e-4); r -= q1 * 1024.0; float q2 = floor(r / 32.0 + 1e-4), q3 = r - q2 * 32.0;
      vec3 w = vec3(q1, q2, q3) / 31.0;
      // kleiner Finger und Ringfinger etwas mehr, je Figur und Hand ein wenig anders, leichtes Spiel der Finger beim Gehen
      float k = clamp((c - 0.35) / 0.9, -0.42, 1.15);
      float life = 0.05 * sin(uTime * 0.9 + aGait.x * 5.0 + fi * 1.3 + sd) + 0.04 * (hh(aGait.x * 3.3 + fi + sd) - 0.5);
      k += life * (1.0 - clamp(k, 0.0, 1.0));
      // Zeigen: Zeigefinger gestreckt, Daumen halb, die übrigen zur Faust
      float pt = rgt > 0.5 ? fgP.x : fgP.y;
      if (pt > 0.001) k = mix(k, fi > 1.5 && fi < 2.5 ? -0.3 : fi < 1.5 ? 0.6 : 1.05, clamp(pt, 0.0, 1.0));
      vec3 C = fi < 1.5 ? vec3(0.35, 0.8, 0.8) : vec3(1.05, 1.45, 0.9) * (1.0 + 0.07 * (fi - 3.0));
      vec3 th = C * k * w;
      vec3 J1, J2, J3, A1, A2, A3; handJ(fi, hFem, J1, J2, J3, A1, A2, A3);
      vec3 dy = vec3(0.0, top - rTop, 0.0), q = vec3(-sd * p.x, p.y, p.z) - dy, qn = vec3(-sd * n.x, n.y, n.z);
      q = J3 + rotA(q - J3, A3, th.z); qn = rotA(qn, A3, th.z);
      q = J2 + rotA(q - J2, A2, th.y); qn = rotA(qn, A2, th.y);
      q = J1 + rotA(q - J1, A1, th.x); qn = rotA(qn, A1, th.x);
      q += dy; p = vec3(-sd * q.x, q.y, q.z); n = vec3(-sd * qn.x, qn.y, qn.z);
    }
    // gebaute Figuren: Finger krümmen sich zur Handfläche (Daumen bleibt), Handgelenk beugt
    else if (hMH < 0.5 && isHand > 0.5 && p.y < wrY - rKn1 + 0.014 && p.z < wj.z + 0.036) {
      float c = rgt > 0.5 ? fgC.x : fgC.y, xk = sd * (rWrX - 0.001);
      // Mittelglieder, dann Grundgelenke
      vec2 k2 = vec2(xk - sd * 0.006, wrY - rKn2);
      float w2 = smoothstep(k2.y + 0.004, k2.y - 0.006, p.y);
      vec3 q = vec3(p.x - k2.x, p.y - k2.y, 0.0); q = rZ(q, -sd * c * 0.9 * w2); p = vec3(k2.x + q.x, k2.y + q.y, p.z); n = rZ(n, -sd * c * 0.9 * w2);
      vec2 k1 = vec2(xk, wrY - rKn1);
      float w1 = smoothstep(wrY - rKn1 + 0.011, wrY - rKn1 - 0.004, position.y);
      q = vec3(p.x - k1.x, p.y - k1.y, 0.0); q = rZ(q, -sd * c * w1); p = vec3(k1.x + q.x, k1.y + q.y, p.z); n = rZ(n, -sd * c * w1);
    }
    float wfx = rgt > 0.5 ? wrF.x : wrF.y;
    if ((isHand > 0.5 || (rigid && L > 6.5 && op > 50.5)) && abs(wfx) > 0.001) { float ww = rigid ? 1.0 : smoothstep(wrY + 0.004, wrY - 0.02, p.y); p = wj + rX(p - wj, -wfx * ww); n = rX(n, -wfx * ww); }
    // Ellbogen weich
    float e = rgt > 0.5 ? elF.x : elF.y;
    float we = rigid ? (L > 6.5 ? 1.0 : 0.0) : smoothstep(elY + 0.05, elY - 0.04, p.y);
    if (we > 0.0) { vec3 ej = vec3(sd * rElX, elY, rElZ); p = ej + rX(p - ej, -e * we); n = rX(n, -e * we); }
    // Schulter: oben am Arm nur zum Teil mitgedreht, damit die Schulter rund bleibt
    vec3 sj = vec3(shX, top, rShZ);
    float ap = rgt > 0.5 ? uaP.x : uaP.y, aa = rgt > 0.5 ? uaA.x : uaA.y, at = rgt > 0.5 ? uaT.x : uaT.y;
    float nearTop = 1.0 - smoothstep(top + 0.01, top - 0.13, p.y), inner = 1.0 - smoothstep(abs(shX) - 0.07, abs(shX) - 0.01, abs(p.x));
    float ws = rigid ? 1.0 : 1.0 - 0.45 * nearTop * (0.45 + 0.55 * inner);
    p = sj + armRot(p - sj, sd, ap, aa, at, ws); n = armRot(n, sd, ap, aa, at, ws);
  } else {
    // Rumpf an der Schulter: Achsel und Schulterkappe gehen ein Stück mit dem Arm
    float ax = abs(p.x), sdT = sign(p.x + 1e-4), top = rTop, shXa = rShX;
    float wt = 0.3 * smoothstep(shXa - 0.085, shXa - 0.01, ax) * smoothstep(top - 0.16, top - 0.06, p.y) * (1.0 - smoothstep(top + 0.05, top + 0.1, p.y)) * (1.0 - step(30.5, op));
    if (wt > 0.001 && (sk < 1.5 || sk > 4.5)) {
      float ap = sdT < 0.0 ? uaP.x : uaP.y, aa = sdT < 0.0 ? uaA.x : uaA.y, at = sdT < 0.0 ? uaT.x : uaT.y;
      ap = clamp(ap, -0.8, 1.6); aa = clamp(aa, -0.4, 1.2); at = clamp(at, -0.8, 0.8);
      vec3 sj = vec3(sdT * shXa, top, rShZ); p = sj + armRot(p - sj, sdT, ap, aa, at, wt); n = armRot(n, sdT, ap, aa, at, wt);
    }
    if ((sk > 1.5 && sk < 4.5) && p.y < hipY + 0.04) {
      // Rock, Fransen und Mantelschoß gehen mit den Beinen; im Sitzen knicken sie an Hüfte und Knie ab
      float f = sitK > 0.5 ? smoothstep(hipY + 0.04, hipY - 0.1, p.y) : sw * (sk > 3.5 ? 0.45 : 0.6);
      if (f > 0.001) {
        vec3 q[2]; vec3 qn[2];
        for (int i = 0; i < 2; i++) {
          float r = float(i), s2 = r > 0.5 ? 1.0 : -1.0, tp = r > 0.5 ? thP.y : thP.x, ta = r > 0.5 ? thA.y : thA.x, k = r > 0.5 ? knF.y : knF.x;
          vec3 hj = vec3(s2 * hx, hipY, 0.0), kj = vec3(s2 * hx, kneeY, 0.0), a = p, an = n;
          if (a.y < kneeY + 0.03) { float kw = smoothstep(kneeY + 0.03, kneeY - 0.05, a.y); a = mix(a, kj + rX(a - kj, k), kw); an = mix(an, rX(an, k), kw); }
          q[i] = hj + rX(rZ(a - hj, s2 * ta * 0.7), -tp); qn[i] = rX(an, -tp);
        }
        float wl = smoothstep(-0.12, 0.12, p.x); vec3 pq = mix(q[0], q[1], wl), nq = mix(qn[0], qn[1], wl);
        p = mix(p, pq, f); n = normalize(mix(n, nq, f));
        // Mantel vorne: der Schoß legt sich über das vordere Bein statt es durchstoßen zu lassen
        if (sk > 3.5 && sitK < 0.5) p.z = mix(p.z, max(p.z, max(q[0].z, q[1].z) + 0.01), smoothstep(-0.02, 0.06, p.z) * min(1.0, sw * 1.6));
      }
    }
    // Kopf am Hals
    // V33: Kinn, Unterlippe und Kieferwinkel liegen am MakeHuman-Kopf auf Höhe des Halsgelenks (Kinn 1,559 m, Hals 1,558 m).
    // Nach der Höhe allein gingen sie nur halb mit dem Kopf mit und das Gesicht verzog sich bei jedem Nicken und Umsehen.
    // Was vorn vor dem Hals liegt, zählt deshalb ganz zum Kopf; nur Kehle und Nacken dehnen sich.
    float hFront = smoothstep(0.045, 0.11, p.z - rNeckZ) * smoothstep(neckY - 0.035, neckY - 0.01, p.y);
    if (p.y + 0.08 * hFront > neckY - 0.04) {
      vec3 nj = vec3(0.0, neckY, rNeckZ); float w = smoothstep(neckY - 0.04, neckY + 0.05, p.y + 0.08 * hFront);
      vec3 hp = nj + rY(rX(rZ(p - nj, -nkR), nkP), nkY);
      p = mix(p, hp, w); n = mix(n, rY(rX(rZ(n, -nkR), nkP), nkY), w);
    }
  }
  // Oberkörper an der Taille; Arme und Werkzeuge hängen am Oberkörper
  {
    float w = (arm || tool) ? 1.0 : (leg || sk > 1.5 && sk < 4.5 && p.y < hipY ? 0.0 : smoothstep(waistY - 0.12, waistY + 0.14, p.y));
    if (w > 0.0) { vec3 wj = vec3(0.0, waistY, 0.0); p = mix(p, wj + rY(rX(rZ(p - wj, -spR), spP), spY), w); n = mix(n, rY(rX(rZ(n, -spR), spP), spY), w); }
  }
  // Becken: alles
  { vec3 pj = vec3(0.0, hipY, 0.0); p = pj + rY(rX(rZ(p - pj, pvR), pvP), pvY) + pvO; n = rY(rX(rZ(n, pvR), pvP), pvY); }
}
// Kopfform je Person: Nase, Kinn, Kiefer, Wangen, Stirn, Ohren, Lippen; dazu Statur (Bauch, Brust, Hüfte)
void humanShape(inout vec3 p, float L, float fem, float fid, float op) {
  float seed = aGait.x * 1.37 + fid * 0.173;
  float beauty = clamp(mix(hh(seed * 5.1) * 2.0 - 1.0, fract(fid * 0.618034) * 2.0 - 1.0, 0.7) * 1.15, -1.0, 1.0);   // >0 ebenmäßig, <0 markant bis hässlich; passt zum gemalten Gesicht
  float ext = mix(1.35, 0.45, s01(beauty * 0.5 + 0.5));
  float nS = (hh(seed + 1.1) * 2.0 - 1.0) * ext, nL = (hh(seed + 2.3) * 2.0 - 1.0) * ext, nW = (hh(seed + 3.7) * 2.0 - 1.0) * ext, nH = max(0.0, hh(seed + 4.9) * 2.0 - 1.0 - 0.2 * beauty) * ext * 1.3;
  float jw = (hh(seed + 6.1) * 2.0 - 1.0) * ext, ch = (hh(seed + 7.3) * 2.0 - 1.0) * ext, chL = (hh(seed + 8.9) * 2.0 - 1.0) * ext;
  float fat = (hh(seed + 10.7) * 2.0 - 1.0) * ext, brw = (hh(seed + 11.3) * 2.0 - 1.0) * ext * (1.0 - 0.6 * fem), lip = (hh(seed + 12.9) * 2.0 - 1.0) * ext + 0.4 * fem;
  float ear = max(0.0, hh(seed + 14.1) * 2.0 - 1.0 - 0.3 * beauty) * ext, fh = (hh(seed + 15.7) * 2.0 - 1.0) * ext, asy = (hh(seed + 16.3) * 2.0 - 1.0) * (1.0 - s01(beauty)) * 0.6;
  float hw = (hh(seed + 17.9) * 2.0 - 1.0) * 0.6 * ext, hl = (hh(seed + 19.1) * 2.0 - 1.0) * 0.6 * ext, eyS = (hh(seed + 20.3) * 2.0 - 1.0) * ext;
  float headC = rHeadC, neckY = rNeck;
  bool torsoish = L < 0.5;
  if (torsoish && p.y > neckY + 0.02) {
    // ganzer Kopf samt Haar und Hut: Breite und Länge
    vec3 q = p - vec3(0.0, headC, rHeadZ);
    float wHead = smoothstep(neckY + 0.02, neckY + 0.07, p.y);
    q.x *= 1.0 + 0.045 * hw * wHead; q.y *= 1.0 + 0.04 * hl * wHead * step(q.y, 0.0) + 0.02 * hl * wHead * step(0.0, q.y);
    float skin = step(abs(aSoft.x - 1.0), 0.1) * (1.0 - step(0.5, op));
    if (skin > 0.5) {
      float ax = abs(q.x), fr = smoothstep(0.0, 0.05, q.z);
      float noseY = fNoseY, mouthY = fMouthY, chinY = fChinY, eyeY = fEyeY;
      float gN = exp(-pow(q.x / 0.013, 2.0) - pow((q.y - noseY + 0.004) / 0.019, 2.0)) * fr;
      q.z += (0.0045 * nS + 0.0015 * nL) * gN;                                                  // Nasengröße
      q.y -= 0.0045 * nL * exp(-pow(q.x / 0.012, 2.0) - pow((q.y - noseY + 0.01) / 0.01, 2.0)) * fr;          // Nasenspitze tiefer
      q.x *= 1.0 + 0.22 * nW * exp(-pow((ax - 0.012) / 0.008, 2.0) - pow((q.y - noseY + 0.006) / 0.008, 2.0)) * fr;   // Nasenflügel
      q.z += 0.0035 * nH * exp(-pow(q.x / 0.006, 2.0) - pow((q.y - eyeY + 0.022) / 0.009, 2.0)) * fr;       // Höcker
      q.x += 0.0025 * asy * gN;                                                                  // schiefe Nase
      float low = smoothstep(-0.03, -0.095, q.y);
      q.x *= 1.0 + 0.075 * jw * low * smoothstep(0.02, 0.06, ax);                                // Kiefer breit oder schmal
      q.z += 0.008 * ch * exp(-pow(q.x / 0.022, 2.0) - pow((q.y - chinY - 0.006) / 0.016, 2.0)) * fr;   // Kinn vor oder fliehend
      q.y -= 0.007 * chL * smoothstep(mouthY - 0.012, chinY - 0.01, q.y) * fr;                   // Kinn lang oder kurz
      q.x *= 1.0 + 0.07 * fat * exp(-pow((ax - 0.05) / 0.025, 2.0) - pow((q.y - mouthY - 0.008) / 0.03, 2.0)); // Wangen voll oder hohl
      q.z += 0.004 * fat * exp(-pow((ax - 0.04) / 0.02, 2.0) - pow((q.y - mouthY - 0.012) / 0.022, 2.0)) * fr;
      q.z += 0.003 * brw * exp(-pow((ax - 0.03) / 0.02, 2.0) - pow((q.y - eyeY - 0.022) / 0.008, 2.0)) * fr;   // Brauenwulst
      q.z += 0.0022 * lip * exp(-pow(q.x / 0.02, 2.0) - pow((q.y - mouthY) / 0.008, 2.0)) * fr;              // Lippen voll oder schmal
      q.z -= 0.006 * max(0.0, fh) * smoothstep(eyeY + 0.03, 0.09, q.y) * fr;                      // fliehende Stirn (V79: nie vorgewölbt, das stach durch anliegendes Haar)
      q.x += sign(q.x) * 0.0025 * eyS * exp(-pow((ax - 0.031) / 0.014, 2.0) - pow((q.y - eyeY) / 0.012, 2.0)) * fr;   // Augenabstand
      q.y += 0.002 * asy * sign(q.x) * exp(-pow((ax - 0.031) / 0.014, 2.0) - pow((q.y - eyeY) / 0.012, 2.0));         // ungleiche Augen
      // Ohren stehen ab
      float earW = smoothstep(0.066, 0.08, ax) * exp(-pow((q.z + 0.012) / 0.025, 2.0) - pow(q.y / 0.03, 2.0));
      q.x += sign(q.x) * 0.012 * ear * earW * smoothstep(0.07, 0.085, ax); q.z += 0.006 * ear * earW;
      // Doppelkinn bei Fülligen
      q.z += 0.008 * max(0.0, fat) * exp(-pow(q.x / 0.035, 2.0) - pow((q.y - chinY + 0.012) / 0.014, 2.0)) * step(0.0, q.z);
    }
    p = q + vec3(0.0, headC, rHeadZ);
  }
  // Statur: Bauch bei Männern, schmalere Taille bei Damen
  if (torsoish && op < 0.5 && p.y > 0.75 && p.y < neckY) {
    float belly = (1.0 - fem) * max(0.0, hh(seed + 21.7) * 2.6 - 1.4) * (0.6 + 0.4 * (1.0 - s01(beauty)));
    float front = smoothstep(-0.02, 0.1, p.z);
    p.z += 0.075 * belly * exp(-pow((p.y - 1.02) / 0.13, 2.0)) * front * smoothstep(0.2, 0.0, abs(p.x));
    p.x *= 1.0 + 0.08 * belly * exp(-pow((p.y - 1.0) / 0.16, 2.0));
  }
}
`;
export const HUM_VS_RIG = `
  float hFemV = step(32.0, mod(aGait.w, 64.0)), hGs = fract(sin(aGait.x * 91.7) * 437.5);
  hFem = hFemV; hMH = step(1.5, aMH.w); rigSet(hFemV, hMH);
  gPlayer = step(0.5, aLive.z); gPh = gPlayer > 0.5 ? aLive.y : uTime * aGait.y + aGait.x; gSmile = clamp(abs(aLive.w) - 1.0, 0.0, 1.0) + 0.22 * hh(aGait.x * 5.3);
  gTurn = gPlayer > 0.5 ? 0.0 : aLive.x * smoothstep(aLive.y, aLive.y + 0.6, uTime) * (1.0 - smoothstep(aLive.y + 2.6, aLive.y + 3.3, uTime));
  float hHairI = mod(floor(aGait.w / 320.0), 6.0), hElder = step(3.5, hHairI) * step(hHairI, 4.5);
  // Kamera im Körperraum der Figur
  {
    #ifdef USE_INSTANCING
      mat4 hIM = modelMatrix * instanceMatrix;
    #else
      mat4 hIM = modelMatrix;
    #endif
    vec3 dC = cameraPosition - hIM[3].xyz;
    camB = vec3(dot(dC, hIM[0].xyz) / dot(hIM[0].xyz, hIM[0].xyz), dot(dC, hIM[1].xyz) / dot(hIM[1].xyz, hIM[1].xyz), dot(dC, hIM[2].xyz) / dot(hIM[2].xyz, hIM[2].xyz));
  }
  // V35: der Spieler blendet weich von seiner vorigen Haltung (uPl[0]: Handlung, Tempo, Gewicht, Schrittphase) in die jetzige.
  // V36: nur im eigenen Shader der Spielerfigur (HUM_PLAYER). Die Schleife hat einen veränderlichen Anfang, damit der
  // Windows-Shader-Übersetzer (ANGLE/Direct3D) sie nicht ausrollt und humanPose nicht doppelt einbaut; sonst dauert das
  // Übersetzen am PC minutenlang und der Start bleibt bei "Menschen der Stadt werden eingekleidet" stehen.
#ifdef HUM_PLAYER
  // V36d: kein zweiter humanPose-Durchlauf mehr zum Überblenden. Selbst als Schleife war der Shader für den
  // Windows-Treiber (ANGLE/Direct3D, AMD) zu groß: das Übersetzen dauerte so lange, dass Chrome die Grafik
  // zurücksetzte (webglcontextlost). Alexanders eigene Bewegungen (playerPose) blenden über uPl weiterhin weich.
  // V37: weicher Übergang Gehen/Laufen/Stehen über die Aufnahmekanäle (uPl[0] = vorige Handlung, Tempo, Gewicht, Schrittphase);
  // die vorige Aufnahme wird hier einmal gelesen, mcApply mischt sie ein. Kein zweites humanPose.
  pW = 0.0;
  if (uMocapOn > 0.5 && uPl[0].z > 0.001) {
    float pAmp = uPl[0].y, pAct = floor(uPl[0].x + 0.001);
    if (pAmp > 0.01) {
      float pRun = step(0.7, pAmp), pc = fract(uPl[0].w / 6.2832), pm = step(0.5, hh(aGait.x * 6.1));
      mcPrev(pRun > 0.5 ? MC_RUN : (hFemV > 0.5 ? MC_WALKF : MC_WALKM), pm > 0.5 ? pc + 0.5 : pc, pm, pRun > 0.5 ? mix(2.3, 2.0, hFemV) : mix(1.366, 1.164, hFemV));
      pW = uPl[0].z;
    } else if (pAct < 1.5) {
      plPrevStand();   // V47: voriger Stand ist Alexanders ruhiger Stand
      pW = uPl[0].z;
    } else if (pAct > 40.5 && pAct < 41.9) {
      mcPrev(MC_IDLE, uTime / MC_IDLE.z + hh(aGait.x * 5.9), 0.0, -1.0);
      pW = uPl[0].z;
    }
  }
  gG = aGait; humanPose(hFemV, hGs, hElder);
  playerPose(hFemV);
#else
  gG = aGait; humanPose(hFemV, hGs, hElder);
#endif
  float hSk = mod(aSoft.z, 16.0), hSw = aSoft.y;
  vec3 hP = position, hN = objectNormal;
  // Breite der Figur gilt nicht für den Kopf: Kopf und Hals behalten ihre Form
  #ifdef USE_INSTANCING
  {
    float sx = length(instanceMatrix[0].xyz), sy = length(instanceMatrix[1].xyz), sz = length(instanceMatrix[2].xyz);
    float hc = rHeadC, wq = smoothstep(hc - 0.2, hc - 0.13, hP.y) * step(aLimb.x, 0.5);
    hP.x = mix(hP.x, hP.x * sy / max(sx, 1e-3), wq); hP.z = mix(hP.z, (hP.z - rHeadZ) * sy / max(sz, 1e-3) + rHeadZ, wq);
  }
  #endif
  if (gPlayer < 0.5) humanShape(hP, aLimb.x, hFemV, mod(aGait.w, 64.0), aOpt);
  // V24: Lidschlag, Blick, Lächeln (am MakeHuman-Kopf drehen sich die Augäpfel, die Wimpern gehen mit dem Lid)
  vBlink = step(fract(uTime * 0.21 + hh(aGait.x) * 7.0), 0.022) + step(abs(fract(uTime * 0.21 + hh(aGait.x) * 7.0) - 0.06), 0.012);
  { float sac = floor(uTime * 0.7 + hh(aGait.x * 2.0) * 5.0); vec2 idle = (vec2(hh(sac + aGait.x), hh(sac * 1.3 + aGait.x * 2.0)) - 0.5) * vec2(0.5, 0.25);
    vGaze = mix(idle, vec2(lookY, lookP), lookK); vGaze.x += 0.5 * gTurn * (1.0 - lookK); }
  if (hMH > 0.5 && aLimb.x < 0.5) {
    float tkv = floor(aMH.z + 0.5);
    if (tkv > 3.5 && tkv < 4.5) {
      vec3 ec = vec3(sign(hP.x) * fEyeX, rHeadC + fEyeY, fEyeZ), d = rY(rX(hP - ec, -clamp(vGaze.y, -0.4, 0.4) * 0.6), clamp(vGaze.x, -0.6, 0.6) * 0.75);
      hP = ec + d; hN = rY(rX(hN, -clamp(vGaze.y, -0.4, 0.4) * 0.6), clamp(vGaze.x, -0.6, 0.6) * 0.75);
    } else if (tkv > 4.5 && tkv < 5.5) {
      float dy = hP.y - rHeadC - fEyeY;
      if (dy > -0.002 && dy < 0.012 && hP.z > fEyeZ && abs(abs(hP.x) - fEyeX) < 0.02) hP.y -= clamp(vBlink, 0.0, 1.0) * (0.004 + 0.6 * dy);
    } else if (tkv > 2.5 && tkv < 3.5 && gPlayer > 0.5) {
      // V32: Spieler: ordentlich zurückgekämmt, mit Pomade; über der Stirn eine kleine, glatte Welle, Scheitel links
      vec3 d = hP - vec3(0.0, rHeadC, rHeadZ); float up = smoothstep(0.02, 0.08, d.y), fr = smoothstep(0.0, 0.08, d.z);
      float side = smoothstep(0.035, -0.01, d.x);   // rechts vom Scheitel liegt das Haar etwas voller
      hP = vec3(0.0, rHeadC, rHeadZ) + d * (1.0 + 0.015 * up); hP.y += 0.003 * up * fr * side; hP.z += 0.0015 * up * fr * side;
    } else if (abs(aSoft.x - 1.0) < 0.1 && aOpt < 0.5 && gSmile > 0.01) {
      vec3 q = hP - vec3(0.0, rHeadC + fMouthY, 0.0); float ax = abs(q.x);
      float wc = exp(-pow((ax - fMouthW) / 0.011, 2.0) - pow(q.y / 0.011, 2.0)) * step(fMouthZ - 0.045, hP.z);
      float wk = exp(-pow((ax - fMouthW - 0.014) / 0.016, 2.0) - pow((q.y - 0.024) / 0.014, 2.0)) * step(fMouthZ - 0.06, hP.z);
      hP.y += gSmile * (0.0034 * wc + 0.002 * wk); hP.x += sign(q.x) * gSmile * 0.0016 * wc; hP.z += gSmile * 0.0014 * wk;
    }
  }
  // V24: Stoff staucht sich in gebeugten Ellbogen, Knien und (im Sitzen) in der Leiste
  vFold = 0.0;
  { float L = aLimb.x;
    if ((L > 2.5 && L < 4.5) || L > 6.5) { float e = (L < 3.5 || (L > 6.5 && L < 7.5)) ? elF.x : elF.y; vFold = exp(-pow((hP.y - rElY) / 0.07, 2.0)) * clamp(e / 1.6, 0.0, 1.0); }
    else if (L > 0.5) { float k = (L < 1.5 || (L > 4.5 && L < 5.5)) ? knF.x : knF.y; vFold = exp(-pow((hP.y - rKnee) / 0.08, 2.0)) * clamp(k / 1.4, 0.0, 1.0) + sitK * 0.8 * exp(-pow((hP.y - hHip + 0.05) / 0.08, 2.0)); }
    else vFold = sitK * 0.6 * exp(-pow((hP.y - hHip) / 0.06, 2.0)); }
  // Atmen: Brustkorb hebt sich
  if (aLimb.x < 0.5 && aOpt < 0.5) hP.xz *= 1.0 + 0.014 * sin(uTime * (1.4 + 0.4 * hGs + 1.2 * runK) + aGait.x) * smoothstep(1.0, 1.25, hP.y) * (1.0 - smoothstep(1.38, 1.46, hP.y)) * (1.0 - step(98.5, hAct)) * (1.0 + runK);
  // Kiefer: kauen, reden, lachen, gähnen
  { float hc = rHeadC, yh = hP.y - hc; float jw = smoothstep(-0.135, -0.1, yh) * (1.0 - smoothstep(-0.064, -0.054, yh)) * step(0.011 + rHeadZ, hP.z) * step(aLimb.x, 0.5) * (1.0 - step(0.5, aOpt));
    hP.y -= jw * (chew * 0.006 * (0.5 + 0.5 * sin(uTime * 13.0)) + jawO * 0.005); }
  // Haar unter dem Hut zusammendrücken; Glatze oben bei manchen älteren Herren
  if (hSk > 0.5 && hSk < 1.5) {
    float hm = floor(aSoft.z / 16.0), want = mod(floor(aGait.w / 7680.0), 3.0), hc = rHeadC;
    float on = step(7.5, hm) + mod(floor(hm / pow(2.0, want)), 2.0);
    if (on > 0.5) { vec3 c = vec3(0.0, hc, rHeadZ); vec3 d = hP - c; float up = smoothstep(-0.01, 0.05, d.y); hP = c + d * mix(1.0, 0.8, up); hSw *= 0.3; }
    else {
      float bald = (1.0 - hFemV) * step(0.55, hh(aGait.x * 4.4 + 0.3) + hElder * 0.35);
      vec3 d = hP - vec3(0.0, hc, rHeadZ);
      float crown = smoothstep(0.03, 0.07, d.y + d.z * 0.4) * bald * (1.0 - hMH);
      hP = vec3(0.0, hc, rHeadZ) + d * mix(1.0, 0.86, crown);
    }
  }
  // MakeHuman: Ecken an Schulter und Hüfte gehören zu Rumpf und Glied (Gewicht aMH.w - 2): beide Lagen rechnen und mischen
  if (hMH > 0.5 && aLimb.x > 0.5 && aMH.w - 2.0 < 0.995) {
    vec3 bP = hP, bN = hN; humanRig(bP, bN, 0.0, 0.0, hFemV, hSk, hSw, aOpt);
    humanRig(hP, hN, aLimb.x, aLimb.y, hFemV, hSk, hSw, aOpt);
    hP = mix(bP, hP, aMH.w - 2.0); hN = mix(bN, hN, aMH.w - 2.0);
  } else humanRig(hP, hN, aLimb.x, aLimb.y, hFemV, hSk, hSw, aOpt);
  // Nachschwingen: Haare, Röcke, Fransen, Ketten. Wind kommt aus der Welt in den Körper
  if (hSk > 0.5 && hSw > 0.001 && hAct < 98.5) {
    vec3 wW = vec3(uWind.x, 0.0, uWind.y) * uWind.z;
    #ifdef USE_INSTANCING
      mat3 im = mat3(instanceMatrix); wW = transpose(im) * wW / max(0.01, dot(im[0], im[0]));
    #endif
    float wv = hSw * hSw;
    float ph = gPh;
    float wk = step(0.01, aGait.z) * (1.0 + 1.5 * runK);
    // V88: Stoff und Haar im Fahrtwind. air = Luft gegen den Körper (Wind minus eigene Bewegung, im Körperraum, m/s): der Stoff
    // legt sich mit dem Luftstrom und flattert quer dazu, schneller und weiter, je stärker es zieht (Flug, Sturz, Sturm).
    // Alexander bekommt beides von player-model.js (uPlW[0] Luft, uPlW[1] Nachschwingen beim Anfahren, Bremsen, Drehen)
#ifdef HUM_PLAYER
    vec3 air = uPlW[0].xyz + wW * uWind.w * 0.5, lag = uPlW[1].xyz;
#else
    vec3 air = wW * (1.0 + uWind.w * 0.5) - vec3(0.0, 0.0, 1.3 * wk), lag = vec3(0.0);
#endif
    float aS = length(air), str = min(aS / 6.0, 4.0);
    vec3 aD = air / max(aS, 0.01), aP = normalize(vec3(-aD.z, 0.0, aD.x) + vec3(1e-4, 0.0, 0.0));
    float fq = uTime * (4.0 + 6.0 * min(str, 2.5)) + position.y * 23.0 + position.x * 11.0 + aGait.x * 3.0, fl = sin(fq) + 0.5 * sin(fq * 1.73 + 1.3);
    float kg = hSk < 1.5 ? 1.0 : hSk < 2.5 ? 1.5 : hSk < 3.5 ? 1.2 : hSk < 4.5 ? 1.3 : hSk < 5.5 ? 0.5 : 1.0;
    vec3 o = (aD * (0.018 + 0.005 * fl) * str + aP * 0.007 * fl * str + vec3(0.0, 0.003 * fl * str, 0.0) + lag) * wv * kg;
    if (hSk < 1.5) {
      o += vec3(-pvO.x * 0.9 - nkY * 0.012, -0.007 * bounceV * (wk * walkA + danceK * 1.5), -0.006 * wk * walkA - 0.004 * spP) * hSw;
      vec2 rd = normalize(hP.xz + vec2(0.0001)); o.xz += rd * 0.022 * flareK * hSw * (0.6 + 0.4 * sin(uTime * 3.1 + aGait.x));
    } else if (hSk < 2.5) {
      o.x += wv * 0.03 * sin(ph - 1.2) * wk * walkA + wv * 0.015 * sin(uTime * 3.0 + aGait.x) * danceK;
      o.y += -0.01 * bounceV * danceK * wv;
      vec2 rd = normalize(hP.xz + vec2(0.0001)); o.xz += rd * wv * 0.07 * flareK * (0.7 + 0.3 * sin(uTime * 2.0 + aGait.x));
    } else if (hSk < 3.5) {
      float e = wk * walkA + danceK * 2.2;
      o += vec3(0.035 * sin(ph * 2.0 - 1.4 + position.y * 9.0) * e + 0.02 * sin(uTime * 4.0 * danceK + position.x * 20.0) * danceK, -0.02 * bounceV * danceK, 0.02 * sin(ph - 1.0) * wk * walkA) * hSw;
      vec2 rd = normalize(hP.xz + vec2(0.0001)); o.xz += rd * 0.06 * flareK * hSw;
    } else if (hSk < 4.5) {
      o.x += wv * 0.012 * sin(ph - 1.2) * wk * walkA; o.z -= wv * (0.012 + 0.03 * runK) * wk * walkA;
    } else if (hSk < 5.5) {
      o.z += hSw * (0.012 * sin(ph * 2.0 - 1.0) * wk * walkA + 0.02 * bounceV * danceK + 0.02 * max(0.0, spP));
      o.y += hSw * 0.006 * bounceV * danceK;
    }
    hP += o;
  }
  objectNormal = normalize(hN);
  vLook = vec4(hh(aGait.x * 1.37 + mod(aGait.w, 64.0) * 0.173), 0.0, 0.0, 0.0);
`;
export const HUM_VS_POS = `
        transformed = hP;
        // Varianten (Hut, Frisur, Krawatte) einer Figur: die übrigen fallen in einen Punkt zusammen
        float act = hAct, walking = step(0.01, aGait.z), actI = fract(aGait.y), tt = uTime * (0.9 + 0.2 * fract(aGait.x * 3.7)) + aGait.x * 7.0;
        // V24: Brille nur, wenn das Gesicht eine hat (FACE_SPECS: gleiche Regel wie im Gesichteratlas)
        if (aOpt > 70.5 && aOpt < 72.5) { float fidv = mod(mod(aGait.w, 7680.0), 64.0); if (hFem > 0.5 || mod(fidv * 7.0, 13.0) > 1.5) transformed = vec3(0.0); }
        else if (aOpt > 40.5 && aOpt < 49.5) {
          float pv = aOpt - 40.0, show = 0.0;
          if (pv < 1.5) show = (abs(act - 5.0) < 0.5 || abs(act - 11.0) < 0.5 || abs(act - 44.0) < 0.5) ? 1.0 : 0.0;
          else if (pv < 4.5) {
            float seg = pv - 1.0, bites = 0.0, holds = 0.0;
            if ((act > 16.5 && act < 17.5) || (act > 18.5 && act < 19.5)) { bites = mod(floor(tt / 9.0), 4.0) + step(0.165, fract(tt / 9.0)); holds = 1.0; }
            else if (act > 17.5 && act < 18.5) { float cyc = floor(tt / 10.0), u = fract(tt / 10.0), giver = abs(step(0.5, actI) - step(0.5, mod(cyc, 2.0))); bites = mod(cyc, 4.0) + step(0.6, u); holds = giver > 0.5 ? 1.0 - step(0.31, u) : step(0.31, u); }
            show = holds * (1.0 - step(seg - 0.5, bites));
          }
          else show = abs(act - (pv < 6.5 ? 10.0 : pv < 8.5 ? 45.0 : 49.0)) < 0.5 || (pv < 6.5 && abs(act - 46.0) < 0.5) ? 1.0 : 0.0;   // V79: Besteck auch bei 46, Tasse und Untertasse bei 45, Zeitung bei 49
          if (show < 0.5 || walking > 0.5) transformed = vec3(0.0);
        }
        else if (aOpt > 50.5) {
          // Werkzeuge und Dinge der Arbeit
          float pv = aOpt - 50.0, show = 0.0;
          if (pv < 1.5) show = step(abs(act - 24.0), 0.1);
          else if (pv < 2.5) show = step(abs(act - 26.0), 0.1);
          else if (pv < 3.5) show = max(step(abs(act - 27.0), 0.1) * step(0.5, toolOn), carryK * (1.0 - gPlayer));   // V26: der Spieler trägt echte Dinge
          else if (pv < 4.5) show = step(abs(act - 32.0), 0.1);
          else if (pv < 5.5) show = step(abs(act - 31.0), 0.1);
          else if (pv < 6.5) show = step(abs(act - 25.0), 0.1);
          else if (pv < 8.5) show = step(abs(act - 28.0), 0.1);
          else if (pv < 9.5) show = step(abs(act - 29.0), 0.1);
          else if (pv < 10.5) show = step(abs(act - 30.0), 0.1);
          else if (pv < 11.5) show = max(step(abs(act - 15.0), 0.1), step(abs(act - 38.0), 0.1));
          else if (pv < 12.5) show = step(abs(act - 37.0), 0.1);
          if (show < 0.5) transformed = vec3(0.0);
        }
        else if (aOpt > 0.5) {
          float grp = floor((aOpt - 1.0) / 10.0), vari = aOpt - 1.0 - grp * 10.0;
          float want = mod(floor(aGait.w / (grp < 0.5 ? 7680.0 : grp < 1.5 ? 23040.0 : grp < 2.5 ? 69120.0 : 207360.0)), grp > 2.5 ? 4.0 : 3.0);
          if (abs(vari - want) > 0.1 || (grp > 2.5 && (act > 1.5 || carryK > 0.5 || runK > 0.5))) transformed = vec3(0.0);
        }
        vFaceUV = uv; vFaceId = mod(aGait.w, 7680.0) + 7680.0 * gPlayer; vClP = position; vPnt = step(2.97, color.r + color.g + color.b); vSoft = aSoft;
        // V79: Kopfhaut unter der Frisur dieser Figur (Gewicht je Frisur in der Farbe der Hautecken, siehe people-mh.js)
        if (abs(aMH.z - 2.0) < 0.5 || aMH.z > 5.5) { float st = mod(floor(aGait.w / 23040.0), 3.0); vSoft.y = st < 0.5 ? color.r : st < 1.5 ? color.g : color.b; }
        // Atlas der MakeHuman-Figuren: Haut je Figur aus vier Bildern (jung, mittel, alt, dunkel)
        vTexUV = aMH.xy; vTexK = aMH.z;
        if (aMH.z > 1.5 && aMH.z < 2.5) { float idv = mod(aGait.w, 7680.0), fid = mod(idv, 64.0), tone = mod(floor(idv / 64.0), 5.0), age = fract(fid * 0.754877 + 0.13);
          vTexUV.x += (tone > 2.5 ? 3.0 : age < 0.5 ? 0.0 : age < 0.82 ? 1.0 : 2.0) * ${HRIG.tile.toFixed(4)}; }`;

export const HUM_FS_HEAD = `uniform sampler2D uFaces, uFaceMat, uPeople; uniform float uTime;
varying vec2 vFaceUV; varying float vFaceId; varying vec3 vClP; varying float vPnt; varying vec3 vSoft; varying float vBlink; varying vec2 vGaze; varying vec4 vLook;
varying vec2 vTexUV; varying float vTexK; varying float vFold;
float hRim = 0.0;   // V119: Streulicht am Hautrand (Ohren, Wangenkontur, Finger)
float hSSS = 0.0;   // V24: Haut lässt Licht ein Stück hinein (weicher, rötlicher Übergang zum Schatten)
float clH(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float vN3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(clH(i), clH(i + vec3(1,0,0)), f.x), mix(clH(i + vec3(0,1,0)), clH(i + vec3(1,1,0)), f.x), f.y), mix(mix(clH(i + vec3(0,0,1)), clH(i + vec3(1,0,1)), f.x), mix(clH(i + vec3(0,1,1)), clH(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec3 hPerturb(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection) {
  vec3 vSigmaX = dFdx(surf_pos), vSigmaY = dFdy(surf_pos), R1 = cross(vSigmaY, surf_norm), R2 = cross(surf_norm, vSigmaX);
  float fDet = dot(vSigmaX, R1) * faceDirection; vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
  return normalize(abs(fDet) * surf_norm - vGrad);
}
`;
export const HUM_FS_COLOR = () => `
        float hRough = -1.0, hMetal = -1.0, hB = 0.0, hSpark = 0.0;
        {
          float plF = step(7679.5, vFaceId), idv = mod(floor(vFaceId + 0.5), 7680.0), fid = mod(idv, 64.0), tone = mod(floor(idv / 64.0), 5.0), hairI = mod(floor(idv / 320.0), 6.0);
          vec3 T5 = tone < 0.5 ? vec3(1.06, 1.03, 1.02) : tone < 1.5 ? vec3(0.97, 0.9, 0.84) : tone < 2.5 ? vec3(0.88, 0.8, 0.66) : tone < 3.5 ? vec3(0.62, 0.48, 0.38) : vec3(0.42, 0.31, 0.25);
          vec3 HC = hairI < 0.5 ? vec3(0.05, 0.035, 0.03) : hairI < 1.5 ? vec3(0.2, 0.12, 0.06) : hairI < 2.5 ? vec3(0.56, 0.41, 0.2) : hairI < 3.5 ? vec3(0.42, 0.14, 0.06) : hairI < 4.5 ? vec3(0.55, 0.5, 0.43) : vec3(0.11, 0.07, 0.04);
          // V26: Spieler wie im Foto: goldbraunes Haar, an den Spitzen heller
          if (plF > 0.5) HC = vec3(0.46, 0.33, 0.17);   // V83: honigblond wie im Referenzbild
          float fab = floor(vSoft.x + 0.5);
          vec3 vd = normalize(vViewPosition); float nv = abs(dot(normalize(vNormal), vd));
          // V22: MakeHuman-Figuren lesen Haut, Stoff, Haar und Augen aus dem Atlas (1 Stoff, 2 Haut, 3 Haar, 4 Auge, 5 Brauen/Wimpern)
          float tK = floor(vTexK + 0.5); vec4 tx = vec4(1.0);
          if (tK > 0.5) {
            tx = texture2D(uPeople, vTexUV);
            if (tK < 1.5) { float pk = 1.0 - smoothstep(0.55, 0.8, tx.a); diffuseColor.rgb = mix(tx.rgb, diffuseColor.rgb * tx.r * 2.2, pk); }
            else if (tK < 2.5) { vec3 ref = tone < 2.5 ? vec3(0.97, 0.9, 0.84) : vec3(0.62, 0.48, 0.38); diffuseColor.rgb = tx.rgb * clamp(T5 / ref, 0.55, 1.35); }
            else if (tK > 5.5) diffuseColor.rgb = tx.rgb;                                   // V24: Spieler, feste Haut
            else if (tK < 3.5 || tK > 4.5) { if (tx.a < (tK > 4.5 ? 0.14 : 0.4) + (tK > 4.5 ? 0.3 : 0.25) * fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))))) discard; diffuseColor.rgb = HC * tx.r * (tK > 4.5 ? 0.6 : 0.4 + 1.1 * tx.r); if (plF > 0.5 && tK < 3.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.62, 0.34) * tx.r * 1.5, smoothstep(0.45, 0.8, tx.r) * 0.4); }
            else {
              // V24: Auge: Iris je Figur gefärbt (braun, dunkel, blau, grün, grau, haselnuss), beim Lidschlag deckt das Lid
              float mx = max(tx.r, max(tx.g, tx.b)), sat = mx > 0.0 ? (mx - min(tx.r, min(tx.g, tx.b))) / mx : 0.0, ir = smoothstep(0.18, 0.4, sat) * step(mx, 0.85);
              float ic = floor(hh2(fid * 3.1 + 0.7) * 6.0);
              vec3 IC = ic < 0.5 ? vec3(0.42, 0.25, 0.13) : ic < 1.5 ? vec3(0.22, 0.13, 0.07) : ic < 2.5 ? vec3(0.3, 0.48, 0.66) : ic < 3.5 ? vec3(0.34, 0.47, 0.3) : ic < 4.5 ? vec3(0.45, 0.48, 0.52) : vec3(0.5, 0.36, 0.16);
              vec3 e = mix(tx.rgb, IC * dot(tx.rgb, vec3(0.3, 0.59, 0.11)) * 4.2, ir);
              diffuseColor.rgb = mix(e, vec3(0.78, 0.56, 0.46) * T5 * 0.85, clamp(vBlink, 0.0, 1.0)); hSpark = step(0.985, min(tx.r, min(tx.g, tx.b))) * (1.0 - clamp(vBlink, 0.0, 1.0)) * 0.06;   // V79: Glanzpunkt im Auge${HAUT ? `
              // V119: feuchter Glanzpunkt: Spiegelbild einer hellen Quelle schräg oben (Blickraum), dazu ein schwacher Glanz am Lidrand
              { vec3 en = normalize(vNormal); float cl = dot(en, vec3(-0.34, 0.4, 0.85)); hSpark = max(hSpark, (smoothstep(0.975, 0.995, cl) * 0.55 + smoothstep(0.9, 1.0, cl) * 0.05) * (1.0 - clamp(vBlink, 0.0, 1.0))); }` : ''}
            }
          }
          float aa = clamp(1.6 - fwidth(vClP.y) * 260.0, 0.0, 1.0), aa2 = clamp(1.6 - fwidth(vClP.y) * 700.0, 0.0, 1.0);
          if (fab < 0.5) {
            // ferne Figuren und Teile ohne Stoffangabe: wie bisher nach Farbe
            if (distance(vColor.rgb, vec3(0.88, 0.58, 0.42)) < 0.02) diffuseColor.rgb *= T5;
            if (distance(vColor.rgb, vec3(0.07, 0.05, 0.04)) < 0.015 || distance(vColor.rgb, vec3(0.62, 0.5, 0.3)) < 0.015) diffuseColor.rgb = HC;
            if (vPnt > 0.5) { float pat = floor(idv / 1920.0); float weave = 0.95 + 0.07 * clH(floor(vClP * 420.0)) * aa; diffuseColor.rgb *= weave; }
          } else if (fab < 1.5) {
            // Haut: Hautton, Gesicht aus dem Atlas, feine Poren
            if (tK < 0.5) diffuseColor.rgb *= T5;
            hRough = tK > 3.5 && tK < 4.5 ? 0.06 : 0.6; hB = (vN3(vClP * 420.0) - 0.5) * 0.06 * aa2;
            // V24: Poren und feine Hautlinien (Relief), auf Stirn, Nase und Wangen dichter; Haut lässt Licht durch
            // V44: bei MakeHuman-Haut kommt das Relief (Poren, Lippenlinien, Knöchelfalten) aus dem Alphakanal des Atlas (128 = eben),
            // gemalt in tools/make-people.mjs; das Rauschen je Bildpunkt bleibt nur für die gebauten Figuren ohne Atlas
            if (tK < 3.5 || tK > 5.5) { hSSS = 1.0;${HAUT ? ' hRim = (1.0 - nv) * (1.0 - nv) * (1.0 - nv);' : ''} if (tK > 0.5) { hB += (tx.a - 0.5) * 0.3; diffuseColor.rgb *= mix(vec3(1.0), vec3(dot(HC, vec3(0.6, 1.2, 0.6))) + 0.12, vSoft.y * 0.9); } else hB += ((vN3(vClP * 1500.0) - 0.5) * 0.35 + (vN3(vClP * vec3(300.0, 2400.0, 300.0)) - 0.5) * 0.12) * clamp(1.6 - fwidth(vClP.y) * 1400.0, 0.0, 1.0); }
            if (vFaceUV.x >= 0.0) {
              vec2 cell = vec2(mod(fid, 8.0), floor(fid / 8.0)), fuv = (cell + clamp(vFaceUV, 0.01, 0.99)) / 8.0;
              vec4 f = texture2D(uFaces, fuv); vec3 m = texture2D(uFaceMat, fuv).rgb;
              float cls = m.b;
              if (tK > 1.5) {
                // V24: MakeHuman-Köpfe bekommen Schminke, Bart, Falten, Rötungen und Lippen aus dem Gesichteratlas;
                // gemalte Augen und Brauen entfallen (Augäpfel und Brauen sind eigene Netze)
                vec2 fp = (vFaceUV - 0.5) * vec2(${HL.fw.toFixed(3)}, ${HL.fh.toFixed(3)}) + vec2(0.0, ${HL.fy.toFixed(3)});
                // V79: vom gemalten Gesicht bleibt am MakeHuman-Kopf nur der Bart (Haarfarbe, unterhalb der Nase). Schatten, Falten, Glanzfleck
                // und Lippen saßen auf dem echten Kopf schief (Augenringe, Kritzel auf der Stirn); Lippen und Lider sind jetzt in die Haut gemalt
                if (!(cls > 0.17 && cls < 0.5 && fp.y < ${HL.noseY.toFixed(4)})) { f.a = 0.0; m = vec3(0.0, 0.5, m.b); }
              }
              if (cls < 0.17) diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * f.rgb * 2.0, f.a);
              else if (cls < 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, HC * (0.65 + 0.5 * f.r), f.a);
              else if (cls < 0.83) diffuseColor.rgb = mix(diffuseColor.rgb, f.rgb, f.a);
              else {
                // Auge: Iris und Pupille wandern mit dem Blick, das Weiße bleibt
                vec2 fuv2 = (cell + clamp(vFaceUV - vec2(vGaze.x * 0.055, vGaze.y * 0.04), 0.01, 0.99)) / 8.0;
                vec4 f2 = texture2D(uFaces, fuv2); float c2 = texture2D(uFaceMat, fuv2).b;
                vec3 ec = c2 > 0.83 ? f2.rgb : vec3(0.8, 0.76, 0.72);
                vec3 lid = diffuseColor.rgb * 0.82; diffuseColor.rgb = mix(diffuseColor.rgb, mix(ec, lid, clamp(vBlink, 0.0, 1.0)), f.a); }
              hRough = mix(0.66, 0.08, m.r * (1.0 - step(0.83, cls) * vBlink * 0.8) * f.a); hB += (m.g - 0.5) * 1.3;
            }
          } else if (fab < 2.5) {
            // Haar: Farbe der Figur, Strähnen quer zur Wuchsrichtung, dunkler am Ansatz, Glanzband
            if (tK > 0.5) {
              // V79: Glanzband der Strähnen (Haar wächst abwärts: Tangente = Lot in der Fläche), statt des leuchtenden Rands
              vec3 hN = normalize(vNormal), hUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), hT = normalize(hUp - hN * dot(hN, hUp) + 1e-4), hH = normalize(vd + hUp * 0.8);
              float hTH = dot(hT, hH), band = pow(max(0.0, 1.0 - hTH * hTH), 24.0) * smoothstep(-0.2, 0.5, dot(hN, hUp) + nv);
              vec3 c = diffuseColor.rgb * (0.8 + 0.2 * nv); c += (HC * 0.9 + 0.06) * band * tx.r * 0.9; diffuseColor.rgb = c; hRough = plF > 0.5 ? 0.42 : 0.55; hB = (tx.r - 0.5) * (plF > 0.5 ? 0.6 : 0.8); } else {
            float across = -vFaceUV.x, along = vFaceUV.y;
            float ac = across * 7.0, fa = clamp(1.0 - fwidth(ac) * 1.5, 0.0, 1.0);
            float st = vN3(vec3(ac, along * 2.0, vClP.y * 6.0)), clump = vN3(vClP * 60.0);
            // V81: Alexander: feinere Strähnen dazu, mehr Kontrast, helle Lichtsträhnen
            float st2 = vN3(vec3(ac * 3.1, along * 0.8, 1.7)), sk = mix(st, st * 0.45 + st2 * 0.55, plF);
            vec3 c = HC * (0.75 - 0.05 * plF + (0.35 + 0.1 * plF) * mix(0.5, sk, fa) + 0.25 * (clump - 0.5)) * mix(0.62, 1.0, smoothstep(0.0, 0.35, along));
            c += HC * 0.6 * pow(1.0 - nv, 3.0) + vec3(0.04) * pow(1.0 - nv, 4.0) + plF * HC * 0.3 * smoothstep(0.62, 0.85, st2) * fa;
            c *= mix(1.0, vColor.r * 1.25, plF);   // V82/V83: Zwischenräume der Locken dunkler, jede Locke eigene Helligkeit (Eckenfarbe)
            diffuseColor.rgb = c; hRough = 0.42 + 0.1 * hFemF(idv) + 0.12 * plF; hB = sk * (0.8 - 0.4 * plF) * fa; }
          } else {
            vec3 c = diffuseColor.rgb, p = vClP;
            float u = p.x * 0.8 + p.z;
            if (fab < 3.5) {
              // Wolle: Köperbindung (schräge Grate), dazu das Muster der Figur; Fasern fangen an der Kante Licht
              float ta = (p.x + p.z + p.y * 1.3) * 300.0, fa = clamp(1.0 - fwidth(ta) * 1.2, 0.0, 1.0);
              // V24: helle Stellen auf dunklem Anzugstoff sind Hemdbrust: glatt, ohne Köper und Muster
              float shirt = tK > 0.5 ? smoothstep(0.4, 0.62, dot(c, vec3(0.3, 0.59, 0.11))) : 0.0;
              fa *= 1.0 - shirt;
              float twill = 0.5 + 0.5 * sin(ta * 6.2832);
              hB = (twill - 0.5) * 0.5 * fa + (vN3(p * 520.0) - 0.5) * 0.4 * aa2 * (1.0 - shirt);
              c *= 0.97 + 0.04 * twill * fa + 0.05 * (vN3(p * 90.0) - 0.5);
              if (vPnt > 0.5 && shirt < 0.5) {
                float pat = floor(idv / 1920.0); vec3 lite = max(c * 1.9, vec3(0.16));
                if (pat > 0.5 && pat < 1.5) c = mix(c, lite, step(0.9, fract(u * 48.0)) * aa * 0.7);
                else if (pat > 1.5 && pat < 2.5) { float n = clH(floor(p * 160.0)), n2 = clH(floor(p * 60.0) + 3.0); c *= 0.84 + 0.22 * n * aa + 0.08 * n2; c += vec3(0.05, 0.03, 0.01) * step(0.93, n) * aa; }
                else if (pat > 2.5) { float a = step(0.5, fract(u * 9.0)), b = step(0.5, fract(p.y * 9.0)); float fine = step(0.5, fract((u + p.y) * 36.0)); c *= mix(1.0, 0.84 + 0.1 * (a + b) + 0.06 * fine, aa); c = mix(c, lite * vec3(1.0, 0.75, 0.6), step(0.95, fract(u * 9.0 + 0.25)) * aa * 0.4); }
              }
              c += c * 0.45 * pow(1.0 - nv, 3.0); hRough = 0.88;
              { float fl = sin(p.y * 230.0 + vN3(p * 25.0) * 7.0); hB += fl * vFold * 1.6; c *= 1.0 - 0.1 * vFold * (0.5 + 0.5 * fl); }   // V24: Falten in Ellbogen und Knien
${STOFFE ? `              // V104: Samt (jedes sechste Wollkleid): tiefe Mitte, heller Flor am Rand, Strich je nach Faltenlage
              { float vel = step(0.83, fract(idv * 0.137 + 0.31)) * (1.0 - shirt); float fl = vN3(p * vec3(60.0, 14.0, 60.0));
                c *= mix(1.0, 0.62 + 0.25 * fl + 1.25 * pow(1.0 - nv, 2.2), vel); hB *= 1.0 - 0.75 * vel; hRough = mix(hRough, 0.97, vel); }
` : ''}            } else if (fab < 4.5 || (fab > 12.5 && fab < 13.5)) {
              // Seide und Satin: Glanz, der über die Falten wandert; feine Kettfäden
              float wa = p.y * 900.0 + p.x * 30.0, fa = clamp(1.0 - fwidth(wa) * 1.5, 0.0, 1.0);
              hB = sin(wa * 6.2832) * 0.08 * fa + (vN3(p * vec3(40.0, 4.0, 40.0)) - 0.5) * 0.6;
              c *= 0.85 + 0.3 * pow(1.0 - nv, 1.5); c += c * 0.6 * pow(1.0 - nv, 4.0);
              hRough = fab > 12.5 ? 0.22 : 0.3; hMetal = 0.08;
${STOFFE ? `              // V104: Seide: Glanzband quer zum Fadenlauf, das mit den Falten wandert
              { vec3 sN = normalize(vNormal), sUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); vec3 sT = normalize(sUp - sN * dot(sN, sUp) + 1e-4);
                float tH = dot(sT, normalize(vd + sUp * 0.35)) + (vN3(p * vec3(30.0, 5.0, 30.0)) - 0.5) * 0.5;
                float band = pow(max(0.0, 1.0 - tH * tH), fab > 12.5 ? 22.0 : 12.0); c += (c * 0.9 + 0.025) * band; hRough -= 0.06 * band; }
` : ''}            } else if (fab < 5.5) {
              // Baumwolle: Leinwandbindung
              float wa = (p.x + p.z) * 700.0, wb = p.y * 700.0, fa = clamp(1.0 - max(fwidth(wa), fwidth(wb)) * 1.5, 0.0, 1.0);
              float w = sin(wa * 6.2832) * sin(wb * 6.2832);
              hB = w * 0.25 * fa + (vN3(p * 300.0) - 0.5) * 0.3 * aa; c *= 0.97 + 0.04 * w * fa; hRough = 0.7;
              { float fl = sin(p.y * 260.0 + vN3(p * 30.0) * 7.0); hB += fl * vFold * 1.8; c *= 1.0 - 0.12 * vFold * (0.5 + 0.5 * fl); }
            } else if (fab < 6.5) {
              // Leder: poliert, mit feinen Knitterfalten
              hB = (vN3(p * vec3(160.0, 300.0, 160.0)) - 0.5) * 0.35 * aa; c *= 0.9 + 0.2 * pow(1.0 - nv, 2.0); hRough = 0.36;
${STOFFE ? `              // V104: Leder: Poren, abgegriffene Stellen glänzen stärker, Knickfalten in Ellbogen/Knien, Kantenglanz
              { float wear = vN3(p * 35.0), pore = vN3(p * 900.0); hRough = 0.24 + 0.22 * wear + 0.08 * pore * aa2; hB += (pore - 0.5) * 0.25 * aa2 + sin(p.y * 320.0) * vFold * 1.2;
                c *= 0.92 + 0.12 * wear; c += vec3(0.035, 0.03, 0.025) * pow(1.0 - nv, 4.0); }
` : ''}            } else if (fab < 7.5) {
              // Pelz: weich, zottelig, Licht an den Haarspitzen
              float n = vN3(p * vec3(300.0, 70.0, 300.0)); hB = (n - 0.5) * 1.3 * aa; c *= 0.75 + 0.4 * n; c += c * pow(1.0 - nv, 2.0) * 0.8; hRough = 1.0;
${STOFFE ? `              // V104: Pelz: dunkle Unterwolle, helle Grannenspitzen, weicher Schimmer am Umriss, Büschel
              { float tuft = vN3(p * vec3(90.0, 30.0, 90.0)); c *= 0.7 + 0.45 * tuft; c += (c * 0.6 + vec3(0.03)) * pow(n, 5.0) * aa + (c + 0.02) * pow(1.0 - nv, 3.0) * 0.5; hB += (tuft - 0.5) * 0.8; }
` : ''}            } else if (fab < 8.5) {
              hB = (vN3(p * 800.0) - 0.5) * 0.4 * aa; hRough = 0.92; c += c * 0.3 * pow(1.0 - nv, 3.0);
            } else if (fab < 9.5) {
              // Stroh: geflochtene Bänder
              float b = sin(atan(p.x, p.z) * 90.0) * sin(p.y * 600.0 + length(p.xz) * 600.0);
              hB = b * 0.6 * aa; c *= 0.85 + 0.2 * b * aa; hRough = 0.75;
            } else if (fab < 10.5) {
              // Pailletten: jede Paillette blitzt auf, wenn sie das Licht in die Kamera wirft
              vec3 cl = floor(p * 330.0); float r = clH(cl), r2 = clH(cl + 7.0);
              float facing = fract(r * 13.0 + dot(vd, vec3(5.3, 7.1, 3.7)) * (1.0 + r2) + uTime * 0.05);
              hSpark = smoothstep(0.94, 1.0, facing) * aa * (0.5 + 0.5 * r2);
              hB = (r - 0.5) * 0.6 * aa; c *= 0.75 + 0.35 * r; hRough = 0.3; hMetal = 0.35;
            } else if (fab < 11.5) {
              float rib = sin(atan(p.x, p.z) * 120.0); hB = rib * 0.6 * aa; c *= 0.9 + 0.1 * rib; hRough = 0.95;
            } else if (fab < 12.5) {
              hMetal = 1.0; hRough = 0.3;
            } else if (fab > 14.5) {
              // V35: Lackleder: tiefschwarz, spiegelnd glatt; nur an der Kappe, wo der Fuß abrollt, ein paar weiche Knicke im Spiegelbild
              float crease = sin(p.z * 260.0 + vN3(p * 40.0) * 4.0) * smoothstep(0.03, 0.06, p.y) * (1.0 - smoothstep(0.07, 0.1, p.y));
              hB = crease * 0.05 * aa; c = vec3(0.012, 0.012, 0.015); c += vec3(0.05, 0.055, 0.06) * pow(1.0 - nv, 4.0); hRough = 0.06; hMetal = 0.0;
            } else {
              // Seidenstrümpfe: Haut schimmert durch, an den Rändern dichter
              c = mix(c, c * 0.75, 1.0 - nv); c += vec3(0.08, 0.06, 0.05) * pow(1.0 - nv, 3.0); hRough = 0.45;
            }
            diffuseColor.rgb = c;
          }
          // Verschattung in Falten und Ecken: an den Schuhen, in den Achseln, unter dem Kinn, am Kragen
          float ao = 1.0 - 0.28 * (1.0 - smoothstep(0.0, 0.12, vClP.y));
          ao *= 1.0 - 0.22 * smoothstep(0.17, 0.12, abs(abs(vClP.x) - 0.17)) * smoothstep(1.02, 1.2, vClP.y) * (1.0 - smoothstep(1.3, 1.36, vClP.y));
          ao *= 1.0 - 0.25 * smoothstep(0.04, 0.0, abs(vClP.y - 1.47)) * step(abs(vClP.x), 0.09) * (1.0 - step(0.5, abs(fab - 1.0)) * 0.6);
          ao *= 1.0 - 0.12 * smoothstep(0.92, 0.88, vClP.y) * smoothstep(0.75, 0.88, vClP.y) * step(abs(vClP.x), 0.06);
          diffuseColor.rgb *= ao;
        }`;
// V24: Licht auf der Haut. Diffuses Licht greift etwas um die Schattengrenze herum (Rot weiter als Blau), wie bei Haut,
// in die Licht ein paar Millimeter eindringt; Glanzlicht bleibt wie es ist
const SSS_W = HAUT ? 'vec3(0.5, 0.36, 0.28)' : 'vec3(0.4, 0.3, 0.25)';   // V119: Licht greift weiter um die Schattengrenze (weicher)
// Neuaufbau Schritt 3: ab three 0.157 heißen Normale und Diffusanteil anders (geometryNormal, diffuseBRDF)
const SSS_NEU = THREE_REV >= 157;
const SSS_CHUNK = T.ShaderChunk.lights_physical_pars_fragment.replace(SSS_NEU ? 'reflectedLight.directDiffuse += irradiance * diffuseBRDF;' : 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
  `vec3 irrD = irradiance; vec3 hW = ${SSS_W};
  if (hSSS > 0.0) { float nl = dot(${SSS_NEU ? 'geometryNormal' : 'geometry.normal'}, directLight.direction); vec3 w = clamp((vec3(nl) + hW) / (vec3(1.0) + hW), 0.0, 1.0); irrD = mix(irradiance, pow(w, vec3(1.5)) * directLight.color * vec3(1.0, 0.96, 0.94), hSSS); }
  reflectedLight.directDiffuse += irrD * ${SSS_NEU ? 'diffuseBRDF' : 'BRDF_Lambert( material.diffuseColor )'};`);
if (SSS_CHUNK === T.ShaderChunk.lights_physical_pars_fragment) console.warn('Hautlicht: Licht-Baustein von three.js nicht gefunden');
// Glanz, Metall und Relief nach den Stoffarten
const WHITE1 = (() => { const t = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t; })();
export function humanShader(sh) {
  sh.uniforms.uTime = U.uTime; sh.uniforms.uFaces = { value: FACE_ATLAS }; sh.uniforms.uFaceMat = { value: FACE_MAT }; sh.uniforms.uWind = U.uWind;
  sh.uniforms.uPeople = { value: HRIG.tex || WHITE1 };
  sh.uniforms.uMocap = MOCAP.uTex; sh.uniforms.uMocapOn = MOCAP.uOn;
  sh.uniforms.uPl = PL_U; sh.uniforms.uPlW = PL_W;
  sh.vertexShader = HUM_VS_HEAD() + sh.vertexShader
    .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + HUM_VS_RIG)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + HUM_VS_POS);
  sh.fragmentShader = HUM_FS_HEAD + 'float hFemF(float idv) { return step(32.0, mod(idv, 64.0)); }\nfloat hh2(float n) { return fract(sin(n * 12.9898 + 4.1) * 43758.5453); }\n' + sh.fragmentShader
    .replace('#include <lights_physical_pars_fragment>', SSS_CHUNK)
    .replace('#include <color_fragment>', '#include <color_fragment>\n' + HUM_FS_COLOR())
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n if (hRough >= 0.0) roughnessFactor = hRough;')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n if (hMetal >= 0.0) metalnessFactor = hMetal;')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec2 dh = vec2(dFdx(hB), dFdy(hB)) * 0.0022; normal = hPerturb(-vViewPosition, normal, dh, faceDirection); }')
    .replace('totalEmissiveRadiance *= vColor.rgb * 3.0;', 'totalEmissiveRadiance *= hSSS > 0.5 ? diffuseColor.rgb * (2.4 + 2.2 * hRim) * vec3(1.0, 0.93, 0.88 - 0.1 * hRim) : vColor.rgb * 3.0;\n totalEmissiveRadiance += diffuseColor.rgb * hSpark * 6.0 + vec3(1.0, 0.9, 0.7) * hSpark * 0.6;');
}

// Aussehen einer Figur in einer Zahl: Gesicht (0-63), Hautton (5), Haarfarbe (6)
// V39: Haarfarbe passt zu Haut und Alter: dunkle Haut hat dunkles Haar, ältere Gesichter (FACE_TRAIT) werden oft grau
export function personLook(kind) {
  const female = kind === 'lady' || kind === 'gown' || kind === 'dress' || kind === 'furcoat' || kind === 'flapper';
  const face = Math.floor(Math.random() * 32) + (female ? 32 : 0);
  const tone = [0, 0, 1, 1, 1, 2, 2, 3, 4][Math.floor(Math.random() * 9)], age = (face * 0.754877 + 0.13) % 1, r = Math.random();
  const hair = age > 0.82 ? (r < 0.55 ? 4 : r < 0.8 ? 0 : 5) : tone >= 3 ? (r < 0.6 ? 0 : r < 0.85 ? 5 : 1) : tone === 2 ? (r < 0.4 ? 0 : r < 0.7 ? 5 : r < 0.85 ? 1 : 3) : Math.floor(r * 6);
  // Stoffmuster: 0 glatt, 1 Nadelstreifen, 2 Tweed, 3 Glencheck; Abendgarderobe und Livree bleiben glatt
  const pat = kind === 'gown' || kind === 'tux' || kind === 'livery' || kind === 'police' || kind === 'waiter' || kind === 'sailor' || kind === 'chauffeur' || kind === 'dbl' || kind === 'flapper' || kind === 'jacket' ? 0 : [0, 1, 1, 2, 2, 3][Math.floor(Math.random() * 6)];
  // Hutvariante, Frisur, Krawatte: je drei Möglichkeiten; ohne Hut eher in Abendgarderobe
  const hat = Math.floor(Math.random() * 3), style = Math.floor(Math.random() * 3), tie = Math.floor(Math.random() * 3);
  const acc = Math.floor(Math.random() * 4);
  return face + 64 * tone + 320 * hair + 1920 * pat + 7680 * hat + 23040 * style + 69120 * tie + 207360 * acc;
}
export const glowTex = canvasTex(128, 128, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  gr.addColorStop(0.6, 'rgba(255,255,255,0.1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});

/* ---------- Umgebungslicht für Spiegelungen (Gold, Chrom, polierter Marmor) ---------- */
export let ENV = null;
export function buildEnv() {
  const es = new T.Scene();
  const sphere = new T.Mesh(new T.SphereGeometry(10, 32, 16), new T.ShaderMaterial({ side: T.BackSide,
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vP; void main(){ float y = vP.y; vec3 c = mix(vec3(0.05,0.035,0.02), vec3(0.03,0.09,0.11), smoothstep(-0.2, 0.6, y));
      c += vec3(0.9,0.6,0.3) * pow(max(0.0, 1.0 - abs(y - 0.15)*3.0), 3.0) * 0.5; gl_FragColor = vec4(c, 1.0); }` }));
  es.add(sphere);
  const panel = (x, y, z, w, h, c) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
  panel(0, 6, 0, 5, 5, new T.Color(2.2, 1.6, 0.9));
  panel(7, 2, 3, 2, 4, new T.Color(1.6, 1.1, 0.6)); panel(-7, 2, -3, 2, 4, new T.Color(1.6, 1.1, 0.6));
  panel(3, 1, -8, 4, 1.5, new T.Color(0.4, 1.0, 1.0)); panel(-4, 0.5, 8, 4, 1, new T.Color(0.3, 0.9, 0.9));
  const pm = new T.PMREMGenerator(renderer);
  ENV = pm.fromScene(es, 0.03).texture;
  pm.dispose();
}
export const MAT = {};
export function stdMat(o) { const { env, envI, ...rest } = o; const m = new T.MeshStandardMaterial(rest); if (ENV && env !== false) { m.envMap = ENV; m.envMapIntensity = envI ?? 1; } return m; }
export function getMats() {
  MAT.gold = stdMat({ color: 0xc9a258, metalness: 1, roughness: 0.4, emissive: 0x120b03, envI: 0.7 });
  MAT.brass = stdMat({ color: 0xb08a4a, metalness: 0.9, roughness: 0.38, emissive: 0x120a02 });
  MAT.chrome = stdMat({ color: 0xd8dde2, metalness: 1, roughness: 0.18 });
  // V74: kein Schnee im Innenraum (Sitze, Holz, Teppich sieht man jetzt durch die offene Tür)
  const dry = m => { const pc = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { pc(sh, r); sh.fragmentShader = sh.fragmentShader.replace('snK *= snA;', 'snK *= snA * (1.0 - carIn);'); }; return m; };
  MAT.carPaint = dry(snowy(carPaintMat(), 0.75, false));   // V30: Schnee auf Dach, Haube und Kotflügeln
  MAT.carPaintCut = dry(snowy(carPaintMat({ cut: true }), 0.75, false));   // V74: Karosserie der Wagen mit beweglichen Türen
  MAT.cloth = paintMat({ color: 0xffffff, metalness: 0, roughness: 0.85, envI: 0.25, emissive: 0x100905 });
  // V17: Skelett, Gesten, Tänze und Stoffe im Shader (humanShader)
  { const pc = MAT.cloth.onBeforeCompile; MAT.cloth.onBeforeCompile = sh => { pc(sh); humanShader(sh); }; MAT.cloth.customProgramCacheKey = () => 'human'; }
  // V36: die Spielerfigur bekommt einen eigenen Shader mit Überblenden und Alexanders Bewegungen (HUM_PLAYER);
  // die Menge bleibt schlank, so übersetzt der Grafiktreiber am PC die vielen Varianten der Menschen wieder schnell
  MAT.clothPlayer = paintMat({ color: 0xffffff, metalness: 0, roughness: 0.85, envI: 0.25, emissive: 0x100905 });
  { const pc = MAT.clothPlayer.onBeforeCompile; MAT.clothPlayer.onBeforeCompile = sh => { pc(sh); humanShader(sh); sh.vertexShader = '#define HUM_PLAYER\n' + sh.vertexShader; }; MAT.clothPlayer.customProgramCacheKey = () => 'humanPlayer'; }
  MAT.black = stdMat({ color: 0x0b0a0c, metalness: 0.2, roughness: 0.35, envI: 0.6 });
}
// Farbiges Zusammenfügen: jedes Teil bekommt eine Farbe; reines Weiß (1,1,1) wird später durch die Instanzfarbe ersetzt
export const PAINT = [1, 1, 1];
export function mergeColored(parts) {
  const geos = parts.map(([g]) => { const isFace = g.userData.face; g = geoView(g); if (!isFace) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2).fill(-1), 2)); return g; });
  const merged = mergeGeos(geos);
  const col = new Float32Array(merged.attributes.position.count * 3);
  let o = 0;
  geos.forEach((g, i) => { const c = parts[i][1]; for (let k = 0; k < g.attributes.position.count; k++) col.set(c, (o + k) * 3); o += g.attributes.position.count; });
  merged.setAttribute('color', new T.BufferAttribute(col, 3));
  if (parts.some(p => p.length > 2)) {
    // Gliedmaßen für die Gehbewegung: (Glied, Höhe des Drehpunkts)
    const lb = new Float32Array(merged.attributes.position.count * 2); o = 0;
    geos.forEach((g, i) => { const q = parts[i]; for (let k = 0; k < g.attributes.position.count; k++) lb.set([q[2] || 0, q[3] || 0], (o + k) * 2); o += g.attributes.position.count; });
    merged.setAttribute('aLimb', new T.BufferAttribute(lb, 2));
    const op = new Float32Array(merged.attributes.position.count); o = 0;
    geos.forEach((g, i) => { op.fill(parts[i][4] || 0, o, o + g.attributes.position.count); o += g.attributes.position.count; });
    merged.setAttribute('aOpt', new T.BufferAttribute(op, 1));
  }
  return merged;
}
export function paintMat(o) {
  const m = stdMat({ ...o, vertexColors: true });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', `
      ${THREE_REV >= 151 ? "vColor = vec4(1.0);" : "vColor = vec3(1.0);"}
      #ifdef USE_COLOR
        vColor.rgb = color.rgb;
      #endif
      #ifdef USE_INSTANCING_COLOR
        vColor.rgb = mix(vColor.rgb, instanceColor.xyz, step(2.97, color.r + color.g + color.b));
      #endif`);
    // Eigenleuchten folgt der Farbe: Haut bekommt warmes Laternenlicht, dunkle Mäntel kaum
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb * 3.0;');
  };
  return m;
}
// Autolack: Klarlack mit Glanzschicht, Chrom spiegelt, Reifen matt; dazu Türfugen, Zierlinie, Haubenschlitze und Straßenschmutz
// V74: Nummernschilder der Stadt (8 Stück auf einer kleinen Leinwand, je Wagen eines nach der Farbe gewählt)
let PLATE_TEX = null;
function plateTex() {
  if (PLATE_TEX) return PLATE_TEX;
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d'), txt = ['V 1924', 'VS 3107', 'V 77·12', 'VS 480', 'V 2·615', 'VS 1188', 'V 903', 'VS 56·21'];
  for (let i = 0; i < 8; i++) {
    const x = (i % 4) * 128, y = Math.floor(i / 4) * 64;
    g.fillStyle = '#151a1f'; g.fillRect(x, y, 128, 64);
    g.strokeStyle = '#d8cfae'; g.lineWidth = 3; g.strokeRect(x + 4, y + 4, 120, 56);
    g.fillStyle = '#e8dfbf'; g.font = 'bold 26px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(txt[i], x + 64, y + 36);
    g.font = 'bold 9px Georgia, serif'; g.fillText('VESPERA', x + 64, y + 14);
  }
  PLATE_TEX = new T.CanvasTexture(c); srgb(PLATE_TEX); PLATE_TEX.anisotropy = 4;
  return PLATE_TEX;
}
// V74: opts.cut: Feld der vorderen Türen aussparen (dort sitzen bewegliche Türen, siehe cars.js DOOR)
export function carPaintMat(opts = {}) {
  const m = new T.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.35, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.07, vertexColors: true });
  if (ENV) { m.envMap = ENV; m.envMapIntensity = 0.95; }
  if (opts.cut) m.defines = { CAR_CUT: '' };
  m.onBeforeCompile = sh => {
    sh.uniforms.uPlate = { value: plateTex() };
    sh.uniforms.uWear = U.uWear; sh.uniforms.uWearOn = U.uWearOn;   // V115
    sh.vertexShader = 'attribute float aOpt; attribute vec4 aDmg; varying vec3 vObjP, vObjN, vSrc; varying float vCarVar, vDent, vPlate;\nfloat dnH(vec3 p){ return fract(sin(dot(floor(p), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      vDent = 0.0;
      #ifdef USE_INSTANCING
      {
        // Beulen: je nach Seite werden Bleche eingedrückt und verknittert
        float fr = aDmg.x * smoothstep(0.7, 2.7, position.x), rr = aDmg.y * smoothstep(-0.7, -2.7, position.x);
        float lf = aDmg.z * smoothstep(0.25, 0.95, -position.z), rt = (1.0 - aDmg.w) * smoothstep(0.25, 0.95, position.z);
        vDent = max(max(fr, rr), max(lf, rt));
        vec3 nn = vec3(dnH(position * 9.0), dnH(position * 9.0 + 3.1), dnH(position * 9.0 + 7.7)) - 0.5;
        objectNormal = normalize(objectNormal + nn * vDent * 1.6);
      }
      #endif`).replace('#include <color_vertex>', `
      ${THREE_REV >= 151 ? "vColor = vec4(1.0);" : "vColor = vec3(1.0);"}
      #ifdef USE_COLOR
        vColor.rgb = color.rgb; vSrc = color;
      #endif
      #ifdef USE_INSTANCING_COLOR
        vColor.rgb = mix(vColor.rgb, instanceColor.xyz, step(2.97, color.r + color.g + color.b));
      #endif
      vObjP = position; vObjN = normal;
      #ifdef USE_INSTANCING_COLOR
        vCarVar = floor(fract(sin(dot(instanceColor, vec3(127.1, 311.7, 74.7))) * 43758.5453) * 3.0);
        vPlate = floor(fract(sin(dot(instanceColor, vec3(43.1, 97.3, 21.9))) * 2375.13) * 8.0);
      #else
        vCarVar = 0.0; vPlate = 0.0;
      #endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING_COLOR
          float cv = floor(fract(sin(dot(instanceColor, vec3(127.1, 311.7, 74.7))) * 43758.5453) * 3.0);
          float dv = floor(fract(sin(dot(instanceColor, vec3(12.9898, 78.233, 37.719))) * 4375.8545) * 3.0);
          float pg = fract(sin(dot(instanceColor, vec3(93.98, 18.23, 57.71))) * 1375.8545);
          bool showP = aOpt < 0.5 || (aOpt > 19.5 ? pg > 0.62 : aOpt > 9.5 ? abs(aOpt - 10.0 - dv) < 0.1 : aOpt > 3.5 ? cv != 1.0 : abs(aOpt - 1.0 - cv) < 0.1);
          if (!showP) transformed = vec3(0.0);
        #endif
        #ifdef USE_INSTANCING
        {
          float fr = aDmg.x * smoothstep(0.7, 2.7, position.x), rr = aDmg.y * smoothstep(-0.7, -2.7, position.x);
          float lf = aDmg.z * smoothstep(0.25, 0.95, -position.z), rt = (1.0 - aDmg.w) * smoothstep(0.25, 0.95, position.z);
          float n1 = dnH(position * 7.0), n2 = dnH(position * 7.0 + 4.3), hi = step(0.75, position.y);
          transformed.x += -fr * (0.18 + 0.4 * n1) + rr * (0.18 + 0.35 * n1);
          transformed.y += (fr + rr) * (n2 - 0.35) * 0.16 * hi + (lf + rt) * (n2 - 0.5) * 0.06;
          transformed.z += lf * (0.1 + 0.22 * n2) - rt * (0.1 + 0.22 * n2);
        }
        #endif`);
    sh.fragmentShader = 'uniform sampler2D uPlate; uniform sampler2D uWear; uniform float uWearOn; varying vec3 vObjP, vObjN, vSrc; varying float vCarVar, vDent, vPlate;\n' + (TEXTUREN ? '#define V115W 1\n' : '') + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float isPaint = step(2.97, vSrc.r + vSrc.g + vSrc.b);
        float isChrome = (1.0 - isPaint) * step(0.6, dot(vSrc, vec3(0.333))) * step(vSrc.r, vSrc.b);
        float isRubber = step(dot(vSrc, vec3(0.333)), 0.035) * step(abs(vSrc.b - vSrc.r), 0.005);
        #ifdef CAR_CUT
          // V74: hier sitzt die bewegliche Tür (eigenes Netz); Lack und Chrom der Karosserie fallen weg, Innenraum und Sitze bleiben
          if (isPaint + isChrome > 0.5 && abs(vObjP.z) > 0.49 && vObjP.x > -0.8 && vObjP.x < 0.565 && vObjP.y > 0.632 && vObjP.y < 1.337) discard;
        #endif
        float side = step(0.6, abs(vObjN.z));
        // Türfugen und Zierlinie an den Flanken, Lüftungsschlitze an der Haube
        float seam = side * step(0.62, vObjP.y) * step(vObjP.y, 1.3) * (step(abs(vObjP.x - 0.56), 0.008) + step(abs(vObjP.x + 0.98), 0.008) + step(abs(vObjP.y - 0.66), 0.006) * step(vObjP.x, 0.56) * step(-0.98, vObjP.x));
        float louv = side * step(1.0, vObjP.x) * step(vObjP.x, 2.05) * step(0.84, vObjP.y) * step(vObjP.y, 1.08) * step(0.6, fract(vObjP.x * 12.0));
        float stripe = side * step(abs(vObjP.y - 1.17), 0.007);
        float dirt = smoothstep(0.78, 0.42, vObjP.y) * 0.45;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.18, isPaint * clamp(seam + louv * 0.8, 0.0, 1.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85, 0.62, 0.28), isPaint * stripe * step(vCarVar, 1.5));
        // Taxi: Schachbrettband an den Flanken, Haube in Kontrastfarbe
        float taxi = step(1.5, vCarVar) * isPaint;
        float chk = side * step(abs(vObjP.y - 1.0), 0.06) * step(-2.0, vObjP.x) * step(vObjP.x, 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.02), vec3(0.9, 0.86, 0.75), step(0.5, fract(floor(vObjP.x * 16.0) * 0.5 + floor((vObjP.y - 0.94) * 16.0) * 0.5))), taxi * chk);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.55, 0.08), taxi * step(0.62, vObjP.x) * step(0.65, vObjP.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.09, 0.08, 0.07), isPaint * dirt);
        // Kratzer und abgeplatzter Lack an den Beulen: blankes Blech und Grundierung
        float scr = step(0.55, fract(sin(dot(floor(vObjP.xy * vec2(60.0, 9.0)), vec2(12.9898, 78.233))) * 43758.5453)) * smoothstep(0.15, 0.6, vDent);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.42, 0.42, 0.44), vec3(0.3, 0.22, 0.18), step(0.5, fract(vObjP.y * 13.0))), isPaint * scr * 0.85);
        diffuseColor.rgb *= 1.0 - 0.35 * smoothstep(0.3, 0.9, vDent) * isPaint;
        #ifdef V115W
        // V115: Straßenstaub und Spritzschmutz (unten dichter), Rostblüten an Schwellern und Kotflügeln, staubige Reifen, fleckiger Chrom
        vec3 cwA = abs(vObjN);
        vec3 cw = texture2D(uWear, (cwA.y > max(cwA.x, cwA.z) ? vObjP.xz : cwA.x > cwA.z ? vObjP.zy : vObjP.xy) * 0.42 + vCarVar * 0.31 + vPlate * 0.17).rgb;
        float cGr = clamp(smoothstep(0.95, 0.3, vObjP.y) * (0.4 + 0.9 * cw.g) * 0.6 + clamp((cw.g - 0.52) * 2.0, 0.0, 1.0) * 0.3 * step(cwA.y, 0.7), 0.0, 1.0) * uWearOn;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.135, 0.12), isPaint * cGr * 0.55);
        dirt = max(dirt, isPaint * cGr * 0.45);
        float cRu = smoothstep(0.86, 0.94, cw.b) * smoothstep(0.75, 0.35, vObjP.y) * uWearOn;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.28, 0.12, 0.05) * (0.7 + 0.6 * cw.g), isPaint * cRu * 0.7);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.12, 0.11), isRubber * smoothstep(0.4, 0.75, cw.g) * 0.6 * uWearOn);
        diffuseColor.rgb *= 1.0 - isChrome * 0.3 * clamp((cw.g - 0.5) * 2.0, 0.0, 1.0) * uWearOn;
        #endif
        // V74: Stoffe und Flächen: Nummernschild (Leinwand), Lederpolster mit Pfeifen, Wurzelholz, geriffelte Gummimatten, Teppich
        float isPlate = step(abs(vSrc.r - 0.85) + abs(vSrc.g - 0.82) + abs(vSrc.b - 0.7), 0.02) * step(2.4, abs(vObjP.x));
        vec2 puv = clamp(vec2(0.5 - sign(vObjP.x) * vObjP.z / 0.34, (vObjP.y - mix(0.82, 0.78, step(0.0, vObjP.x))) / 0.12 + 0.5), 0.02, 0.98);
        vec3 plt = texture2D(uPlate, (puv + vec2(mod(vPlate, 4.0), floor(vPlate / 4.0))) * vec2(0.25, 0.5)).rgb;
        diffuseColor.rgb = mix(diffuseColor.rgb, plt * 0.8, isPlate);
        float isLeather = step(abs(vSrc.r - 0.21) + abs(vSrc.g - 0.0675) + abs(vSrc.b - 0.0475), 0.03);
        float pleat = abs(sin(vObjP.z * 31.0 + step(1.2, vObjP.y) * 0.5));
        diffuseColor.rgb *= mix(1.0, 0.62 + 0.45 * pleat, isLeather);
        float isWood = step(abs(vSrc.r - 0.28) + abs(vSrc.g - 0.15) + abs(vSrc.b - 0.07), 0.02);
        float grain = sin((vObjP.z + 0.25 * sin(vObjP.y * 13.0 + vObjP.z * 4.0)) * 60.0);
        diffuseColor.rgb *= mix(1.0, 0.78 + 0.34 * grain * grain, isWood);
        float isMat = step(abs(vSrc.r - 0.06) + abs(vSrc.g - 0.06) + abs(vSrc.b - 0.06), 0.006);
        diffuseColor.rgb *= mix(1.0, 0.45 + 0.9 * step(0.5, fract(vObjP.z * 38.0)), isMat);
        float isCarpet = step(abs(vSrc.r - 0.07) + abs(vSrc.g - 0.05) + abs(vSrc.b - 0.045), 0.006);
        diffuseColor.rgb *= mix(1.0, 0.85 + 0.3 * abs(sin(vObjP.x * 90.0) * sin(vObjP.z * 90.0)), isCarpet);
        float carIn = clamp(isLeather + isWood + isCarpet, 0.0, 1.0);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.1, isChrome); roughnessFactor = mix(roughnessFactor, 0.92, isRubber); roughnessFactor = mix(roughnessFactor, 0.7, isPaint * dirt);
        roughnessFactor = mix(roughnessFactor, 0.55, isLeather); roughnessFactor = mix(roughnessFactor, 0.25, isWood); roughnessFactor = mix(roughnessFactor, 0.6, isPlate);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 1.0, isChrome); metalnessFactor *= 1.0 - isRubber;
        metalnessFactor *= 1.0 - clamp(isLeather + isWood + isPlate + isMat + isCarpet, 0.0, 1.0);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        material.clearcoat *= max(isPaint * (1.0 - dirt), isWood);`);
  };
  return m;
}

/* ---------- Kollision: achsenparallele Quader in einem Raster ---------- */
export const CELL = 40;
export const colGrid = new Map();
export function addCollider(x0, y0, z0, x1, y1, z1) {
  if (shared.SINK) return;
  const b = { x0, y0, z0, x1, y1, z1 };
  for (let ix = Math.floor(x0 / CELL); ix <= Math.floor(x1 / CELL); ix++)
    for (let iz = Math.floor(z0 / CELL); iz <= Math.floor(z1 / CELL); iz++) {
      const k = ix + ',' + iz;
      let a = colGrid.get(k); if (!a) colGrid.set(k, a = []);
      a.push(b);
    }
  return b;
}
// V52: Kollisionsquader eines Möbelstücks entfernen, das Alexander anhebt: kleine Quader (keine Wände), deren Grundriss im
// Grundriss des Stücks liegt (etwas Spielraum) und deren Unterkante auf dessen Boden steht
export function removeColliders(x0, z0, x1, z1, y0, y1, out = null) {
  let n = 0;
  for (let ix = Math.floor(x0 / CELL); ix <= Math.floor(x1 / CELL); ix++)
    for (let iz = Math.floor(z0 / CELL); iz <= Math.floor(z1 / CELL); iz++) {
      const a = colGrid.get(ix + ',' + iz); if (!a) continue;
      for (let i = a.length - 1; i >= 0; i--) {
        const b = a[i];
        if (b.x1 - b.x0 > 6 || b.z1 - b.z0 > 6 || b.y1 - b.y0 > 2.6) continue;
        if (b.x0 < x0 - 0.45 || b.x1 > x1 + 0.45 || b.z0 < z0 - 0.45 || b.z1 > z1 + 0.45 || b.y0 < y0 - 0.4 || b.y0 > y1) continue;
        a.splice(i, 1); n++; if (out && out.indexOf(b) < 0) out.push(b);
      }
    }
  return n;
}
export function nearBoxes(x, z, r) {
  const out = new Set();
  for (let ix = Math.floor((x - r) / CELL); ix <= Math.floor((x + r) / CELL); ix++)
    for (let iz = Math.floor((z - r) / CELL); iz <= Math.floor((z + r) / CELL); iz++) {
      const a = colGrid.get(ix + ',' + iz); if (a) for (const b of a) out.add(b);
    }
  return out;
}
