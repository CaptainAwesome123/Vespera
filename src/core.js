import * as THREE from 'three';
import { setupReverseZ, REVZ } from './depth.js';
import { an, STUFE } from './einstellungen.js';   // Neuaufbau Schritt 2
export { REVZ };

/* =====================================================================
   VESPERA
   Die Stadt wird prozedural erzeugt. Jeder Baustein hat eine eigene
   Funktion (buildCity, buildBelmont, buildAirship …). Wer eigene Modelle
   hat (glTF), ersetzt die jeweilige Funktion und registriert die
   Kollisionsquader über addCollider().
   ===================================================================== */

export const T = THREE;
/* ---------- Neuaufbau Schritt 3: three.js 0.187 (vendor/three) mit dem Bild von 0.147 (?three=alt) ----------
   Seit 0.152 rechnet three mit Farbverwaltung und seit 0.155 mit physikalischen Lichtstärken. Vespera ist auf das alte
   Verhalten abgestimmt, deshalb hier an einer Stelle zurück auf das alte Bild:
   - Farbverwaltung aus, Ausgabe linear (wie 0.147 ohne outputEncoding): Hex-Farben und Shaderwerte bleiben gleich.
   - Lichter wie früher: alle Lichtfarben mal PI und die alte lineare Abschwächung der Punktlichter (Shader-Baustein).
   - srgb(t)/linear(t) statt t.encoding, OUT_CHUNK statt '#include <output_fragment>'. */
export const THREE_REV = parseInt(T.REVISION, 10);
export const OUT_CHUNK = THREE_REV >= 154 ? '#include <opaque_fragment>' : '#include <output_fragment>';
export function srgb(t) { if (t) { if (THREE_REV >= 152) t.colorSpace = T.SRGBColorSpace; else t.encoding = T.sRGBEncoding; } return t; }
// Texturkoordinate im Vertex-Shader setzen: bis 0.150 eine gemeinsame vUv, danach je Karte eine eigene (vMapUv …)
const UV_KARTEN = [['USE_MAP', 'vMapUv'], ['USE_NORMALMAP', 'vNormalMapUv'], ['USE_ROUGHNESSMAP', 'vRoughnessMapUv'], ['USE_METALNESSMAP', 'vMetalnessMapUv'],
  ['USE_EMISSIVEMAP', 'vEmissiveMapUv'], ['USE_AOMAP', 'vAoMapUv'], ['USE_BUMPMAP', 'vBumpMapUv'], ['USE_ALPHAMAP', 'vAlphaMapUv'], ['USE_UV', 'vUv']];
export function uvSetzen(expr) {
  if (THREE_REV < 151) return `vUv = ${expr};`;
  return `{ vec2 uvNeu = ${expr};\n` + UV_KARTEN.map(([d, v]) => `#ifdef ${d}\n ${v} = uvNeu;\n#endif`).join('\n') + '\n}';
}
export function uvVerschieben(expr) {   // zu allen Kartenkoordinaten etwas addieren
  if (THREE_REV < 151) return `vUv += ${expr};`;
  return UV_KARTEN.map(([d, v]) => `#ifdef ${d}\n ${v} += ${expr};\n#endif`).join('\n');
}
// Hochzuladender Teil eines Puffers (0.147: updateRange, ab 0.159: addUpdateRange); count < 0 = alles
export function teilUpload(at, offset, count) {
  if (at.addUpdateRange) { at.clearUpdateRanges(); if (count >= 0) at.addUpdateRange(offset, count); }
  else { at.updateRange.offset = offset; at.updateRange.count = count; }
}
export function linear(t) { if (t) { if (THREE_REV >= 152) t.colorSpace = T.NoColorSpace; else t.encoding = T.LinearEncoding; } return t; }
if (THREE_REV >= 152) T.ColorManagement.enabled = false;
if (THREE_REV >= 155) {
  const C = T.ShaderChunk, rep = (k, a, b) => { if (!C[k].includes(a)) console.warn('three-Anpassung: Stelle fehlt', k, a.slice(0, 40)); C[k] = C[k].replace(a, b); };
  rep('lights_pars_begin', 'vec3 irradiance = ambientLightColor;', 'vec3 irradiance = ambientLightColor * PI;');
  rep('lights_pars_begin', 'vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );', 'vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight ) * PI;');
  rep('lights_pars_begin', 'light.color = directionalLight.color;', 'light.color = directionalLight.color * PI;');
  rep('lights_pars_begin', 'light.color = pointLight.color;', 'light.color = pointLight.color * PI;');
  rep('lights_pars_begin', 'light.color = spotLight.color * spotAttenuation;', 'light.color = spotLight.color * spotAttenuation * PI;');
  // Neuere Versionen ziehen vom diffusen Licht den Glanzanteil ab (Fresnel, Mehrfachstreuung): Vespera wird dadurch dunkler
  // und matter. Für das alte Bild die drei Stellen wie in 0.147.
  rep('lights_physical_pars_fragment', 'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );', 'reflectedLight.directDiffuse += irradiance * diffuseBRDF;');
  rep('lights_physical_pars_fragment', 'reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;', 'reflectedLight.directSpecular += irradiance * specularBRDF;');
  rep('lights_physical_pars_fragment', 'vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );', 'vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution );');
  C.lights_pars_begin = C.lights_pars_begin.replace(/float getDistanceAttenuation\([^)]*\) \{[\s\S]*?\n\}\n/, `float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	if ( cutoffDistance > 0.0 && decayExponent > 0.0 ) return pow( saturate( - lightDistance / cutoffDistance + 1.0 ), decayExponent );
	return 1.0;
}
`);
}

