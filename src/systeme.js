/* =====================================================================
   Neuaufbau Schritt 2: System-Register (Prinzip der Subsysteme und des Tick-Takts in Unreal)
   Jedes System meldet sich einmal an: system(name, fn, { prio, takt }).
   - prio: Reihenfolge im Bild (klein zuerst). frame() in performance.js belegt 100 bis 950 in Hunderterschritten,
     andere Module hängen sich mit eigener Zahl dazwischen (ohne Angabe 900: nach der Welt, vor HUD und Zeichnen).
   - takt: 0 = jedes Bild; sonst Aufrufe pro Sekunde (echte Zeit). Die Zeit dazwischen wird gesammelt und als ein
     größeres dt übergeben, damit nichts schneller oder langsamer läuft, nur seltener.
   - fn(dt, rdt, t, raw): dt = Weltzeit (mit Zeitlupe), rdt = echte Zeit (höchstens 0,05 s), t = Weltuhr,
     raw = echte Zeit ohne Grenze (für eigene Uhren wie Kontor und Wetter).
   Ein Fehler in einem System hält das Spiel nicht mehr an: er wird gemeldet (höchstens dreimal je System),
   die anderen Systeme laufen weiter. Mit SYS.mess = true (Taste P) misst jedes System seine Zeit.
   Dieses Modul importiert nichts.
   ===================================================================== */
export const SYS = { liste: [], mess: false, fehler: 0, bilder: 0 };
export function system(name, fn, opt = {}) {
  const alt = SYS.liste.findIndex(s => s.name === name);
  const s = { name, fn, prio: opt.prio != null ? opt.prio : 900, takt: opt.takt || 0, acc: 0, racc: 0, raw: 0, an: true, sum: 0, msMax: 0, aufrufe: 0, fehler: 0 };
  if (alt >= 0) SYS.liste.splice(alt, 1);
  let i = SYS.liste.length; while (i > 0 && SYS.liste[i - 1].prio > s.prio) i--;   // gleiche prio: Reihenfolge der Anmeldung
  SYS.liste.splice(i, 0, s);
  return s;
}
export function systemAn(name, an) { const s = SYS.liste.find(x => x.name === name); if (s) s.an = !!an; return s; }
export function runSystems(dt, rdt, t, raw) {
  const mess = SYS.mess, L = SYS.liste;
  if (mess) SYS.bilder++;
  for (let i = 0; i < L.length; i++) {
    const s = L[i];
    if (!s.an) continue;
    let d = dt, rd = rdt, rw = raw;
    if (s.takt) {
      s.acc += dt; s.racc += rdt; s.raw += raw;
      if (s.racc < 1 / s.takt) continue;
      d = s.acc; rd = s.racc; rw = s.raw; s.acc = s.racc = s.raw = 0;
    }
    const a = mess ? performance.now() : 0;
    try { s.fn(d, rd, t, rw); } catch (e) { SYS.fehler++; if (s.fehler++ < 3) console.error('System ' + s.name + ':', e); }
    if (mess) { const m = performance.now() - a; s.sum += m; if (m > s.msMax) s.msMax = m; s.aufrufe++; }
  }
}
// Die teuersten Systeme: mittlere ms je Bild seit dem letzten Zurücksetzen (seltene Systeme auf alle Bilder verteilt)
export function systemKosten(n = 8) {
  const B = Math.max(1, SYS.bilder);
  return SYS.liste.filter(s => s.aufrufe).map(s => ({ name: s.name, ms: +(s.sum / B).toFixed(2), max: +s.msMax.toFixed(1), takt: s.takt || 'Bild' }))
    .sort((a, b) => b.ms - a.ms).slice(0, n);
}
export function systemMessung(an) { SYS.mess = !!an; SYS.bilder = 0; for (const s of SYS.liste) { s.sum = 0; s.msMax = 0; s.aufrufe = 0; } }
