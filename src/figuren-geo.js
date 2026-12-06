/* Neuaufbau Schritt 8: aus serpentine.js ausgelagert. Einfache Formen für Wagen und Figuren (COL-Farben, carGeo, personGeo, carGeoHi). */
import { IB } from './shops.js';
import { T } from './core.js';
import { PAINT, mergeColored } from './people-skeleton.js';
import { carLoft, carSweep, fenderPath, carWheel, carCabin, carTub } from './cars.js';
/* ---------- Modelle: Limousine, Menschen, Straßenbahn (je ein farbiges Netz) ---------- */
export const COL = { skin: [0.88, 0.58, 0.42], hair: [0.07, 0.05, 0.04], blond: [0.62, 0.5, 0.3], tux: [0.025, 0.025, 0.03], shirt: [0.92, 0.9, 0.86], dark: [0.04, 0.04, 0.045], chrome: [0.85, 0.86, 0.88], glass: [0.03, 0.045, 0.06], tyre: [0.03, 0.03, 0.03], wall: [0.85, 0.83, 0.78], gold: [0.9, 0.66, 0.3] };
export function carGeo() {
  const B = IB;
  const C = (rt, rb, h, seg, x, y, z, rx = 0, rz = 0) => { const g = new T.CylinderGeometry(rt, rb, h, seg); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); return g.translate(x, y, z); };
  const parts = [
    [B(5.0, 0.12, 1.9, 0, 0.42, 0), COL.dark],                     // Trittbretter
    [B(1.9, 0.62, 1.15, 1.5, 0.95, 0), PAINT],                      // lange Motorhaube
    [B(0.08, 0.66, 0.9, 2.47, 0.95, 0), COL.chrome],                // Kühlergrill
    [B(0.3, 0.12, 1.2, 2.52, 0.55, 0), COL.chrome],                 // Stoßstange
    [B(2.6, 0.78, 1.72, -0.75, 0.95, 0), PAINT],                    // Fahrgastraum
    [B(2.15, 0.6, 1.6, -0.85, 1.64, 0), COL.glass],                 // Fenster
    [B(2.35, 0.08, 1.7, -0.85, 1.98, 0), PAINT],                    // Dach
    [B(0.12, 0.62, 1.62, 0.2, 1.64, 0), PAINT], [B(0.12, 0.62, 1.62, -0.85, 1.64, 0), PAINT],
    [B(0.55, 0.6, 1.5, -2.25, 0.9, 0), PAINT],                       // Koffer
    [C(0.45, 0.45, 0.18, 14, -2.62, 1.0, 0, 0, Math.PI / 2), COL.tyre], // Reserverad
    [B(0.08, 0.08, 0.5, 0.75, 1.3, 0), COL.chrome],                  // Kühlerfigur
    [C(0.16, 0.13, 0.22, 10, 2.45, 1.15, 0.62, 0, Math.PI / 2), COL.chrome],
    [C(0.16, 0.13, 0.22, 10, 2.45, 1.15, -0.62, 0, Math.PI / 2), COL.chrome],
  ];
  for (const sx of [1.55, -1.55]) for (const sz of [1, -1]) {
    parts.push([C(0.44, 0.44, 0.24, 16, sx, 0.44, sz * 0.86, Math.PI / 2), COL.tyre]);
    parts.push([C(0.3, 0.3, 0.26, 16, sx, 0.44, sz * 0.86, Math.PI / 2), COL.wall]);
    parts.push([C(0.12, 0.12, 0.28, 8, sx, 0.44, sz * 0.86, Math.PI / 2), COL.chrome]);
    // geschwungene Kotflügel
    const f = new T.CylinderGeometry(0.56, 0.56, 0.36, 14, 1, true, -Math.PI / 2, Math.PI); f.rotateX(Math.PI / 2); f.translate(sx, 0.48, sz * 0.86);
    parts.push([f, PAINT]);
  }
  return mergeColored(parts);
}
// Figuren schauen nach +z. Weiß = Instanzfarbe (Mantel, Kleid, Livree)
// V64: coarse = Fernstufe (ab 140 m, dort ist eine Figur nur noch wenige Bildpunkte hoch): halb so viele Segmente an Rümpfen,
// Armen und Köpfen, rund 60 % weniger Dreiecke. picks: dieselben Zufallswahlen (Haarfarbe) wie das Netz der mittleren Stufe,
// damit beim Wechsel der Stufe nichts umspringt.
export function personGeo(kind, coarse = false, picks = null) {
  const P = []; let LB = [0, 0]; const push0 = P.push.bind(P); P.push = e => push0([e[0], e[1], LB[0], LB[1]]);
  const rec = [], rnd = () => { const v = picks && picks.length > rec.length ? picks[rec.length] : Math.random(); rec.push(v); return v; };
  const cyl = (rt, rb, h, x, y, z, c, seg = 8) => P.push([new T.CylinderGeometry(rt, rb, h, coarse ? Math.max(4, Math.round(seg * 0.55)) : seg).translate(x, y + h / 2, z), c]);
  const sph = (r, x, y, z, c, sy = 1) => P.push([new T.SphereGeometry(r, coarse ? 6 : 10, coarse ? 4 : 8).scale(1, sy, 1).translate(x, y, z), c]);
  const box = (w, h, d, x, y, z, c) => P.push([new T.BoxGeometry(w, h, d).translate(x, y, z), c]);
  const male = kind !== 'lady' && kind !== 'gown' && kind !== 'dress' && kind !== 'furcoat' && kind !== 'flapper';
  if (male) {
    const leg = kind === 'coat' ? [0.07, 0.07, 0.08] : kind === 'worker' || kind === 'kid' ? [0.17, 0.14, 0.11] : kind === 'suit' || kind === 'police' ? PAINT : COL.tux;
    for (const sx of [-0.1, 0.1]) { LB = [sx < 0 ? 1 : 2, 0.9]; cyl(0.075, 0.065, 0.86, sx, 0.02, 0, leg); box(0.12, 0.08, 0.26, sx, 0.04, 0.04, COL.dark); } LB = [0, 0];
    const jacket = kind === 'tux' ? COL.tux : PAINT;
    if (kind === 'coat') cyl(0.23, 0.27, 0.75, 0, 0.62, 0, PAINT, 10); else cyl(0.22, 0.2, 0.5, 0, 0.84, 0, jacket, 10);
    cyl(0.17, 0.23, 0.12, 0, 1.33, 0, jacket, 10);
    if (kind === 'worker') box(0.3, 0.32, 0.36, 0, 1.06, 0, [0.09, 0.08, 0.075]);
    else if (kind !== 'coat') { box(0.13, 0.3, 0.02, 0, 1.2, 0.205, COL.shirt); box(0.1, 0.035, 0.03, 0, 1.4, 0.21, kind === 'tux' ? COL.tux : COL.gold); }
    for (const sx of [-0.27, 0.27]) { LB = [sx < 0 ? 3 : 4, 1.42]; cyl(0.06, 0.055, 0.62, sx, 0.82, 0, jacket); sph(0.045, sx, 0.8, 0, COL.skin); } LB = [0, 0];
    cyl(0.055, 0.06, 0.1, 0, 1.44, 0, COL.skin);
    sph(0.11, 0, 1.62, 0, COL.skin, 1.12);
    if (kind === 'coat') { cyl(0.21, 0.21, 0.02, 0, 1.69, 0, COL.dark, 14); cyl(0.11, 0.12, 0.13, 0, 1.7, 0, COL.dark, 12); }
    else if (kind === 'livery') { sph(0.112, 0, 1.66, -0.01, COL.hair, 0.8); cyl(0.11, 0.115, 0.1, 0, 1.71, 0, PAINT, 12); }
    else if (kind === 'worker') sph(0.118, 0, 1.69, 0.01, [0.2, 0.18, 0.15], 0.5);
    else sph(0.115, 0, 1.665, -0.015, rnd() < 0.5 ? COL.hair : COL.blond, 0.78);
  } else {
    const gown = kind === 'gown';
    for (const sx of [-0.085, 0.085]) { LB = [sx < 0 ? 1 : 2, 0.88]; cyl(0.06, 0.035, 0.84, sx, 0.02, 0, [0.55, 0.42, 0.34]); } LB = [0, 0];
    if (gown) cyl(0.15, 0.3, 1.18, 0, 0.0, 0, PAINT, 14); else if (kind === 'dress') cyl(0.16, 0.25, 0.8, 0, 0.42, 0, PAINT, 12); else if (kind === 'furcoat') cyl(0.17, 0.3, 1.0, 0, 0.3, 0, PAINT, 12); else cyl(0.16, 0.26, 0.85, 0, 0.42, 0, PAINT, 12);
    cyl(0.15, 0.16, 0.18, 0, 1.18, 0, PAINT, 12);
    cyl(0.13, 0.15, 0.08, 0, 1.36, 0, gown ? COL.skin : PAINT, 12);
    for (const sx of [-0.2, 0.2]) { LB = [sx < 0 ? 3 : 4, 1.4]; cyl(0.04, 0.035, 0.58, sx, 0.84, 0, gown ? COL.skin : PAINT); } LB = [0, 0];
    cyl(0.045, 0.05, 0.09, 0, 1.43, 0, COL.skin);
    sph(0.1, 0, 1.6, 0, COL.skin, 1.12);
    if (gown) { sph(0.112, 0, 1.635, -0.02, rnd() < 0.4 ? COL.blond : COL.hair, 0.85); box(0.05, 0.05, 0.02, 0.07, 1.7, 0.06, COL.gold); }
    else { sph(0.125, 0, 1.66, -0.01, COL.dark, 0.7); cyl(0.17, 0.17, 0.015, 0, 1.63, 0, COL.dark, 14); }
  }
  const g = mergeColored(P); g.userData.picks = rec; return g;
}

