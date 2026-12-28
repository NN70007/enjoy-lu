/* Serveur local pour essayer l'espace guide et le lecteur sans rien mettre en ligne :
   node guide/dev/serveur-local.js [port]   puis ouvrir http://localhost:8765/guide/
   Les codes de connexion s'affichent dans ce terminal (aucun courriel n'est envoyé). */
const http = require('http'), fs = require('fs'), path = require('path');
const { charger } = require('./google-faux');
const racine = path.join(__dirname, '..', '..'), port = Number(process.argv[2]) || 8765, s = charger();
/* Essai de l'administration en local : admin@exemple.lu est administrateur, Google et Azure ont une fausse clé,
   ElevenLabs n'en a pas ; les « fournisseurs » répondent par un bip (guide/dev/essai.mp3), rien ne sort sur Internet. */
s.proprietes.ADMINS = 'admin@exemple.lu'; s.proprietes.CLE_GOOGLE_TTS = 'locale'; s.proprietes.CLE_AZURE_TTS = 'locale'; s.proprietes.REGION_AZURE_TTS = 'westeurope';
s.proprietes.CLE_STRIPE = 'sk_test_locale'; s.proprietes.CLE_MOLLIE = 'live_locale'; s.proprietes.PAYPAL_CLIENT_ID = 'locale';   /* PayPal : secret manquant, pour voir cet état */
/* IA=1 : fausse clé Claude acceptée ; IA=refus : clé refusée ; IA=plafond : crédit ou plafond ; sans IA : clé manquante */
if (process.env.IA) s.proprietes.CLE_CLAUDE = 'locale';
const bip = fs.readFileSync(path.join(__dirname, 'essai.mp3'));
const fausseTrad = (o) => { const c = JSON.parse(o.payload), l = JSON.parse(c.messages[0].content), m = /vers le (\S+)\./.exec(c.system); return { code: 200, texte: JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(l.map((t) => '[' + (m ? m[1] : '?') + '] ' + t)) }], usage: { input_tokens: 400, output_tokens: 380 }, stop_reason: 'end_turn' }) }; };
s.web.reponse = (url, o) => (url.includes('anthropic.com') && process.env.IA === '1' && url.endsWith('/messages') && JSON.parse(o.payload).system ? fausseTrad(o) : url.includes('anthropic.com') ? (process.env.IA === 'refus' ? { code: 401, texte: '{}' } : process.env.IA === 'plafond' && !url.includes('count_tokens') ? { code: 400, texte: '{}' } : { code: 200, texte: '{}' }) : /stripe|mollie|paypal/.test(url) ? { code: 200, texte: '{}' } : url.includes('googleapis') ? { code: 200, texte: JSON.stringify({ audioContent: bip.toString('base64') }) } : { code: 200, octets: Array.from(bip) });
const vus = new Set();
const COLLECTEUR = `(function(){var S=new Set(),A=['placeholder','aria-label','title','alt'];
function n(x){if(x.nodeType===3){var p=x.parentNode&&x.parentNode.nodeName;if(p==='SCRIPT'||p==='STYLE')return;var t=x.nodeValue.replace(/\\s+/g,' ').trim();if(t)S.add(t);}
else if(x.nodeType===1){A.forEach(function(a){var v=x.getAttribute&&x.getAttribute(a);if(v)S.add('@'+v.trim());});for(var c=x.firstChild;c;c=c.nextSibling)n(c);}}
new MutationObserver(function(m){m.forEach(function(r){if(r.type==='characterData')n(r.target);else if(r.type==='attributes')n(r.target);else r.addedNodes.forEach(n);});}).observe(document,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:A});
function e(){if(document.documentElement)n(document.documentElement);if(S.size){var b=JSON.stringify(Array.from(S));try{fetch('/dev/txt',{method:'POST',body:b,keepalive:true});}catch(x){}}}
setInterval(e,300);addEventListener('pagehide',e);})();`;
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
  /* COLLECTE=1 : relève tous les textes affichés pendant les essais (sert à préparer les traductions des écrans) */
  if (process.env.COLLECTE && req.method === 'POST' && url.pathname === '/dev/txt') {
    let c = ''; req.on('data', (d) => { c += d; });
    req.on('end', () => { try { JSON.parse(c).forEach((t) => vus.add(t)); fs.writeFileSync('/tmp/textes.json', JSON.stringify([...vus].sort(), null, 1)); } catch (e) {} res.writeHead(204); res.end(); });
    return;
  }
  if (url.pathname === '/dev/dernier-code') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end(s.dernierCode() || ''); }
  let f = path.normalize(path.join(racine, decodeURIComponent(url.pathname)));
  if (!f.startsWith(racine)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end('introuvable'); }
  if (process.env.COLLECTE && path.extname(f) === '.html') {
    res.writeHead(200, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-store' });
    return res.end(fs.readFileSync(f, 'utf8').replace('<head>', '<head><script>' + COLLECTEUR + '</script>'));
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
}).listen(port, '127.0.0.1', () => console.log('Serveur local : http://localhost:' + port + '/guide/'));