/* ---------- V29: Matrizen nur neu rechnen, wenn sich etwas bewegt hat ----------
   three.js setzt jede Matrix in jedem Bild neu zusammen (rund 3000 Objekte) und multipliziert sie mit der Matrix der
   Eltern, auch wenn sich nichts bewegt. Hier merkt sich jedes Objekt Lage, Drehung und Größe der letzten Rechnung;
   sind sie gleich, bleibt die Matrix stehen und die Kinder müssen nicht nachgezogen werden. Neu eingehängte Objekte
   rechnen einmal neu (die Eltern könnten andere sein). Das Ergebnis ist bitgleich, nur die Arbeit fällt weg. */
{
  const P = THREE.Object3D.prototype, upd = P.updateMatrix, add = P.add;
  P.updateMatrix = function () {
    const p = this.position, q = this.quaternion, s = this.scale, c = this._mc || (this._mc = new Float64Array(10).fill(NaN));
    if (c[0] === p.x && c[1] === p.y && c[2] === p.z && c[3] === q._x && c[4] === q._y && c[5] === q._z && c[6] === q._w && c[7] === s.x && c[8] === s.y && c[9] === s.z) return;
    c[0] = p.x; c[1] = p.y; c[2] = p.z; c[3] = q._x; c[4] = q._y; c[5] = q._z; c[6] = q._w; c[7] = s.x; c[8] = s.y; c[9] = s.z;
    upd.call(this);
  };
  P.add = function (...objs) { for (const o of objs) if (o && o._mc) o._mc[0] = NaN; return add.apply(this, objs); };
  /* ---------- V77: unsichtbare Äste des Szenenbaums überspringen ----------
     Rund 2500 der 3500 Objekte sind fast immer unsichtbar (Lokale, Boote, Villa und Penthouse aus der Ferne, Schilder).
     three.js läuft trotzdem in jedem Bild durch alle hindurch. Jetzt endet der Lauf an einem unsichtbaren Objekt; es merkt
     sich das und rechnet sich und seine Kinder nach, sobald es wieder sichtbar ist (die Eltern könnten sich bewegt haben).
     Erst nach dem Aufbau eingeschaltet (TREE.skip), damit jede Matrix einmal gerechnet ist. Kameras laufen immer mit. */
  P.updateMatrixWorld = function (force) {
    if (this.visible === false && TREE.skip && this.parent !== null && this.isCamera !== true) { this._mwStale = true; return; }
    if (this._mwStale === true) { this._mwStale = false; force = true; }
    if (this.matrixAutoUpdate) this.updateMatrix();
    if (this.matrixWorldNeedsUpdate || force) {
      if (this.parent === null) this.matrixWorld.copy(this.matrix); else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
      this.matrixWorldNeedsUpdate = false; force = true;
    }
    const ch = this.children;
    for (let i = 0, l = ch.length; i < l; i++) { const c = ch[i]; if (c.matrixWorldAutoUpdate === true || force === true) c.updateMatrixWorld(force); }
  };
}
// V77: Schalter der Grundsanierung; ?alt schaltet beides aus (zum Vergleichen)
export const TREE = { skip: false, single: !/[?&]alt\b/.test(location.search), ok: !/[?&]alt\b/.test(location.search) };
// Zustand, den mehrere Dateien schreiben (frühere gemeinsame Variablen der einen großen Datei)
export const shared = { SINK: undefined, carBodyGeo: undefined, carMesh: undefined, carMeshHi: undefined, carCmp: undefined, carLights: undefined, parkedTimer: undefined, bloomOn: undefined, lastDistrict: undefined, districtTimer: undefined, toastTimer: undefined, sayTimer: undefined, last: undefined, spielMs: 0 };
export const $ = id => document.getElementById(id);

