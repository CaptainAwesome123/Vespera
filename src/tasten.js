/* =====================================================================
   Neuaufbau Schritt 6: TASTENBELEGUNG AN EINER STELLE (Prinzip von Enhanced Input in Unreal)
   data/tasten.json listet jede Spielaktion mit ihrer Standardtaste (code und Zeichen). Legt der Spieler im
   Pausenmenü eine Aktion auf eine andere Taste, übersetzt dieses Modul den Tastendruck, bevor ihn irgendein anderes
   Modul sieht: die neue Taste kommt bei allen als die Standardtaste an, die alte Taste ist dann frei.
   So bleiben die vielen Module (Kräfte, Karte, Kontor, Zeitung …) unverändert und reagieren trotzdem auf die neue Wahl.
   Übersetzt wird nur im laufenden Spiel ohne offenes Fenster (in Karte, Inventar usw. gelten die Tasten wie gewohnt),
   nie in Eingabefeldern und nie mit Strg, Alt oder Cmd. Esc, Tab und F1 lassen sich nicht umlegen.
   Die Wahl bleibt im Browser gespeichert ('vespera.tasten.belegung') und gehört nicht zum Spielstand.
   Muss vor allen anderen Tasten-Lauschern ausgewertet werden (boot.js lädt es zuerst).
   ===================================================================== */
import TASTEN_DATEN from '../data/tasten.json' with { type: 'json' };
import { fensterOffen, FENSTER } from './fenster.js';

export const AKTIONEN = TASTEN_DATEN.aktionen;
const SPEICHER = 'vespera.tasten.belegung', FEST = new Set(['Escape', 'Tab', 'F1', 'F5', 'F11', 'F12', 'MetaLeft', 'MetaRight']);
export const TB = { eigen: {}, warte: null, nachher: null, phys: new Map(), frei: [], runter: new Map(), layout: null };
try { TB.eigen = JSON.parse(localStorage.getItem(SPEICHER) || '{}') || {}; } catch (e) { TB.eigen = {}; }

function neuBauen() {
  TB.phys.clear(); TB.frei = [];
  for (const a of AKTIONEN) { const c = TB.eigen[a.id]; if (c && c !== a.code) { TB.phys.set(c, a); TB.frei.push(a); } }
}
neuBauen();
FENSTER.sperre = () => !!TB.warte;
function sichern() { try { localStorage.setItem(SPEICHER, JSON.stringify(TB.eigen)); } catch (e) { /* privat */ } }

export function tasteVon(id) { const a = AKTIONEN.find(x => x.id === id); return a ? (TB.eigen[id] || a.code) : null; }
export function tasteSetzen(id, code) {
  for (const k in TB.eigen) if (TB.eigen[k] === code) delete TB.eigen[k];   // eine Taste gehört nur einer Aktion
  const a = AKTIONEN.find(x => x.id === id);
  if (!a || code === a.code) delete TB.eigen[id]; else TB.eigen[id] = code;
  sichern(); neuBauen();
}
export function tastenZuruecksetzen() { TB.eigen = {}; sichern(); neuBauen(); }
// Nächsten Tastendruck als neue Taste für id nehmen; fertig(code|null) meldet das Ergebnis
export function tasteAbwarten(id, fertig) { TB.warte = id; TB.nachher = fertig; }

// lesbarer Name einer Taste (mit echter Tastaturbelegung, wenn der Browser sie verrät)
const NAMEN = { Space: 'Leertaste', ShiftLeft: 'Shift', ShiftRight: 'Shift rechts', ControlLeft: 'Strg', ControlRight: 'Strg rechts', AltLeft: 'Alt',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Enter: 'Enter', Backspace: '⌫', CapsLock: 'Feststell', Semicolon: 'Ö', Quote: 'Ä', BracketLeft: 'Ü',
  Minus: 'ß', Equal: '´', Backquote: '^', Comma: ',', Period: '.', Slash: '-', Backslash: '#', IntlBackslash: '<' };
export function tasteName(code) {
  if (!code) return '';
  const l = TB.layout && TB.layout.get(code); if (l && l.trim()) return l.toUpperCase();
  if (NAMEN[code]) return NAMEN[code];
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Numpad/.test(code)) return 'Num ' + code.slice(6);
  return code;
}
try { navigator.keyboard?.getLayoutMap?.().then(m => { TB.layout = m; }).catch(() => {}); } catch (e) { /* ohne */ }

let eigenerDruck = false;
function imSpiel() { const ov = document.getElementById('overlay'); return !!ov && ov.hidden; }
function feld(t) { return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); }
function weiter(e, a, typ) {
  const n = new KeyboardEvent(typ, { code: a.code, key: a.key, shiftKey: e.shiftKey, repeat: e.repeat, bubbles: true, cancelable: true });
  eigenerDruck = true;
  try { (e.target || window).dispatchEvent(n); } finally { eigenerDruck = false; }
  e.stopImmediatePropagation(); e.preventDefault();
}
function frei(e) {   // alte Standardtaste einer umgelegten Aktion: schlucken
  const k = (e.key || '').toLowerCase();
  return TB.frei.find(a => e.code === a.code || (a.key.length === 1 && k === a.key));
}
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', e => {
    if (eigenerDruck) return;
    if (TB.warte) {   // neue Taste festlegen
      e.stopImmediatePropagation(); e.preventDefault();
      if (e.repeat) return;
      const id = TB.warte, f = TB.nachher; TB.warte = TB.nachher = null;
      if (e.code === 'Escape' || FEST.has(e.code)) { f && f(null); return; }
      tasteSetzen(id, e.code); f && f(e.code);
      return;
    }
    if (!TB.phys.size || e.ctrlKey || e.metaKey || e.altKey || feld(e.target) || !imSpiel() || fensterOffen()) return;
    const a = TB.phys.get(e.code);
    if (a) { TB.runter.set(e.code, a); weiter(e, a, 'keydown'); return; }
    if (frei(e)) { e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
  window.addEventListener('keyup', e => {
    if (eigenerDruck) return;
    const a = TB.runter.get(e.code);
    if (a) { TB.runter.delete(e.code); weiter(e, a, 'keyup'); }
  }, true);
}
