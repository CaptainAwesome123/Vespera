// Neuaufbau Schritt 1: Messlatte. Misst an 6 festen Orten und vergleicht mit tools/budget.json.
//   npm run messen                  PC-Ansicht messen und gegen das Budget prüfen
//   npm run messen:handy            dasselbe mit Handy-Ansicht (MOBILE)
//   npm run messen -- --festlegen   aktuelle Werte als neues Budget speichern (nur bewusst, im PR begründen)
// Gemessen im Software-Renderer (swiftshader): Zeichenaufrufe, Dreiecke, Geometrien, Texturen, Shader-Programme
// und Speicher sind verlässlich und werden geprüft. Ladezeit und spielMs (Spiel-JavaScript je Bild ohne Zeichnen)
// hängen von der Maschine ab: Ladezeit wird grob geprüft, spielMs nur angezeigt (Vergleich zweier Stände nacheinander).
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const { starteServer } = require('./lib/server');
const ROOT = path.resolve(__dirname, '..'), BUDGET = path.join(__dirname, 'budget.json');
const handy = process.argv.includes('--handy'), festlegen = process.argv.includes('--festlegen');
const ART = handy ? 'handy' : 'pc';
const ORTE = ['menue', 'belmont-platz', 'ladenstrasse', 'hafen', 'flug', 'arbeiterplatz'];
// Spielraum über dem Budget, bevor es als Rückschritt zählt
const SPIEL = { calls: 1.15, triangles: 1.15, geometries: 1.10, textures: 1.10, programs: 1.05, heapMB: 1.20 };   // Speicher schwankt mit der Müllabfuhr bis 18 %
const SPIEL_LADEN = 1.5;   // Ladezeit schwankt im Sandkasten stark
(async () => {
  fs.mkdirSync(path.join(ROOT, 'out'), { recursive: true });
  const { srv, url } = await starteServer(ROOT), aus = path.join(ROOT, 'out', 'mess-' + ART);
  const code = await new Promise(res => {
    const c = spawn(process.execPath, ['tools/test.js', url, aus].concat(handy ? ['mobile'] : []), { cwd: ROOT, stdio: 'inherit',
      env: { ...process.env, THREE_DIR: path.join(ROOT, 'node_modules', 'three'), SPOTS: ORTE.join(','), BILDER: process.env.BILDER || '6' } });
    c.on('exit', res);
  });
  srv.close();
  if (!fs.existsSync(aus + '.json')) { console.log('keine Messwerte, Test abgebrochen (Code ' + code + ')'); process.exit(1); }
  const m = JSON.parse(fs.readFileSync(aus + '.json', 'utf8'));
  const fehler = m.logs.filter(l => l.startsWith('PAGEERROR') || /^error: System /.test(l));   // Schritt 2: Fehler in einem System
  const budget = fs.existsSync(BUDGET) ? JSON.parse(fs.readFileSync(BUDGET, 'utf8')) : {};
  const b = budget[ART];
  const zeilen = [], ueber = [];
  for (const o of ORTE) {
    const w = m.spots[o]; if (!w) { ueber.push(o + ': nicht gemessen'); continue; }
    const z = [o.padEnd(14)];
    for (const k of Object.keys(SPIEL)) {
      const g = b && b.orte[o] && b.orte[o][k], drueber = g != null && w[k] > g * SPIEL[k];
      if (drueber) ueber.push(`${o} ${k}: ${w[k]} statt höchstens ${Math.round(g * SPIEL[k])} (Budget ${g})`);
      z.push(`${k} ${w[k]}${g != null ? '/' + g : ''}${drueber ? ' !' : ''}`);
    }
    z.push(`spiel ${w.spielMs} ms (max ${w.spielMsMax})${b && b.orte[o] && b.orte[o].spielMs != null ? ' / ' + b.orte[o].spielMs : ''}`);
    zeilen.push(z.join('  '));
    if (w.systeme) zeilen.push(' '.repeat(16) + 'teuerste Systeme: ' + w.systeme.map(k => `${k.name} ${k.ms}`).join(', '));
  }
  if (b && b.readyMs && m.readyMs > b.readyMs * SPIEL_LADEN) ueber.push(`Ladezeit ${m.readyMs} ms statt höchstens ${Math.round(b.readyMs * SPIEL_LADEN)}`);
  console.log(`\nMesslatte ${ART.toUpperCase()}  Ladezeit ${m.readyMs} ms${b ? ' (Budget ' + b.readyMs + ')' : ''}\n` + zeilen.join('\n'));
  if (fehler.length) console.log('\nJS-Fehler:\n' + fehler.join('\n'));
  if (festlegen) {
    budget[ART] = { festgelegt: new Date().toISOString().slice(0, 10), readyMs: m.readyMs, orte: {} };
    for (const o of ORTE) if (m.spots[o]) budget[ART].orte[o] = Object.fromEntries(Object.keys(SPIEL).map(k => [k, m.spots[o][k]]).concat([['spielMs', m.spots[o].spielMs]]));
    fs.writeFileSync(BUDGET, JSON.stringify(budget, null, 1) + '\n');
    console.log('\nBudget für ' + ART + ' gespeichert in tools/budget.json');
  } else if (!b) console.log('\nNoch kein Budget für ' + ART + ': npm run messen' + (handy ? ':handy' : '') + ' -- --festlegen');
  else console.log(ueber.length ? '\nÜBER BUDGET:\n  ' + ueber.join('\n  ') : '\nalles im Budget');
  process.exit(fehler.length || (!festlegen && ueber.length) ? 1 : 0);
})();