/* ---------- Zufall mit festem Startwert: jede Sitzung dieselbe Stadt ---------- */
export function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const R = mulberry32(19271927);
export const rand = (a = 0, b = 1) => a + (b - a) * R();
export const pick = arr => arr[Math.floor(R() * arr.length)];

/* ---------- Renderer, Szene, Kamera ---------- */
export const canvas = $('c');
// Handys und Tablets (vor allem iPhone/iPad) haben wenig Grafikspeicher: dort kleinere Texturen, weniger Figuren, niedrigere Auflösung
export const MOBILE = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
/* ---------- V38: Qualitätsstufe ----------
   'hoch' (PC) oder 'niedrig' (Handy, schwache Grafikkarten, oder auf Wunsch): die niedrige Stufe lässt die teuren Stimmungs-
   effekte weg oder verkleinert sie (echte Spiegelung im nassen Pflaster, Mondschatten, Niederschlagsmenge, Nebelschichten,
   Scheinwerferkegel, Startauflösung). Festgelegt beim Laden (?qualitaet=niedrig|hoch oder gespeicherte Wahl, Taste K wechselt
   und lädt neu), denn die meisten Dinge entstehen beim Aufbau. */
// Neuaufbau Schritt 2: die Stufe kommt aus einstellungen.js (niedrig, mittel, hoch). 'mittel' baut wie 'hoch' und lässt
// nur einzelne teure Merkmale weg (MERKMALE dort); QUALITY bleibt für den Aufbau 'hoch' oder 'niedrig'.
export const QUALITY = STUFE === 'niedrig' ? 'niedrig' : 'hoch';
export const LOW = QUALITY === 'niedrig';
// V29: Kantenglättung macht der Composer in seinem eigenen Ziel (4x MSAA). Auf der Leinwand landet nur noch ein bildfüllendes
// Rechteck, dort wäre Antialiasing ein zweiter, unsichtbarer Mehrfach-Puffer in voller Größe. Nur die Testbühne (?lab) zeichnet direkt.
export const renderer = new T.WebGLRenderer({ canvas, antialias: !MOBILE && /[?&]lab=/.test(location.search), powerPreference: 'high-performance' });
export const ANISO = Math.min(16, renderer.capabilities.getMaxAnisotropy());
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MOBILE ? 1 : 1.5));
if (THREE_REV >= 152) renderer.outputColorSpace = T.LinearSRGBColorSpace;   // Neuaufbau Schritt 3: Ausgabe wie 0.147
// V36: Shader nicht sofort nach dem Übersetzen abfragen. Die sofortige Fehlerprüfung zwingt den Grafiktreiber, jeden Shader
// einzeln und blockierend fertig zu übersetzen (unter Windows/Direct3D teils Sekunden je Shader, bis Chrome die Grafik abbricht).
// boot.js übersetzt stattdessen alle Shader beim Laden parallel und prüft sie danach selbst. ?shaderlog schaltet die alte Prüfung ein.
renderer.debug.checkShaderErrors = /[?&]shaderlog/.test(location.search);
renderer.setSize(window.innerWidth, window.innerHeight);
export const scene = new T.Scene();
export const FOG_COLOR = new T.Color(0.03, 0.125, 0.142);   // V25: etwas türkiser
export const FOG_DENSITY = 0.00085;
export const TEAL = new T.Color(0.18, 0.62, 0.66);
scene.fog = new T.FogExp2(FOG_COLOR, FOG_DENSITY);
scene.background = FOG_COLOR.clone();
export const camera = new T.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.2, 20000);
camera.rotation.order = 'YXZ';
// V40: umgekehrte Gleitkomma-Tiefe gegen das Flackern ferner Fassadenschichten (src/depth.js); ohne EXT_clip_control bleibt alles wie bisher
setupReverseZ(renderer, camera, T);
/* ---------- V77: durchsichtige, beidseitige Flächen in einem Zug zeichnen ----------
   three.js (r147) zeichnet jedes durchsichtige, beidseitige Teil zweimal (erst Rück-, dann Vorderseiten) und sucht dafür
   in jedem Bild zweimal das passende Shader-Programm neu heraus. Bei Leuchtflächen (additiv, ohne Tiefenschreiben) und bei
   ebenen Scheiben ist das Ergebnis in einem Zug dasselbe: die Summe hängt nicht von der Reihenfolge ab, und von einer
   ebenen Fläche ist immer nur eine Seite zu sehen. Das spart je Teil einen Zeichenaufruf und zwei Programmsuchen, dazu
   die beiden einseitigen Shader-Fassungen, die sonst beim ersten Anblick übersetzt wurden. */
{
  let one = null;
  T.Material.prototype.onBeforeRender = function (r, sc, cam, geo) {
    one = TREE.single && this.transparent === true && this.side === T.DoubleSide && this.depthWrite === false
      && (this.blending === T.AdditiveBlending || geo.type === 'PlaneGeometry') ? this : null;
  };
  const rbd = renderer.renderBufferDirect;
  renderer.renderBufferDirect = function (cam, sc, geo, mat, obj, grp) {
    if (mat === one) {
      if (mat.side === T.BackSide) return;        // erster der beiden Züge entfällt
      one = null; mat.side = T.DoubleSide; mat.version -= 2;   // three hat die Fassung zweimal hochgezählt: zurück, nichts hat sich geändert
    }
    rbd(cam, sc, geo, mat, obj, grp);
  };
}

