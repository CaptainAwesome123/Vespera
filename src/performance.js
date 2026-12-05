import { updateClutterHouses } from './clutter.js';
import { updateChunks, layers } from './chunks.js';
import { UNTER } from './unter-hook.js';
import { shared, T, scene, camera, MOBILE, LOW, renderer, U, FOG_DENSITY, hemi, moonLight, $, FOGVIS, fogHideDist, REVZ, TREE, REGENGLAS, KINO } from './core.js';
import { skipDepthResolve } from './depth.js';
import { updateIndustry, updateShops } from './shops.js';
import { inBelmont, interiorCrowd, updateBelmontDoor } from './belmont.js';
import { inPenthouse, updatePenthouse } from './penthouse.js';
import { updatePentStaff } from './haushalt.js';
import { updateCrystal, crystalAura } from './crystal.js';
import { WATER_Y, updateInterior } from './dance.js';
import { REFL, updateWaves, harborWater, renderReflection } from './water.js';
import { updatePort, carryPlayer, VILLA, terrainHeight } from './harbour.js';
import { updateVilla, updateParked, updateLampLod, updateTreeLod, viewPlanes } from './serpentine.js';
import { inVillaHouse, updateVillaZones } from './villa.js';
import { inImperial, IMP, HELM, impHelmInput, impHelmCamera } from './imperial.js';
import { updatePedestrians, CLOCK, citizenNear, citizenDoing } from './ragdoll.js';
import { updateBeamSpots } from './airships.js';
import { updateCarLights } from './carlight.js';
import { updateLichtschatten } from './lichtschatten.js';
import { updateSchwaden } from './schwaden.js';
import { updateRaumspiegel } from './raumspiegel.js';
import { updateCars, updateTrucks } from './traffic.js';
import { BAHN } from './bahn-hook.js';   // V63: Straßenbahn und Hochbahn (src/bahn.js)
import { player, updatePlayer, EYE } from './player.js';
import { updateVenues } from './venues.js';
import { updateOrte } from './orte.js';
import { updateGala } from './gala.js';
import { DRIVE, updateCarScenes, updateCarReturns, carSceneObstacles } from './eating.js';
import { updateDrive, updateVehicleWorld, driveCamera } from './driving.js';
import { updateWind, WIND, windName } from './wind.js';
import { BOAT, updateBoatInput, updateBoat, boatCamera, districtAt, showDistrict, drawMap } from './boat.js';
import { updateInteract, updateAudio } from './music.js';
import { composer, resize, bloomPass } from './bloom.js';
import { playing, paused } from './input.js';
import { updateShips, skyline, shipDefs } from './main.js';
import { DINE } from './venues.js';
import { PM, updatePlayerModel, thirdPersonCamera } from './player-model.js';
import { ATMO, updateAtmosphere } from './atmosphere.js';
import { updateLoose, updateSpawns } from './physics.js';
import { updatePowers, powersCamera } from './powers.js';
import { KRAEFTE, updateKraefte } from './kraefte.js';
import { updateEnergy } from './energy.js';
import { updateAwe } from './awe.js';
import { system, runSystems, systemKosten, systemMessung, SYS } from './systeme.js';
import { STUFE, STUFE_NAME } from './einstellungen.js';   // Neuaufbau Schritt 2

/* =====================================================================
   LEISTUNG: Lichter-Pool, Sichtweiten für Details, adaptive Auflösung
   ===================================================================== */
