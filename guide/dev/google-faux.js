/* Faux services Google pour faire tourner guide/serveur/Code.gs hors ligne (tests et serveur local).
   La fausse feuille imite deux pièges de Google Sheets : un texte numérique devient un nombre,
   et un texte qui commence par = + - @ serait lu comme une formule (ici : erreur). */
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');

function fausseFeuille(nom) {
  const lignes = [];
  const coercer = (v) => {
    if (typeof v === 'string') {
      if (/^[=+\-@]/.test(v)) throw new Error('Formule possible dans la feuille ' + nom + ' : ' + v.slice(0, 30));
      if (v !== '' && /^-?\d+(\.\d+)?$/.test(v) && v.length < 15) return Number(v);
    }
    return v;
  };
  return {
    _lignes: lignes,
    appendRow(r) { lignes.push(r.map(coercer)); },
    getDataRange() { return { getValues: () => lignes.map((r) => r.slice()) }; },
    getRange(l, c, nl, nc) { return { setValues: (v) => { for (let i = 0; i < nl; i++) for (let j = 0; j < nc; j++) lignes[l - 1 + i][c - 1 + j] = coercer(v[i][j]); } }; },
    deleteRow(l) { lignes.splice(l - 1, 1); }
  };
}

function charger() {
  const feuilles = {}, proprietes = {}, cache = {}, courriels = [], appelsWeb = [];
  const web = { reponse: null }, fichiers = {}, dossiers = {};   /* web.reponse(url, options) -> { code, texte } ou { code, octets } */
  const horloge = { t: Date.now() };
  const ctx = {
    console,
    SpreadsheetApp: { getActiveSpreadsheet: () => ({
      getSheetByName: (n) => feuilles[n] || null,
      insertSheet: (n) => (feuilles[n] = fausseFeuille(n))
    }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in proprietes ? proprietes[k] : null), setProperty: (k, v) => { proprietes[k] = String(v); } }) },
    CacheService: { getScriptCache: () => ({
      get: (k) => (cache[k] && cache[k].fin > horloge.t ? cache[k].v : null),
      put: (k, v, s) => { cache[k] = { v: String(v), fin: horloge.t + s * 1000 }; }
    }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    MailApp: { sendEmail: (a, sujet, corps) => courriels.push({ a, sujet, corps }) },
    UrlFetchApp: { fetch: (url, options) => {
      appelsWeb.push({ url, options });
      const r = (web.reponse && web.reponse(url, options)) || { code: 500, texte: 'pas de réponse simulée' };
      return { getResponseCode: () => r.code, getContentText: () => (r.texte !== undefined ? r.texte : ''), getContent: () => (r.octets || []).map((b) => (b > 127 ? b - 256 : b)) };
    } },
    DriveApp: (() => {
      const fiche = (id) => ({ getId: () => id, setTrashed: (v) => { fichiers[id].corbeille = v; }, getBlob: () => ({ getBytes: () => { if (fichiers[id].corbeille) throw new Error('fichier à la corbeille'); return fichiers[id].octets.slice(); } }) });
      const dossier = (id) => ({ getId: () => id, createFile: (blob) => { const f = 'fichier-' + crypto.randomUUID(); fichiers[f] = { nom: blob.nom, octets: blob.octets.slice(), dossier: id }; return fiche(f); } });
      return { createFolder: (nom) => { const id = 'dossier-' + crypto.randomUUID(); dossiers[id] = nom; return dossier(id); },
        getFolderById: (id) => { if (!dossiers[id]) throw new Error('dossier introuvable'); return dossier(id); },
        getFileById: (id) => { if (!fichiers[id]) throw new Error('fichier introuvable'); return fiche(id); } };
    })(),
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ texte: t, setMimeType() { return this; } }) },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      newBlob: (octets, mime, nom) => ({ octets, mime, nom }),
      base64Decode: (t) => Array.from(Buffer.from(t, 'base64')).map((b) => (b > 127 ? b - 256 : b)),
      base64Encode: (o) => (typeof o === 'string' ? Buffer.from(o, 'utf8') : Buffer.from(o.map((b) => (b + 256) % 256))).toString('base64'),
      computeDigest: (algo, texte) => Array.from(crypto.createHash('sha256').update(texte, 'utf8').digest()).map((b) => (b > 127 ? b - 256 : b))
    }
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'serveur', 'Code.gs'), 'utf8'), ctx, { filename: 'Code.gs' });
  ctx.maintenant_ = () => horloge.t;
  const appel = (action, params) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(Object.assign({ action }, params || {})) } }).texte);
  const dernierCode = () => { const m = courriels.length && /code de connexion est : (\d{6})/.exec(courriels[courriels.length - 1].corps); return m ? m[1] : null; };
  return { ctx, appel, feuilles, courriels, horloge, dernierCode, proprietes, appelsWeb, web, fichiers, dossiers };
}
module.exports = { charger };
