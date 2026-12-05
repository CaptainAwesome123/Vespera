// Kleiner statischer Server für die Tests (läuft im selben Prozess, kein zweites Terminal nötig).
// Liefert den Repo-Ordner aus; three.js kommt in den Tests über THREE_DIR aus node_modules/three.
const http = require('http'), fs = require('fs'), path = require('path');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.mjs': 'application/javascript', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary',
  '.ktx2': 'image/ktx2', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json', '.css': 'text/css', '.bin': 'application/octet-stream' };
function starteServer(root, port = 0) {
  return new Promise(res => {
    const srv = http.createServer((q, r) => {
      let rel = decodeURIComponent(q.url.split('?')[0]); if (rel.endsWith('/')) rel += 'index.html';
      const fp = path.join(root, path.normalize(rel).replace(/^(\.\.[/\\])+/, ''));
      if (!fp.startsWith(root) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'Content-Type': TYPES[path.extname(fp).toLowerCase()] || 'application/octet-stream' });
      fs.createReadStream(fp).pipe(r);
    });
    srv.listen(port, '127.0.0.1', () => res({ srv, url: `http://127.0.0.1:${srv.address().port}/` }));
  });
}
module.exports = { starteServer };
