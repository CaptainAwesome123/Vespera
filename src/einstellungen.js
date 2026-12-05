/* =====================================================================
   Neuaufbau Schritt 2: Einstellungen an einer Stelle (Prinzip der Scalability Settings in Unreal)
   - Qualitätsstufe: 'niedrig' (Handy und schwache Grafikkarten), 'mittel' (neu: PC ohne die teuersten
     Stimmungseffekte), 'hoch' (PC). Gewählt mit ?qualitaet=…, sonst die gespeicherte Wahl (Taste K), sonst Handy
     niedrig, PC hoch. Die Stufe wirkt beim Aufbau, ein Wechsel lädt neu.
   - Merkmale: jeder bisherige Versionsschalter (?kino=aus, ?wasser=alt …) steht hier mit seiner kleinsten Stufe.
     an('kino') sagt, ob ein Merkmal läuft. Reihenfolge: Adresse (?name=aus|alt|hart / ?name=an) vor eigener Wahl im
     Pausenmenü (gespeichert) vor der Stufe. Auf 'hoch' und 'niedrig' ist alles an wie vor dem Neuaufbau; einzelne
     Module verkleinern auf 'niedrig' weiter selbst (LOW in core.js).
   - param(name): Prüf- und Fehlersuch-Schalter der Adresse (?lab, ?nokram …) ohne Stufenlogik.
   Dieses Modul importiert nichts, damit es überall ohne Reihenfolge-Risiko benutzt werden kann.
   ===================================================================== */
const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams('');
const MOB = typeof navigator !== 'undefined' && (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)));
const lesen = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
export const STUFEN = ['niedrig', 'mittel', 'hoch'];
export const STUFE_NAME = { niedrig: 'Niedrig', mittel: 'Mittel', hoch: 'Hoch' };
export const STUFE = (() => {
  const v = Q.get('qualitaet') || lesen('vespera.qualitaet');
  return STUFEN.includes(v) ? v : MOB ? 'niedrig' : 'hoch';
})();
const RANG = { niedrig: 0, mittel: 1, hoch: 2 };