// Punktlichter kosten auf jedem beleuchteten Material. Deshalb gibt es nur vier echte
// Lichter, die jeweils zu den nächstgelegenen Lichtquellen wandern und weich einblenden.
export const LIGHTS = [], lightPool = [];
export function addLight(color, i, d, decay, x, y, z, inside = false) { LIGHTS.push({ p: new T.Vector3(x, y, z), c: color, i, d, decay, inside }); }
export function buildLightPool() {
  for (let k = 0; k < 4; k++) { const l = new T.PointLight(0xffc27a, 0, 50, 1.6); l.userData = { a: null, w: 0 }; scene.add(l); lightPool.push(l); }
}
export let lightTimer = 0;
const _ranked = [], _rankK = [];
export function updateLights(dt) {
  if ((lightTimer -= dt) <= 0) {
    lightTimer = 0.2;
    const cp = camera.position, ins = playing && (inBelmont(player.p.x, player.p.z, player.p.y) || inPenthouse(player.p));
    // die nächsten (Abstand im Verhältnis zur Reichweite) ohne Zwischenlisten: Einfügen in eine kurze sortierte Liste
    const ranked = _ranked, rk = _rankK, N = lightPool.length; ranked.length = 0;
    for (const a of LIGHTS) {
      if (a.inside !== ins) continue;
      const k = cp.distanceTo(a.p) / a.d; if (k >= 1.5) continue;
      let i = ranked.length; if (i === N && k >= rk[N - 1]) continue;
      if (i === N) i--;
      while (i > 0 && rk[i - 1] > k) { ranked[i] = ranked[i - 1]; rk[i] = rk[i - 1]; i--; }
      ranked[i] = a; rk[i] = k;
    }
    for (const l of lightPool) if (l.userData.a && !ranked.includes(l.userData.a)) l.userData.a = null;
    for (const a of ranked) if (!lightPool.some(l => l.userData.a === a)) {
      const l = lightPool.find(l => !l.userData.a); if (!l) break;
      l.userData.a = a; l.userData.w = 0; l.position.copy(a.p); l.color.set(a.c); l.distance = a.d; l.decay = a.decay;
    }
  }
  for (const l of lightPool) { const u = l.userData; u.w = u.a ? Math.min(1, u.w + dt * 2.5) : 0; l.intensity = u.a ? u.a.i * u.w : 0; }
  // V118: uInside setzt nur noch der Bildlauf unten (mit Villa, Luftschiff, Verstecken); hier zog es in der Villa zurück auf 0
}
// Kleine Einzelteile (Schilder, Leuchten, Zierrat) werden in großer Entfernung ausgeblendet
export const detailCull = [];
export const HANDY_DET = { k: 1 };   // V75: der Handy-Wächter (handy.js) verkürzt die Sichtweite der Einzelteile in den Sparstufen
export function collectDetails() {
  const sp = new T.Sphere();
  for (const o of scene.children) {
    if (!o.isMesh || o.isInstancedMesh || o.frustumCulled === false) continue;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    o.updateMatrixWorld(); sp.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
    if (sp.radius > 30) continue;
    // V75: am Handy/iPad schon ab 170 m (Leuchtschilder, Zierrat): jedes Teil ist ein eigener Zeichenaufruf, und die kosten in Safari viel
    detailCull.push({ o, p: sp.center.clone(), d2: (MOBILE ? 170 + sp.radius * 18 : 320 + sp.radius * 30) ** 2 });
  }
}
export let cullTimer = 0;
export function updateDetails(dt) {
  if ((cullTimer -= dt) > 0) return;
  cullTimer = 0.3;
  const cp = camera.position, k = (1 + Math.max(0, cp.y - 60) / 200) * HANDY_DET.k;
  for (const d of detailCull) d.o.visible = d.p.distanceToSquared(cp) < d.d2 * k * k;
}
/* ---------- V27: was im Bodennebel verschwindet, wird nicht mehr gezeichnet ----------
   Dichter Nebel allein spart keine Rechenzeit: die Grafikkarte zeichnet alles und färbt es dann türkis.
   Erst wenn man weiß, ab welchem Abstand etwas vollständig im Nebel liegt, kann man es weglassen.
   fogHideDist (core.js) rechnet das mit derselben Formel wie die Shader, getrennt nach Höhe der Dinge:
   Menschen und Autos (2 m), Möbel und Läden (5 m), Laternen und Bäume (10 m). Türme und Silhouette
   ragen aus dem Bodennebel heraus und bleiben immer stehen. Von oben (Flug, Villa) ist der Nebel dünn,
   dann greift nichts davon. */
// V57: auch der Kleinkram (V53) und die Gassen im Arbeiterviertel (V46, Wäscheleinen und Rohre an den Wänden: hoch)
export const FOGCULL = { t: 0, low: new Set(['furniture', 'goods', 'shops', 'props', 'deco', 'clutter']), tall: new Set(['lamps', 'decoFar', 'arbeiter']), hidden: 0 };
export function updateFogCull(dt) {
  if ((FOGCULL.t -= dt) > 0) return;
  FOGCULL.t = 0.3;
  const cp = camera.position, dens = U.uFogDensity.value;
  FOGVIS.ped = fogHideDist(2, cp.y, dens) + 4; FOGVIS.low = fogHideDist(5, cp.y, dens) + 6; FOGVIS.tall = fogHideDist(10, cp.y, dens) + 8;
  let hid = 0;
  for (const L of layers) {
    // V71: aus dem Belmont heraus (FOGVIS.cap) auch Laternen, Läden, Möbel und Zierrat nur bis zur Sichtweite durchs Portal
    let lim = FOGCULL.tall.has(L.name) ? FOGVIS.tall : FOGCULL.low.has(L.name) ? FOGVIS.low : 0; if (!lim) continue;
    lim = Math.min(lim, FOGVIS.cap);
    for (const rec of L.chunks.values()) if (rec.obj) {
      const x0 = rec.cx * L.size, z0 = rec.cz * L.size, dx = Math.max(x0 - cp.x, 0, cp.x - x0 - L.size), dz = Math.max(z0 - cp.z, 0, cp.z - z0 - L.size);
      rec.fogVis = dx * dx + dz * dz < lim * lim; if (!rec.fogVis) { rec.obj.visible = false; hid++; }   // V77: sichtbar schaltet updateChunkView
    }
  }
  FOGCULL.hidden = hid;
}
/* ---------- V77: Zellen der Welt, die nicht im Blickfeld liegen, werden nicht gezeichnet ----------
   Laternen, Stadtmöbel, Waren, Kleinkram, Läden, Fassadenschmuck und Gassen sind Instanzen und verschmolzene Netze ohne
   eigene Sichtprüfung: bisher ging jede geladene Zelle im Umkreis an die Grafikkarte, auch die hinter dem Rücken. Jede Zelle
   bekommt einmal einen Quader um alles, was sie wirklich enthält (auch überstehende Gesimse und Gassen); liegt er außerhalb
   der vier Seitenflächen des Blickfelds, bleibt die Zelle unsichtbar. Im Umkreis von 60 m bleibt alles wie bisher (Schatten),
   der Quader gilt gespiegelt auch für das Spiegelbild im nassen Pflaster. */