export const MOON_DIR = new T.Vector3(-0.42, 0.42, -0.8).normalize();
export const U = {
  uTime: { value: 0 },
  uLens: { value: 0 },
  uMood: { value: new T.Vector4(1, 1, 1, 1) },   // V99: Farbstimmung des Viertels (rgb-Faktor, Sättigung), performance.js
  uDof: { value: 0 },   // V99: Tiefenschärfe im Gespräch (0 aus, 1 voll)   // V98: Tropfen auf der Kamera (0 trocken, 1 voll), performance.js
  uInside: { value: 0 },   // V67: 0 draußen, 1 in Belmont und Penthouse (Tonkurve in bloom.js)
  uFogColor: { value: FOG_COLOR },
  uFogDensity: { value: FOG_DENSITY },
  uMoonDir: { value: MOON_DIR },
  uScale: { value: 600 },
  uCam: { value: new T.Vector3() },
  uTeal: { value: TEAL },
  uVilla: { value: new T.Vector3(0, -1000, 0) },
  uVillaRot: { value: new T.Vector3(1, 0, 0) },   // V33: cos/sin der Villendrehung, z = 1 wenn gebaut (Gelände im Haus wird verworfen)
  uInside: { value: 0 },
  uWind: { value: new T.Vector4(0.8, 0.6, 4, 0) },   // Windrichtung (x, z), Stärke in m/s, Böe
  uBrick: { value: new T.DataTexture(new Uint8Array([120, 70, 55, 255]), 1, 1) }, // V21: Foto-Backstein für die Fassaden (assets/textures), kommt per applyTextures
  uBrickOn: { value: 0 },
  uStone: { value: new T.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1) }, // V23: Foto-Gestein (ambientCG Rock020) als Feinstruktur für Quader, Kalk- und Sandstein, Granit
  uStoneOn: { value: 0 },
  // V115: Verwitterung (R Risse, G Schmutz, B Feinstruktur) für texturen.js und den Fassaden-Shader; Platzhalter = heil, mittlerer Schmutz
  uWear: { value: new T.DataTexture(new Uint8Array([255, 128, 128, 255]), 1, 1) }, uWearOn: { value: 0 },
  // V25 · Polarnacht und Wetter (atmosphere.js): Regen, Schnee, Eisglitzern, Nässe und Schneedecke am Boden, Polarlicht, Bewölkung, Mondphase
  uRain: { value: 0 }, uSnow: { value: 0 }, uFrost: { value: 0 }, uWet: { value: 0.3 }, uSnowCover: { value: 0.4 },
  uAurora: { value: 0.4 }, uCloud: { value: 0.3 }, uMoonPhase: { value: 0.5 }, uMoonLit: { value: 1 }, uMist: { value: 1 },
  uStreetRefl: { value: 0 },
  // V54 · Wetter: Schneesturm (0..1), Eisblumen auf den Fenstern (0..1), eigene Uhr des Polarlichts (läuft im starken Polarlicht schneller),
  // Windweg (aufsummiert, damit Flocken, Fahnen und Gras beim Auffrischen nicht springen): x/z Drift in m, y Fallweg der Flocken, w Windlauf (∫ Stärke dt)
  uStorm: { value: 0 }, uIce: { value: 0.15 }, uAuroraT: { value: 0 }, uDrift: { value: new T.Vector4(0, 0, 0, 0) }, uGustRun: { value: 0 },
  uGlacier: { value: [new T.Vector4(0, 0, 0, 0), new T.Vector4(0, 0, 0, 0)] },   // V44: zwei Gletscher (Winkel, Breite, Uferabstand, an) für den Geländeshader
  uRevZ: { value: REVZ.on ? 1 : 0 },   // V40: Himmel ganz hinten (z = 0 statt w)
  // V30: die nächsten Straßenlaternen (xyz = Leuchtkopf, w = Stärke) für warmes Licht und Glanz auf dem Pflaster (streetDetail)
  uLamps: { value: Array.from({ length: 16 }, () => new T.Vector4(0, -1000, 0, 0)) },
  uLampGrid: { value: null }, uLampBox: { value: new T.Vector4(0, 0, 0, 0) },   // Neuaufbau Schritt 7: Laternenlicht-Raster (lampenlicht.js)
  uRoofMap: { value: new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1) }, uRoofBox: { value: new T.Vector4(-1200, -1200, 2400, 255) },
};
U.uRoofMap.value.needsUpdate = true;
U.uBrick.value.needsUpdate = true; U.uStone.value.needsUpdate = true; U.uWear.value.needsUpdate = true;

