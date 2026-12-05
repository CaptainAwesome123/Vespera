/* =====================================================================
   Neuaufbau Schritt 5: SPIELSTÄNDE (Prinzip von SaveGame-Slots in Unreal)
   Drei Spielstände. Die Module speichern weiter wie bisher unter ihren eigenen Schlüsseln im Browser
   (Kontor, Ruf, Gedächtnis, Zeitung, Karte, Krater, Kasimir, Verstecke): das ist der laufende Stand.
   Dieses Modul legt davon Abzüge in drei Plätze ('vespera.spielstand.1' bis '.3'):
   - der aktive Platz wird jede Minute und beim Verlassen oder Verstecken der Seite nachgeführt;
   - ein anderer Platz wird geladen, indem seine Schlüssel zurückgeschrieben werden und die Seite neu lädt
     (so starten alle Module sauber aus dem gewählten Stand, ohne dass jedes Modul ein Laden-Gegenstück braucht);
   - ein leerer Platz beginnt ein neues Spiel.
   Einstellungen (Ton, Stimmen, Ansicht, Qualität, Merkmale) gehören nicht zum Spielstand, sie gelten für alle.
   Wer neuen Fortschritt speichert, trägt seinen Schlüssel in SPIELSTAND_SCHLUESSEL ein; einen Speicher, der
   sonst erst später schreibt, meldet er mit spielstandSichern(fn) an.
   Dieses Modul importiert nur einfache Bausteine; das Pausenmenü holt sich die Einträge über spielstandZeilen().
   ===================================================================== */
import { U } from './core.js';
import { player } from './player.js';
import { system } from './systeme.js';

export const SPIELSTAND_SCHLUESSEL = ['vespera.kontor', 'vespera.ruf', 'vespera.gedaechtnis', 'vespera.zeitung', 'vespera-karte',
  'vespera-krater', 'vespera-kasimir', 'vespera-verstecke'];
export const PLAETZE = 3;
const PLATZ = n => 'vespera.spielstand.' + n, AKTIV = 'vespera.spielstand.aktiv', ORT = 'vespera.spielstand.ort';
const SICHERN = [];
export const SPIELSTAND = { aktiv: 1, geladen: null };

const lies = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const schreib = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (e) { return false; } };
const json = k => { try { return JSON.parse(lies(k) || 'null'); } catch (e) { return null; } };

// Module, die nur gelegentlich schreiben (Kontor, Ruf, Gedächtnis), melden hier ihre Speicherfunktion an
export function spielstandSichern(fn) { SICHERN.push(fn); }

export function platzInfo(n) {
  const s = json(PLATZ(n)); if (!s) return null;
  let lm = null; try { const kt = JSON.parse(s.d['vespera.kontor'] || 'null'); if (kt && typeof kt.cash === 'number') lm = kt.cash; } catch (e) { /* alt */ }
  return { zeit: s.zeit, lm, tag: s.tag || null };
}
function ortJetzt() {
  // nur zu Fuß draußen am Boden: sonst (Wagen, Luftschiff, Räume) beginnt der Stand am üblichen Startpunkt
  if (player.fly || !player.onGround || U.uInside.value > 0.5 || player.p.y > 3) return null;
  return { p: player.p.toArray().map(v => +v.toFixed(2)), yaw: +player.yaw.toFixed(3), pitch: 0.12 };
}
// laufenden Stand in den aktiven Platz legen
export function spielstandSpeichern(n = SPIELSTAND.aktiv, mitOrt = true) {
  for (const f of SICHERN) try { f(); } catch (e) { console.warn('Spielstand:', e); }
  const d = {}; for (const k of SPIELSTAND_SCHLUESSEL) { const v = lies(k); if (v != null) d[k] = v; }
  let tag = null; try { const kt = JSON.parse(d['vespera.kontor'] || 'null'); if (kt) tag = kt.day; } catch (e) { /* alt */ }
  return schreib(PLATZ(n), JSON.stringify({ v: 1, zeit: Date.now(), tag, ort: mitOrt ? ortJetzt() : null, d }));
}
// anderen Platz laden: aktuellen sichern, Schlüssel zurückschreiben, neu laden. Leerer Platz = neues Spiel.
export function spielstandLaden(n) {
  if (n !== SPIELSTAND.aktiv) spielstandSpeichern(SPIELSTAND.aktiv);
  const s = json(PLATZ(n)), d = (s && s.d) || {};
  for (const k of SPIELSTAND_SCHLUESSEL) schreib(k, d[k] != null ? d[k] : null);
  schreib(AKTIV, String(n));
  try { if (s && s.ort) sessionStorage.setItem(ORT, JSON.stringify(s.ort)); else sessionStorage.removeItem(ORT); } catch (e) { /* privat */ }
  SPIELSTAND.laedt = true;
  location.reload();
}
// aktiven Platz von vorn beginnen
export function spielstandNeu(n = SPIELSTAND.aktiv) {
  for (const f of SICHERN) try { f(); } catch (e) { /* egal */ }   // leert die „geändert“-Merker, sonst schreibt beforeunload den alten Stand zurück
  schreib(PLATZ(n), null);
  for (const k of SPIELSTAND_SCHLUESSEL) schreib(k, null);
  schreib(AKTIV, String(n));
  try { sessionStorage.removeItem(ORT); } catch (e) { /* privat */ }
  SPIELSTAND.laedt = true;
  location.reload();
}
// Startort nach dem Laden (boot.js übergibt ihn an start)
export function ladeOrt() {
  try { const o = JSON.parse(sessionStorage.getItem(ORT) || 'null'); sessionStorage.removeItem(ORT); return o; } catch (e) { return null; }
}

