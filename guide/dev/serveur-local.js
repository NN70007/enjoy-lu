/* Serveur local pour essayer l'espace guide et le lecteur sans rien mettre en ligne :
   node guide/dev/serveur-local.js [port]   puis ouvrir http://localhost:8765/guide/
   Les codes de connexion s'affichent dans ce terminal (aucun courriel n'est envoyé). */
const http = require('http'), fs = require('fs'), path = require('path');
const { charger } = require('./google-faux');
const racine = path.join(__dirname, '..', '..'), port = Number(process.argv[2]) || 8765, s = charger();
/* Essai de l'administration en local : admin@exemple.lu est administrateur, Google et Azure ont une fausse clé,
   ElevenLabs n'en a pas ; les « fournisseurs » répondent par un bip (guide/dev/essai.mp3), rien ne sort sur Internet. */
s.proprietes.ADMINS = 'admin@exemple.lu'; s.proprietes.CLE_GOOGLE_TTS = 'locale'; s.proprietes.CLE_AZURE_TTS = 'locale'; s.proprietes.REGION_AZURE_TTS = 'westeurope';
const bip = fs.readFileSync(path.join(__dirname, 'essai.mp3'));
s.web.reponse = (url) => (url.includes('googleapis') ? { code: 200, texte: JSON.stringify({ audioContent: bip.toString('base64') }) } : { code: 200, octets: Array.from(bip) });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json' };
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'POST' && url.pathname === '/api-local') {
    let corps = '';
    req.on('data', (d) => { corps += d; });
    req.on('end', () => {
      const avant = s.courriels.length, rep = s.ctx.doPost({ postData: { contents: corps } }).texte;
      if (s.courriels.length > avant) console.log('Code de connexion pour ' + s.courriels[avant].a + ' : ' + s.dernierCode());
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(rep);
    });
    return;
  }
  if (url.pathname === '/dev/dernier-code') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end(s.dernierCode() || ''); }
  let f = path.normalize(path.join(racine, decodeURIComponent(url.pathname)));
  if (!f.startsWith(racine)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end('introuvable'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
}).listen(port, '127.0.0.1', () => console.log('Serveur local : http://localhost:' + port + '/guide/'));