/* ---------- V25: Bodennebel ----------
   Zum gewohnten Dunst (FogExp2) kommt ein Nebel, der am Boden dicht ist und nach oben ausdünnt (Skalenhöhe 16 m):
   die Straßen liegen im türkisen Schleier, die Türme ragen heraus. Integral der Dichte entlang des Sehstrahls.
   Gilt für alle eingebauten Materialien (Fog-Chunks unten) und die eigenen Shader (FOG_GLSL). */
// V27: Bodennebel dichter (FOG_K 7 -> 12) und flacher (Skalenhöhe 16 -> 14 m), der gleichmäßige Dunst schwächer (FOG_E2 0,75):
// die Straßen versinken früher im Türkis, die Türme und die ferne Silhouette bleiben so sichtbar wie vorher.
// fogOptical() rechnet dasselbe auf der CPU (performance.js blendet damit aus, was im Nebel ohnehin verschwindet).
// V30: Bodennebel setzt erst nach einigen Metern voll ein (wirksamer Weg d - FOG_NEAR·(1 - e^(-d/FOG_NEAR))): der Boden zu Füßen
// bleibt lesbar, in der Ferne fehlen nur FOG_NEAR Meter Nebel, die Stimmung bleibt.
export const FOG_K = 12.0, FOG_SH = 14.0, FOG_E2 = 0.75, FOG_NEAR = 14.0;
export const FOG_GLSL = `
float vespHF(float d, float y, float cy, float dens){
  float a = max(cy + 2.0, 0.0), b = max(y + 2.0, 0.0), ea = exp(-a / ${FOG_SH.toFixed(1)}), eb = exp(-b / ${FOG_SH.toFixed(1)}), dy = b - a;
  float avg = abs(dy) < 0.05 ? ea : ${FOG_SH.toFixed(1)} * (ea - eb) / dy;
  float dn = d - ${FOG_NEAR.toFixed(1)} * (1.0 - exp(-d / ${FOG_NEAR.toFixed(1)}));   // V30: die ersten Meter fast klar
  return dens * ${FOG_K.toFixed(2)} * dn * avg;
}
float vespFog(float d, float y, float cy, float dens, float k){ return clamp(1.0 - exp(-dens*dens*d*d*k*${FOG_E2.toFixed(2)} - vespHF(d, y, cy, dens)), 0.0, 1.0); }
`;
// optische Tiefe des Nebels zwischen Kamera (Höhe cy) und einem Punkt in Abstand d und Höhe y (wie vespFog mit k = 1)
export function fogOptical(d, y, cy, dens) {
  const a = Math.max(cy + 2, 0), b = Math.max(y + 2, 0), ea = Math.exp(-a / FOG_SH), eb = Math.exp(-b / FOG_SH), dy = b - a;
  const avg = Math.abs(dy) < 0.05 ? ea : FOG_SH * (ea - eb) / dy;
  const dn = d - FOG_NEAR * (1 - Math.exp(-d / FOG_NEAR));
  return dens * dens * d * d * FOG_E2 + dens * FOG_K * dn * avg;
}
// Abstand, ab dem ein Punkt in Höhe y zu mehr als 98,5 % im Nebel liegt (optische Tiefe 4,2); quadratische Gleichung in d
export function fogHideDist(y, cy, dens) {
  // V30: Bodennebel wirkt auf d - FOG_NEAR (der e-Rest ist in dieser Entfernung vernachlässigbar, er blendet höchstens etwas später aus)
  const a = dens * dens * FOG_E2, b = (fogOptical(1, y, cy, dens) - a) / (1 - FOG_NEAR * (1 - Math.exp(-1 / FOG_NEAR))), c = 4.2 + b * FOG_NEAR;
  return a > 1e-12 ? (-b + Math.sqrt(b * b + 4 * a * c)) / (2 * a) : c / Math.max(b, 1e-9);
}
export const FOGVIS = { ped: 1e9, low: 1e9, tall: 1e9, cap: 1e9 };   // V34: cap = Sichtweite aus geschlossenen Innenräumen (Belmont-Sockel)
// V31: der Abstand wird je Bildpunkt aus der (linear interpolierbaren) Blickraum-Lage gerechnet. Vorher kam length() je Ecke und wurde
// über das Dreieck gemittelt: auf dem Straßenboden (wenige riesige Dreiecke bis an die Küste) lag so überall der Abstand der fernen
// Ecken an, die Fahrbahn versank bis vor die Füße in flachem Türkis.
T.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
  varying vec3 vFogP; varying float vFogWY;