const _cs = new T.Vector3();
function chunkBox(obj) {
  const b = { x0: 1e9, y0: 1e9, z0: 1e9, x1: -1e9, y1: -1e9, z1: -1e9, n: obj.children.length, bad: false };
  const grow = (x, y, z, r) => { if (!(r >= 0) || !isFinite(x + y + z + r)) { b.bad = true; return; } b.x0 = Math.min(b.x0, x - r); b.y0 = Math.min(b.y0, y - r); b.z0 = Math.min(b.z0, z - r); b.x1 = Math.max(b.x1, x + r); b.y1 = Math.max(b.y1, y + r); b.z1 = Math.max(b.z1, z + r); };
  obj.updateMatrixWorld(true);
  obj.traverse(o => {
    const g = o.geometry; if (!g || b.bad) return;
    if (g.isInstancedBufferGeometry || o.isSkinnedMesh) { b.bad = true; return; }
    if (!g.boundingSphere) g.computeBoundingSphere();
    const s = g.boundingSphere, w = o.matrixWorld.elements, ws = Math.sqrt(Math.max(w[0] * w[0] + w[1] * w[1] + w[2] * w[2], w[4] * w[4] + w[5] * w[5] + w[6] * w[6], w[8] * w[8] + w[9] * w[9] + w[10] * w[10]));
    if (o.isInstancedMesh) {
      const a = o.instanceMatrix.array, c = s.center;
      for (let i = 0; i < o.count; i++) {
        const k = i * 16, sc = Math.sqrt(Math.max(a[k] * a[k] + a[k + 1] * a[k + 1] + a[k + 2] * a[k + 2], a[k + 4] * a[k + 4] + a[k + 5] * a[k + 5] + a[k + 6] * a[k + 6], a[k + 8] * a[k + 8] + a[k + 9] * a[k + 9] + a[k + 10] * a[k + 10]));
        _cs.set(a[k] * c.x + a[k + 4] * c.y + a[k + 8] * c.z + a[k + 12], a[k + 1] * c.x + a[k + 5] * c.y + a[k + 9] * c.z + a[k + 13], a[k + 2] * c.x + a[k + 6] * c.y + a[k + 10] * c.z + a[k + 14]).applyMatrix4(o.matrixWorld);
        grow(_cs.x, _cs.y, _cs.z, s.radius * sc * ws);
      }
    } else { _cs.copy(s.center).applyMatrix4(o.matrixWorld); grow(_cs.x, _cs.y, _cs.z, s.radius * ws); }
  });
  if (b.x1 < b.x0) b.bad = true;
  // 3 m Rand (Windbewegung, Lichtschein); in der Höhe gespiegelt, damit derselbe Quader für das Spiegelbild stimmt
  b.x0 -= 3; b.z0 -= 3; b.x1 += 3; b.z1 += 3; const h = Math.max(Math.abs(b.y0), Math.abs(b.y1)) + 3; b.y0 = -h; b.y1 = h;
  return b;
}
export function boxOutOfView(P, b) {
  for (let i = 0; i < 16; i += 4) {
    const nx = P[i], ny = P[i + 1], nz = P[i + 2];
    if (nx * (nx > 0 ? b.x1 : b.x0) + ny * (ny > 0 ? b.y1 : b.y0) + nz * (nz > 0 ? b.z1 : b.z0) + P[i + 3] < 0) return true;
  }
  return false;
}
export const VIEWCULL = { skip: new Set(['props']), hidden: 0 };
export function updateChunkView() {
  const P = TREE.ok ? viewPlanes() : null, cp = camera.position; let hid = 0;
  for (const L of layers) {
    const cull = P !== null && !VIEWCULL.skip.has(L.name);
    for (const rec of L.chunks.values()) {
      const o = rec.obj; if (!o) continue;
      let v = rec.fogVis !== false;
      if (v && cull) {
        let b = o.userData.vbox; if (!b || b.n !== o.children.length) b = o.userData.vbox = chunkBox(o);
        if (!b.bad) {
          const dx = Math.max(b.x0 - cp.x, 0, cp.x - b.x1), dz = Math.max(b.z0 - cp.z, 0, cp.z - b.z1);
          if (dx * dx + dz * dz > 3600 && boxOutOfView(P, b)) v = false;
        }
      }
      if (o.visible !== v) o.visible = v;
      if (!v) hid++;
    }
  }
  VIEWCULL.hidden = hid;
}
// Auflösung passt sich der Bildrate an: unter etwa 42 Bildern pro Sekunde eine Stufe tiefer,
// bei ruhigem Lauf langsam wieder höher, aber nie über eine Stufe, die schon zu langsam war.
export const PR_DEV = window.devicePixelRatio || 1, PR_MAX = MOBILE ? Math.min(1.5, PR_DEV) : Math.min(2, Math.max(PR_DEV, 1) * 1.6);
export const PR_LEVELS = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.15, 1.3, 1.5, 1.75, 2].filter(v => v <= PR_MAX + 1e-6);
// V57: am PC startet die hohe Stufe mit der echten Bildschirmauflösung (vorher 1,3-fach: 70 % mehr Bildpunkte schon beim ersten Bild)
// und steigt nur, wenn Luft ist; nach unten geht es schon unter 49 Bildern pro Sekunde (vorher erst unter 42, dann blieb das Bild
// bei 45 Bildern mit Überabtastung stehen statt bei flüssigen 60)
export const PR_START = MOBILE ? Math.min(PR_MAX, 0.9) : Math.min(PR_MAX, Math.max(PR_DEV, 1));   // V38: niedrige Stufe startet mit 1,0
export let prIdx = PR_LEVELS.reduce((b, v, i) => Math.abs(v - PR_START) < Math.abs(PR_LEVELS[b] - PR_START) ? i : b, 0);
export let prCeil = PR_LEVELS.length - 1, ftAvg = 16.7, prTimer = 0, goodTime = 0, lastUp = -1e9, adaptOn = true;
// V75: untere Grenze der Auflösung. Am Handy/iPad setzt der Wächter (handy.js) sie auf 0,7, solange er noch Inhalt sparen kann;
// erst in der sparsamsten Stufe darf das Bild bis 0,5 hinunter (vorher wurde zuerst alles matschig, dann erst gespart)
export const PR_FLOOR = { i: 0 };
export function setPR(v) { renderer.setPixelRatio(v); if (composer) composer.setPixelRatio(v); resize(); }
export function adaptResolution(raw, now) {
  if (!adaptOn || raw > 0.25 || document.hidden) return;
  ftAvg += (raw * 1000 - ftAvg) * 0.06;
  if ((prTimer += raw) < 1.0) return;
  // ganz unten und immer noch zu langsam: die echte Wasserspiegelung abschalten
  if (ftAvg > 30 && prIdx === 0 && REFL.rt && !REFL.off) { REFL.off = true; ftAvg = 20; }
  // V57: wird es knapp, entsteht das Spiegelbild (Hafen, nasses Pflaster) nur noch jedes zweite Bild; man sieht es kaum, es spart
  // aber fast ein ganzes zusätzliches Zeichnen der Stadt in halber Auflösung
  if (ftAvg > 19) REFL.half = true; else if (ftAvg < 15.5) REFL.half = false;
  if (ftAvg > 20.5 && prIdx > PR_FLOOR.i) {
    if (now - lastUp < 5000) prCeil = prIdx - 1;
    prIdx--; setPR(PR_LEVELS[prIdx]); goodTime = 0; ftAvg = 18;
  } else if (ftAvg < 18.5) {
    goodTime += prTimer;
    if (goodTime > 4 && prIdx < prCeil) { prIdx++; setPR(PR_LEVELS[prIdx]); lastUp = now; goodTime = 0; }
  } else goodTime = 0;
  prTimer = 0;
}

