// To-Let QR : tiny zero-dependency server (Node.js only)
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const PORT = process.env.PORT || 3000;
const FILE = process.env.VERCEL ? path.join('/tmp', 'data.json') : path.join(__dirname, 'data.json');
let db = { cols: {}, ver: {} };
try { db = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) {}
let timer = null;
const save = () => { clearTimeout(timer); timer = setTimeout(() => fs.writeFile(FILE, JSON.stringify(db), () => {}), 300); };
function lan() {
  for (const list of Object.values(os.networkInterfaces()))
    for (const i of list || []) if (i.family === 'IPv4' && !i.internal) return i.address;
  return 'localhost';
}
const send = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/api/info') return send(res, 200, { lan: 'http://' + lan() + ':' + PORT });
  if (u.pathname === '/api/col') {            // list a collection (only if changed)
    const p = u.searchParams.get('path'), v = +u.searchParams.get('v'), cur = db.ver[p] || 0;
    if (v === cur) return send(res, 200, { same: true, v: cur });
    const c = db.cols[p] || {};
    return send(res, 200, { v: cur, docs: Object.entries(c).map(([id, d]) => ({ ...d, id })) });
  }
  if (u.pathname === '/api/doc' && (req.method === 'PUT' || req.method === 'PATCH')) {   // set / merge a document
    let b = '';
    req.on('data', x => { b += x; if (b.length > 1e7) req.destroy(); });
    req.on('end', () => {
      try {
        const d = JSON.parse(b), p = u.searchParams.get('path'), id = u.searchParams.get('id');
        const c = db.cols[p] = db.cols[p] || {};
        c[id] = req.method === 'PUT' ? d : { ...c[id], ...d };
        db.ver[p] = (db.ver[p] || 0) + 1;
        save(); send(res, 200, { ok: 1 });
      } catch (e) { send(res, 400, { error: 'bad request' }); }
    });
    return;
  }
  fs.readFile(path.join(__dirname, 'public', 'index.html'), (err, html) => {   // the website
    if (err) { res.writeHead(500); return res.end('index.html missing'); }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html);
  });
}).listen(PORT, '0.0.0.0', () => {
  console.log('\nTo-Let QR is running');
  console.log('  On this laptop :  http://localhost:' + PORT);
  console.log('  On your phone  :  http://' + lan() + ':' + PORT + '   (same Wi-Fi)\n');
});