#endif`;
T.ShaderChunk.fog_vertex = `#ifdef USE_FOG
  vFogP = mvPosition.xyz;   // V27: echter Abstand statt Bildtiefe (Nebel dreht nicht mehr mit dem Blick, Ausblenden im Nebel wird exakt)
  vFogWY = ((mvPosition.xyz - viewMatrix[3].xyz) * mat3(viewMatrix)).y;
#endif`;
T.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor; varying vec3 vFogP; varying float vFogWY;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear; uniform float fogFar;
  #endif
  ${FOG_GLSL}
#endif`;
// Leuchtende (additive) Flächen verblassen im Nebel, statt die Nebelfarbe aufzuaddieren (FOG_ADD setzt atmosphere.js)
T.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  float vFogDepth = length(vFogP);
  #ifdef FOG_EXP2
    float fogFactor = vespFog(vFogDepth, vFogWY, cameraPosition.y, fogDensity, 1.0);
  #else
    float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
  #endif
  #ifdef FOG_ADD
    gl_FragColor.rgb *= 1.0 - fogFactor;
  #else
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
  #endif
#endif`;

/* ---------- V30: Schnee auf allem, was im Freien nach oben zeigt ----------
   Polarnacht: eine leichte Schneedecke liegt immer (uSnowCover hat in atmosphere.js eine Untergrenze), bei Schneefall wird sie dicker.
   snowy(mat, k, still) legt sie auf ein Standardmaterial: auf Flächen mit Normale nach oben, fleckig nach Weltlage (still = false:
   ohne Flecken, für Dinge, die sich bewegen wie Autos). Nur für Außenmaterialien verwenden, sonst schneit es in die Räume. */
// V97: Schnee auf der Stadt: auch Fassadenschmuck, Stadtmobiliar, Laternen am Bahndamm, Eingänge und Arbeiterhäuser tragen Schnee,
// er glitzert aus der Nähe, an der Wetterseite der Wände klebt angewehter Schnee, am Fuß der Häuser liegen Schneewehen.
// ?schnee=aus = Stand V96 (der alte Schnee auf Dächern, Simsen, Laternen und Autos bleibt).
// V98: Regen auf Glas: Tropfen und Rinnsale an Autoscheiben und Fenstern, im Flug Tropfen auf der Kamera (uLens). ?regenglas=aus = Stand V97.
// V99: Kino-Look: weicheres Nachleuchten, Filmkorn, Tiefenschärfe in Gesprächen (Mitte scharf, Rand weich), Farbstimmung je Viertel. ?kino=aus = Stand V98.
// V100: Fassaden aus der Nähe: Steinkorn, ausgebrochene Kanten, Reif in den Fugen, Salzränder und Abrieb am Sockel, gravierte Goldbänder. ?nah=aus = Stand V99.
// V101: Glas-Spiegelung an Türmen: Fensterglas spiegelt Polarlicht, Sterne, Mond und die erleuchtete Stadt. ?glasspiegel=aus = Stand V100.
// V104: Stoffe: Samt mit hellem Flor, Seide mit wanderndem Glanzband, Leder mit Poren und abgegriffenem Glanz, Pelz mit Unterwolle und Grannen. ?stoffe=aus = Stand V103.
export const STOFFE = an('stoffe');
export const HAUT = an('haut');   // V119: Hautrand, Augenglanz, weicheres Hautlicht
export const GLASSPIEGEL = an('glasspiegel');
export const NAH = an('nah');
export const KINO = an('kino');
export const REGENGLAS = an('regenglas');
export const SCHNEE = an('schnee');
export const snowyNeu = (mat, k, still, minY) => SCHNEE ? snowy(mat, k, still, minY) : mat;
// minY (V97): unterhalb dieser Höhe kein Schnee (Teppiche und Stufen vor den Portalen werden freigekehrt)
export function snowy(mat, k = 1, still = true, minY = -1e4) {
  const prev = mat.onBeforeCompile, pk = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(mat, sh, r);
    sh.uniforms.uSnowCover = U.uSnowCover;
    sh.fragmentShader = 'uniform float uSnowCover;\n' + sh.fragmentShader.replace('#include <lights_physical_fragment>', `{
      vec3 snN = (vec4(normal, 0.0) * viewMatrix).xyz;
      vec3 snP = (vec4(-vViewPosition - viewMatrix[3].xyz, 0.0) * viewMatrix).xyz;
      float snA = clamp(0.3 + 0.75 * uSnowCover, 0.0, 1.0) * ${k.toFixed(2)};
      ${still ? `vec2 snQ = snP.xz * 1.7; vec2 snI = floor(snQ), snF = fract(snQ); snF = snF * snF * (3.0 - 2.0 * snF);
      #define SNH(v) fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453)
      float snNo = mix(mix(SNH(snI), SNH(snI + vec2(1.0, 0.0)), snF.x), mix(SNH(snI + vec2(0.0, 1.0)), SNH(snI + vec2(1.0, 1.0)), snF.x), snF.y);
      #undef SNH` : 'float snNo = 0.6;'}
      float snK = smoothstep(0.5 - 0.25 * snA, 0.85 - 0.2 * snA, snN.y) * smoothstep(0.15, 0.45, snA + snNo * 0.5 - 0.25);
      snK *= snA${minY > -1e3 ? ` * smoothstep(${minY.toFixed(2)}, ${(minY + 0.15).toFixed(2)}, snP.y)` : ''};
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.78, 0.88), snK);
      ${SCHNEE && still ? `// V97: Glitzern aus der Nähe (feste Körner, nur bis etwa 12 m, damit es in der Ferne nicht rauscht)
      vec2 snGi = floor(snP.xz * 28.0);
      float snG = step(0.993, fract(sin(dot(snGi, vec2(12.9898, 78.233))) * 43758.5453)) * (1.0 - smoothstep(6.0, 12.0, length(vViewPosition)));
      totalEmissiveRadiance += vec3(0.55, 0.65, 0.85) * snG * snK * (0.6 + 0.4 * sin(dot(snGi, vec2(3.1, 1.7)) + dot(normalize(vViewPosition), vec3(9.0))));` : ''}
      roughnessFactor = mix(roughnessFactor, 0.7, snK); metalnessFactor = mix(metalnessFactor, 0.0, snK);
    }
    #include <lights_physical_fragment>`);
  };
  mat.customProgramCacheKey = () => pk + '|snow' + k + still + minY;
  return mat;
}