// V57: Leistungsanzeige (Taste P oder ?leistung): Bilder pro Sekunde, Bildzeit, Auflösung, Zeichenaufrufe und Dreiecke je Durchgang
// (Bild, Spiegelbild, Mondschatten). So lassen sich Messwerte vom eigenen PC als Bildschirmfoto schicken.
export const PERF = { on: new URLSearchParams(location.search).has('leistung'), el: null, t: 0, n: 0, acc: 0, worst: 0, refl: [0, 0], shad: [0, 0], main: [0, 0], wrapped: false };
export function togglePerf() { PERF.on = !PERF.on; systemMessung(PERF.on); if (!PERF.on && PERF.el) { PERF.el.style.display = 'none'; renderer.info.autoReset = true; } return PERF.on; }
function perfSetup() {
  if (!PERF.el) {
    const e = PERF.el = document.createElement('div');
    e.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:50;padding:6px 9px;background:rgba(4,14,16,.72);color:#d8f0ea;font:12px/1.45 ui-monospace,Consolas,monospace;white-space:pre;pointer-events:none;border:1px solid rgba(200,160,90,.4);border-radius:4px';
    document.body.appendChild(e);
  }
  if (!PERF.wrapped) {
    PERF.wrapped = true;
    const sm = renderer.shadowMap, oR = sm.render, I = renderer.info.render;
    sm.render = function (...a) { const c = I.calls, t = I.triangles; oR.apply(this, a); PERF.shad[0] += I.calls - c; PERF.shad[1] += I.triangles - t; };
  }
  PERF.el.style.display = 'block';
}
const fmtK = v => v >= 1e6 ? (v / 1e6).toFixed(1) + ' Mio.' : Math.round(v / 1000) + ' k';
function perfFrame(raw) {
  if (!PERF.on) return;
  if (!PERF.el || PERF.el.style.display !== 'block') { perfSetup(); if (!SYS.mess) systemMessung(true); }
  PERF.n++; PERF.acc += raw; PERF.worst = Math.max(PERF.worst, raw);
  if ((PERF.t += raw) < 0.5) return;
  const f = PERF.n, I = renderer.info, mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) + ' MB' : '?';
  const loaded = layers.reduce((s, L) => s + L.chunks.size, 0);
  PERF.el.textContent = `${Math.round(f / PERF.t)} Bilder/s · ${(PERF.acc / f * 1000).toFixed(1)} ms (schlechtestes ${(PERF.worst * 1000).toFixed(0)} ms)\n`
    + `Auflösung ${PR_LEVELS[prIdx].toFixed(2)} · Qualität ${STUFE_NAME[STUFE]} · Spiegelbild ${REFL.off ? 'aus' : REFL.half ? 'halb' : 'voll'}\n`
    + `Bild:       ${Math.round(PERF.main[0] / f)} Aufrufe · ${fmtK(PERF.main[1] / f)} Dreiecke\n`
    + `Spiegelung: ${Math.round(PERF.refl[0] / f)} Aufrufe · ${fmtK(PERF.refl[1] / f)} Dreiecke\n`
    + `Schatten:   ${Math.round(PERF.shad[0] / f)} Aufrufe · ${fmtK(PERF.shad[1] / f)} Dreiecke\n`
    + `Programme ${I.programs.length} · Geometrien ${I.memory.geometries} · Texturen ${I.memory.textures} · Zellen ${loaded} · JS ${mem}\n`
    + `Spiel-JS ${shared.spielMs.toFixed(1)} ms · teuerste Systeme: ` + systemKosten(5).map(k => `${k.name} ${k.ms.toFixed(1)}`).join(' · ');   // Neuaufbau Schritt 2
  systemMessung(true);   // Neuaufbau Schritt 2: Systemzeiten je Anzeige neu
  PERF.t = PERF.n = PERF.acc = PERF.worst = 0; PERF.refl[0] = PERF.refl[1] = PERF.shad[0] = PERF.shad[1] = PERF.main[0] = PERF.main[1] = 0;
}

