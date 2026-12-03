const http = require('http'), fs = require('fs'), path = require('path');
const players = {}, items = [false, false, false], log = [], clients = new Set();
const html = () => fs.readFileSync(path.join(__dirname, 'index.html'));
const body = req => new Promise(r => { let d = ''; req.on('data', c => d += c); req.on('end', () => { try { r(JSON.parse(d)); } catch { r({}); } }); });

http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url.startsWith('/events')) {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    clients.add(res); req.on('close', () => clients.delete(res)); return;
  }
  if (req.method === 'POST') {
    const b = await body(req), now = Date.now(); let out = {};
    if (req.url === '/join') {
      const used = new Set(Object.values(players).map(p => p.house));
      let house = 0; while (used.has(house) && house < 8) house++;
      const id = Math.random().toString(36).slice(2, 9);
      players[id] = { id, name: String(b.name || 'Gezgin').slice(0, 12), color: b.color || '#e4572e', house: house < 8 ? house : -1, x: 400, y: 400, t: now };
      out = { id, house: players[id].house };
    } else if (players[b.id]) {
      const p = players[b.id]; p.t = now;
      if (req.url === '/move') { p.x = +b.x || 0; p.y = +b.y || 0; }
      if (req.url === '/chat') { p.msg = String(b.text || '').slice(0, 80); p.mt = now; log.push({ n: p.name, t: p.msg }); if (log.length > 6) log.shift(); }
      if (req.url === '/pick' && items[b.i] === false) items[b.i] = true;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(out));
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html());
}).listen(process.env.PORT || 3000);

setInterval(() => {
  const now = Date.now();
  for (const id in players) if (now - players[id].t > 10000) delete players[id];
  const list = Object.values(players).map(p => ({ id: p.id, name: p.name, color: p.color, house: p.house, x: p.x, y: p.y, msg: now - (p.mt || 0) < 7000 ? p.msg : '' }));
  const data = 'data: ' + JSON.stringify({ players: list, items, log }) + '\n\n';
  clients.forEach(c => c.write(data));
}, 100);
