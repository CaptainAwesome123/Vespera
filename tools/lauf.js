// Schritt 1 Neuaufbau: EIN Befehl für alle Prüfungen.
//   npm test                     Modulprüfung + alle tools/*-test.js nacheinander
//   npm test -- kontor bahn      nur diese Tests (Name ohne -test.js)
//   npm test -- --nur-module     nur die Modulprüfung (Sekunden)
// Startet selbst einen Server, bedient three.js aus node_modules (npm install), schreibt out/testlauf.json.
// Im Software-Renderer lädt jeder Test die ganze Stadt: ein voller Lauf dauert Stunden, einzelne Tests Minuten.
const { spawnSync, spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const { starteServer } = require('./lib/server');
const ROOT = path.resolve(__dirname, '..'), THREE_DIR = path.join(ROOT, 'node_modules', 'three');
const args = process.argv.slice(2), nurModule = args.includes('--nur-module'), wahl = args.filter(a => !a.startsWith('--'));
const MAX_MIN = +(process.env.TEST_MINUTEN || 25);   // Zeitgrenze je Test
(async () => {
  if (!fs.existsSync(THREE_DIR)) { console.log('Bitte zuerst: npm install'); process.exit(2); }
  fs.mkdirSync(path.join(ROOT, 'out'), { recursive: true });
  const bericht = { start: new Date().toISOString(), ergebnisse: [] };
  const t0 = Date.now(), mod = spawnSync(process.execPath, ['tools/check-modules.js', '.'], { cwd: ROOT, encoding: 'utf8' });
  const modOk = mod.status === 0;
  console.log((modOk ? 'OK     ' : 'FEHLER ') + 'Modulprüfung  ' + (mod.stdout.match(/TDZ risks: \d+/) || [''])[0] + ', ' + (mod.stdout.match(/free names: \d+/) || [''])[0]);
  if (!modOk) console.log(mod.stdout.split('\n').filter(l => !l.startsWith('eval order')).join('\n') + mod.stderr);
  bericht.ergebnisse.push({ name: 'module', ok: modOk, sek: Math.round((Date.now() - t0) / 1000) });
  if (!modOk || nurModule) return ende(bericht);
  const alle = fs.readdirSync(path.join(ROOT, 'tools')).filter(f => f.endsWith('-test.js')).map(f => f.replace(/-test\.js$/, '')).sort();
  const tests = wahl.length ? wahl.filter(n => alle.includes(n)) : alle;
  for (const n of wahl) if (!alle.includes(n)) console.log('unbekannter Test:', n, '(vorhanden:', alle.join(', ') + ')');
  const { srv, url } = await starteServer(ROOT);
  for (const n of tests) {
    const t = Date.now();
    const r = await new Promise(res => {
      const c = spawn(process.execPath, [`tools/${n}-test.js`, url], { cwd: ROOT, env: { ...process.env, THREE_DIR } });
      let log = ''; c.stdout.on('data', d => log += d); c.stderr.on('data', d => log += d);
      const zu = setTimeout(() => { log += '\nZEITGRENZE ' + MAX_MIN + ' min'; c.kill('SIGKILL'); }, MAX_MIN * 60000);
      c.on('exit', code => { clearTimeout(zu); res({ code, log }); });
    });
    const ok = r.code === 0, sek = Math.round((Date.now() - t) / 1000);
    const fehler = r.log.split('\n').filter(l => /^FEHLER|PAGEERROR|ZEITGRENZE/.test(l)).slice(0, 8);
    console.log((ok ? 'OK     ' : 'FEHLER ') + n.padEnd(14) + String(sek).padStart(5) + ' s' + (ok ? '' : '\n   ' + fehler.join('\n   ')));
    fs.writeFileSync(path.join(ROOT, 'out', `test-${n}.log`), r.log);
    bericht.ergebnisse.push({ name: n, ok, sek, fehler });
  }
  srv.close();
  ende(bericht);
})();
function ende(b) {
  const bad = b.ergebnisse.filter(e => !e.ok);
  b.ende = new Date().toISOString(); b.ok = !bad.length;
  fs.writeFileSync(path.join(ROOT, 'out', 'testlauf.json'), JSON.stringify(b, null, 1));
  console.log(`\n${b.ergebnisse.length - bad.length} von ${b.ergebnisse.length} bestanden` + (bad.length ? ': fehlgeschlagen ' + bad.map(e => e.name).join(', ') : ''));
  process.exit(bad.length ? 1 : 0);
}