// ab: kleinste Stufe, auf der das Merkmal von selbst läuft ('niedrig' = immer). Nur 'mittel' schaltet heute etwas ab.
// g: Gruppe im Pausenmenü (grafik, leben), t: Name, d: was es tut
export const MERKMALE = {
  innen: { ab: 'niedrig', g: 'grafik', t: 'Fenster mit Innenleben', d: 'Räume hinter den Fenstern (V96)' },
  schnee: { ab: 'niedrig', g: 'grafik', t: 'Schnee auf Dächern und Autos', d: 'V97' },
  regenglas: { ab: 'niedrig', g: 'grafik', t: 'Regen auf der Kamera', d: 'Tropfen im Flug durch Regen (V98)' },
  kino: { ab: 'niedrig', g: 'grafik', t: 'Kino-Look', d: 'Farbstimmung je Viertel, Tiefenschärfe im Gespräch (V99)' },
  nah: { ab: 'niedrig', g: 'grafik', t: 'Fassaden aus der Nähe', d: 'V100' },
  glasspiegel: { ab: 'hoch', g: 'grafik', t: 'Glas-Spiegelung der Türme', d: 'V101' },
  lichtschatten: { ab: 'hoch', g: 'grafik', t: 'Weiche Lichtschatten', d: 'Schatten von Laternen und Scheinwerfern (V102)' },
  himmel: { ab: 'niedrig', g: 'grafik', t: 'Luftschiffe und Himmel', d: 'V103' },
  stoffe: { ab: 'niedrig', g: 'grafik', t: 'Stoffe und Materialien', d: 'V104' },
  verdeckung: { ab: 'niedrig', g: 'grafik', t: 'Umgebungsverdeckung', d: 'Dunkle Ränder an Wandfuß und Boden (V117)' },
  lichtkegel: { ab: 'hoch', g: 'grafik', t: 'Lichtkegel in Räumen', d: 'V118' },
  figurphysik: { ab: 'niedrig', g: 'leben', t: 'Figuren-Physik', d: 'Stolpern, Abfangen (V120)' },
  haut: { ab: 'niedrig', g: 'grafik', t: 'Hautlicht', d: 'Hautrand, Augenglanz (V119)' },
  wehen: { ab: 'niedrig', g: 'grafik', t: 'Fahnen, Markisen, Rauch', d: 'Bewegung im Wind (V121)' },
  scherben: { ab: 'niedrig', g: 'grafik', t: 'Glasbruch', d: 'Scheiben brechen (V122)' },
  wasser: { ab: 'niedrig', g: 'grafik', t: 'Eisschollen und Gischt', d: 'V123' },
  autolicht: { ab: 'niedrig', g: 'grafik', t: 'Autolicht', d: 'Lichthöfe, Bremslichter (V124)' },
  nassglanz: { ab: 'niedrig', g: 'grafik', t: 'Nasse Straßen', d: 'Glanz im nassen Pflaster (V92)' },
  schwaden: { ab: 'hoch', g: 'grafik', t: 'Nebelschwaden', d: 'Ziehender Nebel in den Straßen (V93)' },
  nordlichtwasser: { ab: 'hoch', g: 'grafik', t: 'Nordlicht im Wasser', d: 'V94' },
  raumspiegel: { ab: 'hoch', g: 'grafik', t: 'Raumspiegel', d: 'Marmor und Gold spiegeln den echten Raum (V95)' },
  spuren: { ab: 'niedrig', g: 'grafik', t: 'Spuren im Schnee', d: 'V91' },
  texturen: { ab: 'niedrig', g: 'grafik', t: 'Verwitterte Texturen', d: 'V115' },
  wechsel: { ab: 'niedrig', g: 'leben', t: 'Fließende Übergänge', d: 'Handlungen der Leute gehen ineinander über (V87); ?wechsel=hart wie früher' },
  gedaechtnis: { ab: 'niedrig', g: 'leben', t: 'Gedächtnis der Leute', d: 'V105' },
  reaktionen: { ab: 'niedrig', g: 'leben', t: 'Reaktionen', d: 'V106' },
  gespraeche: { ab: 'niedrig', g: 'leben', t: 'Gespräche', d: 'V107' },
  unterhaltung: { ab: 'niedrig', g: 'leben', t: 'Unterhaltungen', d: 'V108' },
  ablaeufe: { ab: 'niedrig', g: 'leben', t: 'Abläufe', d: 'V109' },
  ereignisse: { ab: 'niedrig', g: 'leben', t: 'Ereignisse', d: 'V110' },
  gruppen: { ab: 'niedrig', g: 'leben', t: 'Gruppen', d: 'V111' },
  plaudern: { ab: 'niedrig', g: 'leben', t: 'Plaudern', d: 'V113' },
  sprechblasen: { ab: 'niedrig', g: 'leben', t: 'Sprechblasen', d: 'Statt Gesprächsfenster (V125)' },
  gegner: { ab: 'niedrig', g: 'leben', t: 'Gegner', d: 'Anarchisten, Räuber, Festnahmen (V60)' },
};
const AUS = new Set(['aus', 'alt', 'hart', '0', 'nein']), AN = new Set(['an', 'neu', '1', 'ja']);
let EIGEN = {};
try { EIGEN = JSON.parse(lesen('vespera.merkmale') || '{}') || {}; } catch (e) { EIGEN = {}; }
const CACHE = Object.create(null);
// Läuft das Merkmal? Unbekannte Namen gelten als an (wie früher jedes !== 'aus').
export function an(name) {
  if (name in CACHE) return CACHE[name];
  const v = Q.get(name), m = MERKMALE[name];
  let r;
  if (v != null && AUS.has(v)) r = false;
  else if (v != null && AN.has(v)) r = true;
  else if (typeof EIGEN[name] === 'boolean') r = EIGEN[name];
  else r = !m || RANG[STUFE] >= RANG[m.ab];
  return (CACHE[name] = r);
}
// Woher kommt der Zustand? Für das Pausenmenü
export function herkunft(name) {
  const v = Q.get(name);
  if (v != null && (AUS.has(v) || AN.has(v))) return 'adresse';
  return typeof EIGEN[name] === 'boolean' ? 'eigen' : 'stufe';
}
// Eigene Wahl merken (wirkt nach dem Neuladen); null nimmt sie zurück
export function merkmalSetzen(name, wert) {
  if (wert == null) delete EIGEN[name]; else EIGEN[name] = !!wert;
  try { localStorage.setItem('vespera.merkmale', JSON.stringify(EIGEN)); } catch (e) { /* privat */ }
}
export function merkmaleZuruecksetzen() { EIGEN = {}; try { localStorage.removeItem('vespera.merkmale'); } catch (e) { /* privat */ } }
export function stufeSetzen(s) { try { localStorage.setItem('vespera.qualitaet', s); } catch (e) { /* privat */ } }
export function naechsteStufe() { return STUFEN[(STUFEN.indexOf(STUFE) + 1) % STUFEN.length]; }
// Prüf- und Fehlersuch-Schalter (?lab=…, ?nokram, ?ereignis=…)
export function param(name) { return Q.get(name); }
export function hatParam(name) { return Q.has(name); }
if (typeof window !== 'undefined') window.vesperaEinstellungen = { STUFE, MERKMALE, an, herkunft, merkmalSetzen, merkmaleZuruecksetzen };