// Beim Start: aktiven Platz bestimmen; beim allerersten Mal wird der bisherige Fortschritt zu Platz 1
(function anfang() {
  const a = +lies(AKTIV); SPIELSTAND.aktiv = a >= 1 && a <= PLAETZE ? a : 1;
  if (!lies(AKTIV)) { schreib(AKTIV, '1'); if (!lies(PLATZ(1))) spielstandSpeichern(1, false); }   // ohne Ort: player.js ist hier noch nicht ausgewertet
})();

if (typeof window !== 'undefined') {
  // jede Minute nachführen, außerdem beim Verlassen und Verstecken der Seite
  system('spielstand', () => { if (!SPIELSTAND.laedt) spielstandSpeichern(); }, { prio: 960, takt: 1 / 60 });
  const weg = () => { if (!SPIELSTAND.laedt) spielstandSpeichern(); };
  window.addEventListener('pagehide', weg);
  document.addEventListener('visibilitychange', () => { if (document.hidden) weg(); });
}

// Zeilen fürs Pausenmenü: je Platz eine Zeile (laden oder hier speichern), dazu „von vorn“ mit Bestätigung
const fmt = t => { const d = new Date(t); return d.toLocaleDateString('de-AT', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' }); };
const lumen = c => c == null ? '' : ' · ' + Math.round(c / 100).toLocaleString('de-AT') + ' Lm';
export function spielstandZeilen(toast) {
  let neuT = 0;
  const z = [];
  for (let n = 1; n <= PLAETZE; n++) z.push({
    id: 'platz' + n, k: [], t: 'Spielstand ' + n,
    d: n === SPIELSTAND.aktiv ? 'Läuft gerade. Klicken speichert sofort (sonst jede Minute von selbst)' : 'Klicken lädt diesen Stand (der laufende wird vorher gesichert). Leer: neues Spiel',
    an: () => { const i = platzInfo(n), a = n === SPIELSTAND.aktiv ? 'aktiv · ' : ''; return i ? a + fmt(i.zeit) + (i.tag ? ' · Tag ' + i.tag : '') + lumen(i.lm) : a + 'leer'; },
    act: () => { if (n === SPIELSTAND.aktiv) { toast(spielstandSpeichern() ? 'Spielstand ' + n + ' gespeichert' : 'Speichern nicht möglich (privates Fenster?)'); } else { toast('Spielstand ' + n + ' wird geladen …'); setTimeout(() => spielstandLaden(n), 60); } },
  });
  z.push({ id: 'platzneu', k: [], t: 'Aktiven Spielstand von vorn beginnen', d: 'Kontor, Ruf, Funde und Gedächtnis der Leute auf Anfang. Zweimal klicken',
    act: () => { const t = performance.now(); if (t - neuT < 4000) { spielstandNeu(); return; } neuT = t; toast('Noch einmal klicken: Spielstand ' + SPIELSTAND.aktiv + ' beginnt von vorn'); } });
  return z;
}