export const hemi = new T.HemisphereLight(new T.Color(0.1, 0.18, 0.3), new T.Color(0.12, 0.42, 0.44), 0.9);
scene.add(hemi);
export const moonLight = new T.DirectionalLight(new T.Color(0.55, 0.6, 0.9), 0.45);
moonLight.position.copy(MOON_DIR).multiplyScalar(1000);
scene.add(moonLight);

/* ---------- Kleine Helfer ---------- */
// Hülle um dieselben Puffer: Attribute ergänzen, ohne das (vielleicht mehrfach benutzte) Original zu verändern
export function geoView(g) { const h = new T.BufferGeometry(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); h.setIndex(g.index); h.userData = g.userData; return h; }
// V29: Teile behalten ihren Index (vorher wurde jedes Teil erst in lose Dreiecke zerlegt). Gleiche Dreiecke in
// gleicher Reihenfolge, aber jede Ecke nur einmal gespeichert. Teile ohne Index bekommen einen fortlaufenden.
// Wer nach dem Zusammenfügen Werte je Teil setzt, zählt mit g.attributes.position.count des Teils (wie bisher).
// Attribut an Stelle o (in Ecken) kopieren; verschränkte oder längere Puffer (glTF) Wert für Wert
const _getC = ['getX', 'getY', 'getZ', 'getW'];
function putAttr(dst, a, o, s) {
  if (!a.isInterleavedBufferAttribute && a.array.length === a.count * s) { dst.set(a.array, o * s); return; }
  for (let i = 0; i < a.count; i++) for (let c = 0; c < s; c++) dst[(o + i) * s + c] = a[_getC[c]](i);
}
export function mergeGeos(geos) {
  let n = 0, ni = 0;
  for (const g of geos) { const c = g.attributes.position.count; n += c; ni += g.index ? g.index.count : c; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = n > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let o = 0, oi = 0;
  const movs = [];
  for (const g of geos) {
    const c = g.attributes.position.count;
    if (g.userData && g.userData.mov) movs.push([g.userData.mov, o, c, oi, g.index ? g.index.count : c]);   // V52: bewegliche Möbel merken sich ihren Eckenbereich (V54: auch den Indexbereich)
    putAttr(pos, g.attributes.position, o, 3);
    putAttr(nor, g.attributes.normal, o, 3);
    if (g.attributes.uv) putAttr(uv, g.attributes.uv, o, 2);
    if (g.index) { const I = g.index.array; for (let k = 0; k < I.length; k++) idx[oi + k] = I[k] + o; oi += I.length; }
    else { for (let k = 0; k < c; k++) idx[oi + k] = o + k; oi += c; }
    o += c;
  }
  const m = new T.BufferGeometry();
  for (const [mv, o2, c2, io, ic] of movs) mv.e.ranges.push({ geo: m, role: mv.role, key: mv.key, o: o2, c: c2, io, ic });
  m.setAttribute('position', new T.BufferAttribute(pos, 3));
  m.setAttribute('normal', new T.BufferAttribute(nor, 3));
  m.setAttribute('uv', new T.BufferAttribute(uv, 2));
  // V30: eigene Attribute, die alle Teile tragen (z. B. aRect der Bürgersteige), mitnehmen; vorher gingen sie verloren
  for (const k in geos[0].attributes) {
    if (!/^a[A-Z]/.test(k)) continue;   // nur eigene Shader-Attribute; color/tangent/uv2 aus Modellen bleiben wie bisher weg
    const s = geos[0].attributes[k].itemSize;
    if (geos.some(g => !g.attributes[k] || g.attributes[k].itemSize !== s)) continue;
    const arr = new Float32Array(n * s); o = 0;
    for (const g of geos) { putAttr(arr, g.attributes[k], o, s); o += g.attributes.position.count; }
    m.setAttribute(k, new T.BufferAttribute(arr, s));
  }
  m.setIndex(new T.BufferAttribute(idx, 1));
  return m;
}
// V29: feste Einzelteile einer Gruppe je Material zu einem Netz verschmelzen (ein Draw Call statt Dutzender).
// Nur undurchsichtige Teile ohne eigene Bewegung; die Lage jedes Teils relativ zur Gruppe wird in die Geometrie gerechnet.
export function bakeGroup(grp) {
  grp.updateMatrixWorld(true);
  const inv = new T.Matrix4().copy(grp.matrixWorld).invert(), by = new Map(), rm = [];
  grp.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.material.transparent || Array.isArray(o.material) || !o.geometry.attributes.normal) return;
    const g = o.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    (by.get(o.material) || by.set(o.material, []).get(o.material)).push(g); rm.push(o);
  });
  for (const o of rm) o.parent.remove(o);
  grp.traverse(o => { if (o.isGroup && o !== grp && !o.children.length) rm.push(o); });
  for (const o of rm) if (o.parent) o.parent.remove(o);
  for (const [mat, list] of by) grp.add(new T.Mesh(mergeGeos(list), mat));
}
// V64: Bildschirmmarken (Aufgaben, Bekanntschaften, Wetter) nur anfassen, wenn sich Lage oder Sichtbarkeit wirklich ändern;
// jede Änderung am Stil lässt den Browser Stil und Lage der Seite neu rechnen, und das lief vorher in jedem Bild für jede Marke
export function markPos(el, left, top) {
  if (el.hidden) el.hidden = false;
  const l = left.toFixed(0), t = top.toFixed(0);
  if (el._ml !== l) { el._ml = l; el.style.left = l + 'px'; }
  if (el._mt !== t) { el._mt = t; el.style.top = t + 'px'; }
}
// V64: Leinwand nach dem Hochladen freigeben. Eine fertig gezeichnete Leinwand liegt sonst ein zweites Mal im Speicher (in Chrome
// mit Grafikbeschleunigung sogar im Grafikspeicher), obwohl die Grafikkarte längst ihre eigene Kopie hat. Nur für Texturen, die nie
// neu gezeichnet und nicht geklont werden (Schilder, Bodenstoffe aus texSet); ein Verlust der Grafik wird nicht wiederhergestellt.
export function freeAfterUpload(t) {
  t.onUpdate = () => { const c = t.image; if (c && c.getContext) { c.width = c.height = 1; } t.onUpdate = null; };
  return t;
}
// Texturen werden mit doppelter Auflösung gezeichnet, solange sie nicht zu groß werden (scharfe Schrift und Böden)
export function canvasTex(w, h, draw) {
  // V34: höchstens doppelte Auflösung und nur für kleine Leinwände. Vorher bis dreifach (512² wurde 1536²) und große Böden doppelt
  // (4096 x 2220): zusammen rund 1,7 GB Grafikspeicher plus 1,3 GB Leinwände, daran stürzte der Browser im Belmont ab.
  const S = MOBILE ? (w * h > 1000000 ? 0.5 : 1) : w * h <= 300000 && Math.max(w, h) * 2 <= renderer.capabilities.maxTextureSize ? 2 : 1;
  const c = document.createElement('canvas'); c.width = w * S; c.height = h * S;
  const g = c.getContext('2d'); g.scale(S, S);
  draw(g, w, h);
  const t = new T.CanvasTexture(c);
  t.anisotropy = ANISO;
  return t;
}