// Feine Modelle für die Nähe (unter etwa 60 m bei Personen, 130 m bei Autos)
export function carGeoHi(opts = {}) {
  // Varianten: 1 Limousine, 2 Cabriolet mit offenem Verdeck, 3 Taxi; 4 = Dach für Limousine und Taxi
  const P = []; let OPT = 0; const push0 = P.push.bind(P); P.push = e => push0([e[0], e[1], 0, 0, OPT]);
  const B = (w, h, d, x, y, z, c) => P.push([new T.BoxGeometry(w, h, d).translate(x, y, z), c]);
  const ext = (pts, depth, z, c, bevel = 0.05) => {
    const sh = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y)));
    const g = new T.ExtrudeGeometry(sh, { depth: depth - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 6 });
    P.push([g.translate(0, 0, z - depth / 2 + bevel), c]);
  };
  // V27: Karosserie aus Querschnitten (carLoft in cars.js): gewölbte lange Haube, Fahrgastraum mit eingezogenen Flanken, rund abfallendes Heck
  P.push([carLoft([
    { x: 0.55, w: 0.58, yb: 0.62, yt: 1.29, n: 5 }, { x: 1.2, w: 0.575, yb: 0.62, yt: 1.27, n: 5 }, { x: 2.0, w: 0.55, yb: 0.63, yt: 1.23, n: 4.5 },
    { x: 2.36, w: 0.52, yb: 0.64, yt: 1.2, n: 4 }, { x: 2.44, w: 0.49, yb: 0.66, yt: 1.16, n: 3.5 }]), PAINT]);
  P.push([carLoft([
    { x: -2.53, w: 0.42, yb: 0.76, yt: 0.86, n: 2.4 }, { x: -2.48, w: 0.62, yb: 0.69, yt: 0.99, n: 3 }, { x: -2.36, w: 0.75, yb: 0.63, yt: 1.15, n: 3.6 },
    { x: -2.1, w: 0.83, yb: 0.6, yt: 1.29, n: 4.2 }, { x: -1.5, w: 0.86, yb: 0.58, yt: 1.335, n: 5 }, { x: -0.2, w: 0.865, yb: 0.58, yt: 1.33, n: 5 },
    { x: 0.5, w: 0.85, yb: 0.6, yt: 1.32, n: 5 }, { x: 0.64, w: 0.8, yb: 0.62, yt: 1.3, n: 4.5 }], 26), PAINT]);
  OPT = 4;
  if (!opts.driver) ext([[-1.98, 1.3], [0.42, 1.3], [0.24, 1.93], [-1.82, 1.96], [-2.02, 1.72]], 1.58, 0, COL.glass, 0.02);
  // gewölbtes Dach mit Regenrinne
  P.push([carLoft([{ x: -2.02, w: 0.78, yb: 1.86, yt: 1.95, n: 2.6 }, { x: -1.85, w: 0.83, yb: 1.9, yt: 2.03, n: 3.2 }, { x: -0.8, w: 0.845, yb: 1.91, yt: 2.06, n: 3.4 }, { x: 0.1, w: 0.835, yb: 1.91, yt: 2.03, n: 3.2 }, { x: 0.3, w: 0.8, yb: 1.9, yt: 1.97, n: 2.8 }], 18), PAINT]);
  for (const sz of [-1, 1]) B(2.25, 0.025, 0.025, -0.85, 1.905, sz * 0.84, COL.chrome);
  B(0.2, 0.025, 1.52, 0.4, 1.96, 0, PAINT);                                             // Sonnenblende über der Frontscheibe
  for (const x of [0.3, -0.78, -1.88]) for (const sz of [-1, 1]) B(0.08, 0.66, 0.05, x, 1.63, sz * 0.8, PAINT);
  OPT = 0;
  B(0.08, 0.04, 1.6, 0.36, 1.31, 0, COL.chrome);                                        // Scheibenrahmen
  // Taxi: Dachschild und Taxameter
  OPT = 3; B(0.5, 0.2, 0.12, -0.6, 2.13, 0, [1.0, 0.82, 0.35]); B(0.54, 0.03, 0.16, -0.6, 2.04, 0, COL.chrome); B(0.12, 0.14, 0.1, 0.5, 1.42, 0.6, COL.chrome);
  // Cabriolet: niedrige Windschutzscheibe, gefaltetes Verdeck, Ledersitze, Lenkrad
  OPT = 2;
  P.push([new T.BoxGeometry(0.03, 0.42, 1.5).rotateZ(-0.2).translate(0.4, 1.52, 0), COL.glass]); B(0.05, 0.03, 1.54, 0.44, 1.73, 0, COL.chrome);
  P.push([new T.CylinderGeometry(0.22, 0.22, 1.6, 12, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).scale(1.4, 1, 1).translate(-1.95, 1.33, 0), [0.08, 0.07, 0.06]]);
  OPT = 0;
  for (const sz of [-1, 1]) { B(2.4, 0.025, 0.02, -0.75, 1.3, sz * 0.86, COL.chrome); B(0.12, 0.02, 0.02, -0.2, 1.12, sz * 0.86, COL.chrome); B(0.12, 0.02, 0.02, -1.3, 1.12, sz * 0.86, COL.chrome); }
  // Kühlergrill mit Lamellen, Kühlerfigur, Scheinwerfer, Hupe
  B(0.08, 0.64, 0.98, 2.46, 0.94, 0, COL.chrome);
  for (let k = -4; k <= 4; k++) B(0.04, 0.54, 0.035, 2.5, 0.94, k * 0.095, COL.dark);
  B(0.06, 0.1, 0.06, 2.42, 1.3, 0, COL.chrome); P.push([new T.ConeGeometry(0.03, 0.16, 6).rotateZ(-Math.PI / 2.5).translate(2.45, 1.38, 0), COL.chrome]);
  for (const sz of [-1, 1]) {
    // V27: große Scheinwerfer in Geschossform auf einem Querträger
    P.push([new T.SphereGeometry(0.19, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62).rotateZ(-Math.PI / 2).scale(1.35, 1, 1).translate(2.3, 1.12, sz * 0.64), COL.chrome]);
    P.push([new T.CircleGeometry(0.165, 18).rotateY(Math.PI / 2).translate(2.395, 1.12, sz * 0.64), [1.0, 0.95, 0.8]]);
    P.push([new T.TorusGeometry(0.17, 0.014, 4, 18).rotateY(Math.PI / 2).translate(2.4, 1.12, sz * 0.64), COL.chrome]);
    B(0.05, 0.05, 0.05, 2.32, 1.02, sz * 0.62, COL.chrome);
    P.push([new T.CylinderGeometry(0.05, 0.02, 0.22, 10).rotateZ(-Math.PI / 2).translate(2.3, 0.98, sz * 0.36), COL.chrome]);
    B(0.06, 0.08, 0.1, -2.44, 0.95, sz * 0.7, [0.6, 0.04, 0.04]);                       // Rücklichter
    B(0.02, 0.1, 0.05, 0.34, 1.42, sz * 0.88, COL.chrome);                               // Spiegelhalter
  }
  P.push([new T.CylinderGeometry(0.025, 0.025, 1.1, 8).rotateX(Math.PI / 2).translate(2.32, 1.0, 0), COL.chrome]);   // Lampenträger
  // V27: Stoßstangen als zwei runde Chromstäbe mit Hörnern, vorn und hinten
  for (const [x, y] of [[2.64, 0.58], [-2.62, 0.62]]) {
    for (const dy of [0.04, -0.05]) P.push([new T.CylinderGeometry(0.035, 0.035, 1.86, 10).rotateX(Math.PI / 2).translate(x, y + dy, 0), COL.chrome]);
    for (const sz of [-0.55, 0.55]) { P.push([new T.CylinderGeometry(0.03, 0.03, 0.26, 8).translate(x + Math.sign(x) * 0.02, y + 0.06, sz), COL.chrome]); B(0.22, 0.04, 0.04, x - Math.sign(x) * 0.09, y, sz, COL.chrome); }
    B(0.02, 0.12, 0.34, x - Math.sign(x) * 0.03, y + 0.2, 0, [0.85, 0.82, 0.7]);        // Nummernschild
  }
  // Kühlerfigur mit Flügeln
  for (const sz of [-1, 1]) P.push([new T.BoxGeometry(0.1, 0.012, 0.09).rotateX(sz * 0.5).rotateZ(0.35).translate(2.4, 1.36, sz * 0.05), COL.chrome]);
  // Reserverad am Heck
  P.push([new T.TorusGeometry(0.36, 0.09, 6, 16).rotateY(Math.PI / 2).translate(-2.56, 1.0, 0), COL.tyre]);
  P.push([new T.CylinderGeometry(0.28, 0.28, 0.08, 18).rotateZ(Math.PI / 2).translate(-2.56, 1.0, 0), PAINT]);

  // V27: gewölbte Kotflügel, die dem Rad folgen; vorn bis ins Trittbrett gezogen, hinten als Tropfen mit Heckschürze
  for (const sz of [-1, 1]) {
    P.push([carSweep(fenderPath(1.55, 0.53, -0.38, Math.PI + 0.05, [[0.82, 0.5], [0.62, 0.47], [0.4, 0.46]]), sz * 0.87, 0.44, 0.075), PAINT]);
    P.push([carSweep([[-0.95, 0.47], ...fenderPath(-1.55, 0.53, 0.15, Math.PI + 0.1, [[-2.2, 0.4], [-2.28, 0.46]])], sz * 0.87, 0.44, 0.075), PAINT]);
    B(1.9, 0.05, 0.38, 0.0, 0.465, sz * 0.9, COL.dark);                                  // Trittbrett mit Gummimatten und Chromleisten
    for (const x of [0.55, 0, -0.55]) B(0.42, 0.012, 0.3, x, 0.495, sz * 0.9, [0.06, 0.06, 0.06]);
    B(1.9, 0.02, 0.02, 0.0, 0.5, sz * 1.08, COL.chrome);
    // Türgriffe, Scharniere
    for (const x of [0.44, -1.1]) B(0.12, 0.025, 0.035, x, 1.2, sz * 0.875, COL.chrome);
    for (const x of [0.6, -0.96]) for (const y of [0.85, 1.15]) B(0.03, 0.06, 0.02, x, y, sz * 0.872, COL.chrome);
    // Reserverad im vorderen Kotflügel mit lackierter Haube und Spiegel obendrauf
    P.push([new T.TorusGeometry(0.33, 0.095, 8, 22).rotateY(sz * 0.12).translate(0.78, 0.86, sz * 1.0), COL.tyre]);
    P.push([new T.CylinderGeometry(0.34, 0.34, 0.07, 22).rotateX(Math.PI / 2).rotateY(sz * 0.12).translate(0.78, 0.86, sz * 1.04), PAINT]);
    P.push([new T.TorusGeometry(0.34, 0.012, 4, 22).rotateY(sz * 0.12).translate(0.78, 0.86, sz * 1.075), COL.chrome]);
    B(0.02, 0.16, 0.02, 0.78, 1.28, sz * 1.0, COL.chrome); P.push([new T.CylinderGeometry(0.06, 0.06, 0.02, 12).rotateX(Math.PI / 2).translate(0.78, 1.38, sz * 1.0), COL.chrome]);
    // Positionsleuchten auf den Kotflügeln, Begrenzungsleuchte am Windlauf
    P.push([new T.SphereGeometry(0.045, 10, 6).scale(1.6, 1, 1).translate(1.62, 1.03, sz * 0.87), COL.chrome]);
    P.push([new T.SphereGeometry(0.04, 10, 6).scale(1.4, 1, 1).translate(0.62, 1.36, sz * 0.66), COL.chrome]);
  }
  // Drahtspeichenräder mit Weißwandreifen
  for (const sx of opts.noWheels ? [] : [1.55, -1.55]) for (const sz of [1, -1]) carWheel((g, c) => P.push([g, c]), sx, sz * 0.86, sz, COL);
  carCabin((g, c, o = 0) => push0([g, c, 0, 0, o]), opts);
  // V74: Innenraum für die Wagen mit beweglichen Türen (Spielerwagen, Ein- und Aussteigen)
  if (opts.tub) carTub((g, c) => push0([g, c, 0, 0, 0]));
  // V74: mehr Einzelheiten der Zwanziger: Suchscheinwerfer an der Fahrerseite, Scheibenwischer, Haubenscharnier,
  // Kühlerplakette, Auspuff
  OPT = 4;
  P.push([new T.CylinderGeometry(0.012, 0.012, 0.26, 6).translate(0.44, 1.5, 0.86), COL.chrome]);
  P.push([new T.SphereGeometry(0.075, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6).rotateZ(-Math.PI / 2).scale(1.3, 1, 1).translate(0.49, 1.66, 0.88), COL.chrome]);
  P.push([new T.CircleGeometry(0.062, 12).rotateY(Math.PI / 2).translate(0.565, 1.66, 0.88), [1.0, 0.95, 0.8]]);
  for (const sz of [0.38, -0.32]) { B(0.012, 0.012, 0.36, 0.37, 1.86, sz, COL.dark); B(0.02, 0.04, 0.02, 0.38, 1.9, sz - 0.18, COL.dark); }
  OPT = 0;
  B(1.86, 0.016, 0.035, 1.47, 1.3, 0, COL.chrome);
  P.push([new T.CylinderGeometry(0.07, 0.07, 0.015, 16).rotateZ(Math.PI / 2).translate(2.505, 1.08, 0), COL.gold]);
  P.push([new T.CylinderGeometry(0.035, 0.04, 0.45, 8).rotateZ(Math.PI / 2).translate(-2.45, 0.5, -0.5), COL.dark]);
  return mergeColored(P);
}