// V23: Nahebene mit dem Abstand zur nächsten Fläche: zu Fuß 0,2 m (Wände, Teller), im Flug über den Dächern bis 4 m.
// Der Tiefenpuffer wird damit in der Ferne bis zu zwanzigmal genauer, Gesimse und Leuchtleisten flackern nicht mehr.
export const NEARP = { t: 0, v: 0.2 };
export function nearTarget() {
  const cp = camera.position;
  if (!playing) return 1.0;
  if (DRIVE.on || BOAT.on || !player.fly) return 0.2;
  let ground = Math.max(skyline(cp.x, cp.z, 30), 0);
  if (Math.hypot(cp.x, cp.z) > 1000) ground = Math.max(ground, terrainHeight(cp.x, cp.z));
  if (Math.hypot(cp.x - VILLA.x, cp.z - VILLA.z) < 160) ground = Math.max(ground, VILLA.y + 56);
  for (const s of shipDefs) if (s.g && s.g.position.distanceToSquared(cp) < (s.L + 30) ** 2) return 0.5;
  const clear = cp.y - ground;
  // V33: im Flug von hinten steht die eigene Figur wenige Meter vor der Kamera
  const cap = PM.view === 'third' && PM.mesh ? Math.max(0.5, Math.min(4, PM.dist - 1.6)) : 4;
  return clear < 6 ? 0.5 : Math.min(cap, 0.5 + (clear - 6) * 0.12);
}
export function updateNearPlane(dt) {
  // V40: mit Reverse-Z ist die Tiefe in jeder Entfernung genau, die Nahebene bleibt bei 0,2 m (nichts wird mehr vorn abgeschnitten)
  if (REVZ.on) { if (camera.near !== 0.2) { camera.near = 0.2; camera.updateProjectionMatrix(); } return; }
  if ((NEARP.t -= dt) > 0) return;
  NEARP.t = 0.25;
  const n = nearTarget();
  if (Math.abs(n - camera.near) / camera.near > 0.12) { camera.near = n; camera.updateProjectionMatrix(); }
}
// V29: Anzeigen nur anfassen, wenn sich der Text ändert (jede Änderung kostet den Browser Stil- und Layoutarbeit)
const HUD_LAST = {};
export function hudSet(id, v, html = false) { if (HUD_LAST[id] === v) return; HUD_LAST[id] = v; const el = $(id); if (html) el.innerHTML = v; else el.textContent = v; }
export let hudTimer = 0, elapsed = 0; shared.last = performance.now();
// V99: Farbstimmung je Viertel: [r, g, b, Sättigung], leise (wenige Prozent), damit der Grundlook türkis-gold bleibt
let MOOD_T = [1, 1, 1, 1];
function moodFor(n) {
  if (/Belmont|Penthouse|Ballsaal|Promenade/.test(n)) return [1.05, 1.0, 0.91, 1.06];      // Gold, Champagner
  if (/Arbeiter|Industrie/.test(n)) return [1.04, 0.98, 0.88, 0.88];                          // Bernstein, etwas entsättigt (Dampf, Ruß)
  if (/Hafen/.test(n)) return [0.94, 1.02, 1.06, 1.0];                                         // Türkis, Meer
  if (/Lichterviertel|Theater/.test(n)) return [1.04, 0.97, 1.02, 1.12];                       // Varieté: satter, rosa-warm
  if (/Börse/.test(n)) return [0.98, 1.0, 1.02, 0.94];                                         // kühl, nüchtern
  if (/Berge|Villa|Viadukt|Tunnel|Observatorium/.test(n)) return [0.93, 0.99, 1.08, 0.95];     // Eisblau
  return [1, 1, 1, 1];
}
/* ---------- Neuaufbau Schritt 2: das Bild als geordnete Systeme (systeme.js) ----------
   Reihenfolge und Inhalt wie vorher in frame(); jede Gruppe ist ein System mit eigener Zeitmessung (Taste P).
   Andere Module melden sich mit system(name, fn, { prio, takt }) dazwischen an. */
