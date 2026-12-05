/* =====================================================================
   Neuaufbau Schritt 6: EIN FENSTERSTAPEL (Prinzip des UI-Stacks / CommonUI in Unreal)
   Jedes Fenster (Karte, Kontor, Inventar, Ruf, Zeitung, Gespräch, Mischpult, Speisekarte, Tastenübersicht)
   meldet sich einmal mit fensterMelden(id, offen, zu) an: offen() sagt, ob es gerade offen ist, zu() schließt es.
   Esc schließt immer das zuletzt geöffnete Fenster und nur dieses; das Spiel pausiert dabei nicht nebenbei.
   Die Reihenfolge merkt sich das Modul selbst (jedes Bild wird nachgesehen, was neu aufging), die Fenster-Module
   müssen dafür nichts ändern. fensterOffen() sagt, ob gerade irgendein Fenster offen ist (z. B. für die Tastenbelegung).
   Dieses Modul importiert nichts und muss vor allen anderen Tasten-Lauschern ausgewertet werden (boot.js lädt es zuerst).
   ===================================================================== */
export const FENSTER = { liste: [], zaehler: 0, sperre: () => false };   // sperre: tasten.js wartet gerade auf eine neue Taste

export function fensterMelden(id, offen, zu) {
  const alt = FENSTER.liste.findIndex(f => f.id === id); if (alt >= 0) FENSTER.liste.splice(alt, 1);
  FENSTER.liste.push({ id, offen, zu, seit: 0, war: false });
}
// nachsehen, was neu aufging (wird jedes Bild und vor jedem Esc aufgerufen)
export function fensterPruefen() {
  for (const f of FENSTER.liste) {
    let o = false; try { o = !!f.offen(); } catch (e) { o = false; }
    if (o && !f.war) f.seit = ++FENSTER.zaehler;
    f.war = o;
  }
}
export function fensterOben() {
  fensterPruefen();
  let top = null; for (const f of FENSTER.liste) if (f.war && (!top || f.seit > top.seit)) top = f;
  return top;
}
export function fensterOffen() { return !!fensterOben(); }

if (typeof window !== 'undefined') {
  window.addEventListener('keydown', e => {
    if (e.code !== 'Escape' || FENSTER.sperre()) return;
    const f = fensterOben(); if (!f) return;
    e.preventDefault(); e.stopImmediatePropagation();
    try { f.zu(); } catch (er) { console.warn('Fenster ' + f.id + ':', er); }
    fensterPruefen();
  }, true);
}