// 100 Wind, Wellen, Hafenwasser, Sichtweite
function sysWelt(dt) {
  updateWind(dt);
  updateWaves(dt);
  if (harborWater) harborWater.position.set(Math.round(camera.position.x / 4) * 4, WATER_Y, Math.round(camera.position.z / 4) * 4);
  { // Sichtweite: in der Stadt dichter Dunst, von oben und vom Hang aus (Villa) klare Sicht auf die Lichter
    const cp = camera.position, ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
    const k = Math.max(ss(60, 260, cp.y), ss(800, 1400, Math.hypot(cp.x, cp.z)));
    scene.fog.density = U.uFogDensity.value = FOG_DENSITY * (0.85 - 0.56 * k) * ATMO.fogMul;   // V25: Wetter und Innenräume
  }
}
// 200 Bahn, Alexander, Fahrzeuge, lose Dinge, Boot
function sysBewegung(dt, rdt, t) {
  updatePort(dt, t);
  if (BAHN.update) BAHN.update(dt);   // V63: Bahnen vor dem Mitnehmen bewegen (kein Nachziehen der Kamera im Wagen)
  if (playing) carryPlayer();
  if (playing && !paused) { if (DRIVE.on) updateDrive(rdt); else if (BOAT.on) updateBoatInput(rdt); else if (IMP.st === 'helm') impHelmInput(rdt); else if (BAHN.sit) BAHN.seatInput(rdt); else updatePlayer(rdt); updatePowers(rdt, t); updateEnergy(rdt); }   // V33: Alexanders Kräfte; V58: am Steuer der Aurora Imperial; V59: Energieschub
  if (playing && !paused) updateKraefte(rdt, t);   // V60: Schockwelle, Schild, Levitation, Zeitlupe
  if (playing) updateVehicleWorld(dt);
  if (BAHN.obstacles) BAHN.obstacles();   // V63: Autos halten hinter der Straßenbahn
  if (playing) carSceneObstacles();   // V74: aus- und einparkende Wagen
  if (playing) { updateSpawns(); updateLoose(dt); }   // V26: lose Dinge
  if (playing && !paused) updateBoat(dt);
}
// 300 Kamera je nach Lage
function sysKamera(dt, rdt, t) {
  if (playing && DRIVE.on) driveCamera(rdt);
  else if (playing && BOAT.on) boatCamera();
  else if (playing && IMP.st === 'helm' && HELM.cam === 'aussen') impHelmCamera(dt);   // V58: Außenansicht des Schiffs vom Steuer aus
  else if (playing && BAHN.camera && BAHN.camera(rdt)) { /* V63: Außenansicht der Bahn, Sitzplatz */ }
  else if (playing && PM.mesh && PM.view === 'third' && !DINE.seat) thirdPersonCamera(dt);   // V33: auch im Flug von hinten
  else if (playing) {
    camera.position.set(player.p.x, player.p.y + (player.fly ? 0.8 : EYE), player.p.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
  } else {
    const a = t * 0.04 + 0.4;
    camera.position.set(Math.sin(a) * 430, 150 + Math.sin(t * 0.07) * 30, Math.cos(a) * 430);
    camera.lookAt(0, 210, 0);
  }
}
// 400 Alexanders Figur, Kamera an die Shader
function sysSpielermodell(dt, rdt) {
  updatePlayerModel(rdt, playing && !DRIVE.on && !BOAT.on && !DINE.seat && !BAHN.sit);
  if (playing && BAHN.sit) BAHN.seatModel(rdt);   // V63: im Wagen sitzend
  if (playing && !paused) powersCamera(rdt);
  U.uCam.value.copy(camera.position);
}
// 500 Wetter, Autos, Licht, Nebel, Spiegel
function sysAtmosphaere(dt, rdt) {
  updateAtmosphere(dt);   // V25: Wetter, Mond, Nebel, Mondschatten
  updateNearPlane(rdt);
  updateCars(dt);
  updateCarLights();   // V38
  updateLichtschatten();   // V102: weiche Schatten von Laternen und Scheinwerfern
  updateSchwaden(dt);   // V93: Nebelschwaden in den Straßen
  updateRaumspiegel(rdt, playing);   // V95: Marmor und Gold spiegeln den echten Raum
  updateTrucks(dt);
}
// 600 Innenräume: Belmont, Penthouse, Kristall, Villa
function sysInnen(dt, rdt, t) {
  const inside = playing && (inBelmont(player.p.x, player.p.z, player.p.y) || inVillaHouse(player.p) || inImperial(player.p) || inPenthouse(player.p) || (UNTER.test && UNTER.test(player.p))) ? 1 : 0;   // V61: auch in den Verstecken unter der Stadt   // V28: auch in der Villa kein Regen, kein Bodennebel; V33: Luftschiff und Penthouse
  U.uInside.value += (inside - U.uInside.value) * Math.min(1, dt * 4);
  // V34: aus Lobby und Ballsaal sieht man nur durchs Portal hinaus: Figuren, Bäume und Autos draußen nur bis 180 m (vorher die halbe Stadt, 12 Mio. Dreiecke)
  // V71: im Ballsaal (hinter der Trennwand) sieht man nur durch Tor und Lobby hinaus: 110 m
  FOGVIS.cap = playing && inBelmont(player.p.x, player.p.z, player.p.y) ? (camera.position.z < -6.5 ? 110 : 180) : playing && UNTER.test && UNTER.test(player.p) ? 70 : 1e9;   // V61: unter der Stadt sieht man nichts von oben
  hemi.intensity = (0.9 + 0.12 * U.uSnowCover.value) * (1 - 0.72 * U.uInside.value); moonLight.intensity = ATMO.moonI * (1 - U.uInside.value);
  const nearBel = !playing || (Math.abs(camera.position.x) < 70 && Math.abs(camera.position.z) < 75 && camera.position.y < 45);
  if (interiorCrowd) interiorCrowd.show(nearBel);
  updateGala(dt);   // V61: Gala im Ballsaal, Feuerwerk über dem Belmont (vor updateInterior: Randpaare, Redner)
  updateInterior(t, nearBel);
  updateBelmontDoor(dt);
  updatePenthouse(dt); updateCrystal(dt); crystalAura(dt);   // V57: der Meteoritenkristall lebt
  updatePentStaff(dt);   // V57: Personal im Penthouse
  const villaD = Math.hypot(camera.position.x - VILLA.x, camera.position.z - VILLA.z), nearVilla = villaD < 650;
  if (VILLA.buffet) VILLA.buffet.visible = villaD < 220;   // V64: Teller und Gläser auf dem Büfett nur aus der Nähe
  if (VILLA.statues) VILLA.statues.visible = villaD < 600;   // V75: die Marmorstatuen (110 000 Dreiecke) wurden bis in die Stadt gezeichnet
  if (VILLA.small) { const v = villaD < (MOBILE ? 450 : 650); if (VILLA.small.length && VILLA.small[0].visible !== v) for (const m of VILLA.small) m.visible = v; }   // V114: Rosen, Polster, Eisen
  if (VILLA.crowd) VILLA.crowd.show(nearVilla);
  if (nearVilla) updateVilla(t); else updateVillaZones(false);
}
// 700 Lichter, Details, Zellen, Sichtprüfung, Fernstufen
function sysStreaming(dt, rdt) {
  updateLights(dt);
  updateDetails(dt);
  updateChunks(rdt);
  updateClutterHouses(rdt, camera);   // V116: Dinge in Belmont, Penthouse, Villa, Lokalen
  updateFogCull(rdt);
  updateChunkView();   // V77: Zellen außerhalb des Blickfelds
  updateParked(dt);
  updateLampLod(dt); updateTreeLod(dt);
}
// 800 Ton, Leute, Schiffe, Lokale, Läden, Szenen
function sysLeben(dt, rdt, t) {
  updateInteract();
  updateAudio(dt);
  updatePedestrians(dt, t);
  updateAwe(dt);   // V52
  updateIndustry(t);
  updateShips(t);
  updateVenues(dt);
  updateOrte(dt);   // V58: Revue im Metropol, Applaus, Platzanweiserin
  updateShops(dt);
  updateCarScenes(dt); updateCarReturns(dt);
  updateBeamSpots();   // V38: Lichtfleck des Luftschiff-Scheinwerfers
}
// 850 Regen auf der Kamera, Kino-Look, Leuchteffekt
function sysBildlook(dt, rdt) {
  // V38: im Dunst und bei Niederschlag leuchten die Lichter weicher und weiter (Nachleuchten etwas stärker, Schwelle tiefer)
  // V98: im Flug durch Regen sammeln sich Tropfen auf der Kamera; sie bleiben nach dem Regen noch eine Weile und trocknen dann ab
  if (REGENGLAS) { const lt = player.fly && U.uInside.value < 0.5 && !ATMO.inside ? Math.min(1, U.uRain.value * 1.3) : 0, lv = U.uLens.value; U.uLens.value = lv + (lt - lv) * Math.min(1, rdt * (lt > lv ? 0.5 : 0.18)); if (U.uLens.value < 0.004) U.uLens.value = 0; }
  // V99: Farbstimmung gleitet in die des Viertels, Tiefenschärfe blendet im Gespräch ein
  if (KINO) {
    const M = U.uMood.value, t = MOOD_T, k = Math.min(1, rdt * 0.6); M.x += (t[0] - M.x) * k; M.y += (t[1] - M.y) * k; M.z += (t[2] - M.z) * k; M.w += (t[3] - M.w) * k;
    const talk = document.body.classList.contains('nfTalk') ? 1 : 0; U.uDof.value += (talk - U.uDof.value) * Math.min(1, rdt * 2.5); if (U.uDof.value < 0.01) U.uDof.value = 0;
  }
  if (bloomPass) { const mist = Math.min(U.uMist.value, 2.3), wet = U.uRain.value + U.uSnow.value; bloomPass.strength = 0.66 + 0.1 * mist + 0.12 * wet; bloomPass.threshold = 0.72 - 0.06 * mist * 0.5; }
}
// 950 Anzeigen oben, Viertel, Hinweise
function sysHud(dt, rdt) {
  if (playing) {
    hudTimer -= rdt;
    if (hudTimer <= 0) {
      hudTimer = 0.25;
      const d = districtAt(player.p.x, player.p.z, player.p.y);
      if (d[0] !== shared.lastDistrict) { shared.lastDistrict = d[0]; showDistrict(d); MOOD_T = moodFor(d[0]); }
      hudSet('mode', '<b>' + (BOAT.on ? 'Am Ruder' : DRIVE.on ? 'Am Steuer' : player.fly ? 'Im Flug' : 'Zu Fuß') + '</b>', true);
      hudSet('alt', BOAT.on ? Math.round(Math.abs(BOAT.u) * 1.944) + ' Knoten · Gas ' + Math.round(BOAT.thr * 100) + ' %' : DRIVE.on ? Math.round(Math.abs(DRIVE.v) * 3.6) + ' km/h · ' + (DRIVE.revMode ? 'R' : (DRIVE.gear + 1) + '. Gang') + (DRIVE.body && DRIVE.body.dmg.some(v => v > 0.05) ? ' · Zustand ' + Math.round(100 - (DRIVE.body.dmg[0] + DRIVE.body.dmg[1] + DRIVE.body.dmg[2] + DRIVE.body.dmg[3]) * 25) + ' %' : '') : 'Höhe ' + Math.max(0, Math.round(player.p.y)) + ' m');
      const deg = ((-player.yaw * 180 / Math.PI) % 360 + 360) % 360;
      hudSet('head', 'Kurs ' + ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8] + ' · Wind ' + Math.round(WIND.s + WIND.gust * 6) + ' m/s aus ' + windName(WIND.a + Math.PI));
      drawMap();
      const hh = Math.floor(CLOCK.min / 60), mm = Math.floor(CLOCK.min % 60);
      hudSet('clock', shared.clockText ? shared.clockText() : String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + ' Uhr');   // V76: mit Tagesabschnitt (alltag.js)
      const c = player.fly ? null : citizenNear(player.p, 8), card = $('npc');
      if (c) {
        const a = c.name + ', ' + c.age, b = c.job + ' · ' + c.trait.k, d = citizenDoing(c), key = a + '|' + b + '|' + d;
        if (HUD_LAST.npc !== key) { HUD_LAST.npc = key; card.innerHTML = '<b></b><span></span><i></i>'; card.querySelector('b').textContent = a; card.querySelector('span').textContent = b; card.querySelector('i').textContent = d; }
        if (HUD_LAST.npcOp !== 1) { HUD_LAST.npcOp = 1; card.style.opacity = 1; }
      } else if (HUD_LAST.npcOp !== 0) { HUD_LAST.npcOp = 0; card.style.opacity = 0; }
    }
    if (shared.districtTimer > 0 && (shared.districtTimer -= rdt) <= 0) $('district').style.opacity = 0;
  }
  if (shared.toastTimer > 0 && (shared.toastTimer -= rdt) <= 0) $('toast').style.opacity = 0;
  if (shared.sayTimer > 0 && (shared.sayTimer -= rdt) <= 0) $('say').style.opacity = 0;
}
system('welt', sysWelt, { prio: 100 });
system('bewegung', sysBewegung, { prio: 200 });
system('kamera', sysKamera, { prio: 300 });
system('spielermodell', sysSpielermodell, { prio: 400 });
system('atmosphaere', sysAtmosphaere, { prio: 500 });
system('innenraeume', sysInnen, { prio: 600 });
system('streaming', sysStreaming, { prio: 700 });
system('leben', sysLeben, { prio: 800 });
system('bildlook', sysBildlook, { prio: 850 });
system('hud', sysHud, { prio: 950 });
export function frame(now) {
  const fT0 = performance.now();   // Neuaufbau Schritt 1: Spiel-JavaScript je Bild messen (ohne Zeichnen)
  const raw = (now - shared.last) / 1000, rdt = Math.min(0.05, raw); shared.last = now;
  // V60: Zeitlupe (Taste Z): die Welt läuft mit dt, Alexander selbst (Bewegung, Kräfte, Kamera) mit der echten Zeit rdt
  const dt = rdt * KRAEFTE.timeK; elapsed += dt;
  adaptResolution(raw, now);
  const t = elapsed;
  U.uTime.value = t;
  runSystems(dt, rdt, t, Math.max(0, raw));
  shared.spielMs = performance.now() - fT0;
  const PI = PERF.on ? renderer.info : null;
  // Die Schattenkarte entsteht im ersten Zeichnen des Bildes (oft im Spiegelbild); ihre Aufrufe zählen nur unter Schatten
  let s0 = 0, s1 = 0;
  if (PI) { PI.autoReset = false; PI.reset(); s0 = PERF.shad[0]; s1 = PERF.shad[1]; }
  renderReflection();
  if (PI) { PERF.refl[0] += PI.render.calls - (PERF.shad[0] - s0); PERF.refl[1] += PI.render.triangles - (PERF.shad[1] - s1); PI.reset(); s0 = PERF.shad[0]; s1 = PERF.shad[1]; }
  if (composer) { bloomPass.enabled = shared.bloomOn; skipDepthResolve(renderer, composer.renderTarget1); skipDepthResolve(renderer, composer.renderTarget2); composer.render(); } else renderer.render(scene, camera);
  if (PI) { PERF.main[0] += PI.render.calls - (PERF.shad[0] - s0); PERF.main[1] += PI.render.triangles - (PERF.shad[1] - s1); }
  perfFrame(raw);
  requestAnimationFrame(frame);
}
