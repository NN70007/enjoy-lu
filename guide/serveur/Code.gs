/* Audioguides pour guides — serveur Apps Script (pilote, sans paiement)
   Base : la feuille Google à laquelle ce script est attaché. Aucune donnée n'est lue sans passer par ce script. */
var VERSION = '2026-12-26.1';
var CONFIG = {
  SESSION_JOURS: 30, CODE_MINUTES: 10, ESSAIS_CODE: 5,
  TOURS_PUBLIES_GRATUIT: 1, PLACES_GRATUITES_MOIS: 5,
  MAX_ARRETS: 40, MAX_TEXTE: 6000, MAX_TRACE: 5000, MAX_PLACES_GROUPE: 50,
  DUREES_HEURES: [24, 72, 168], ESSAIS_OUVERTURE_HEURE: 30
};
var FEUILLES = {
  Guides: ['email', 'nom', 'cree', 'offre'],
  Connexions: ['email', 'hash', 'expire', 'essais', 'cree'],
  Sessions: ['jeton', 'email', 'expire'],
  Tours: ['id', 'email', 'titre', 'publie', 'maj', 'j1', 'j2', 'j3', 'j4'],
  Codes: ['code', 'tour', 'email', 'type', 'places', 'heures', 'cree', 'premier', 'annule'],
  Acces: ['code', 'appareil', 'date']
};
var ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/* ---------- entrée web ---------- */
function doGet() { return json_({ ok: true, version: VERSION }); }
function doPost(e) {
  var rep;
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var f = ACTIONS[String(req.action || '')];
    if (!f) throw err_('action', 'Action inconnue');
    var verrou = LockService.getScriptLock();
    verrou.waitLock(20000);
    try { rep = f(req) || {}; rep.ok = true; } finally { verrou.releaseLock(); }
  } catch (x) {
    rep = { ok: false, erreur: x.code || 'erreur', message: x.code ? x.message : 'Erreur du serveur' };
    if (x.info) rep.info = x.info;
    if (!x.code) console.error(x && x.stack || x);
  }
  return json_(rep);
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function err_(code, message, info) { var e = new Error(message || code); e.code = code; e.info = info; return e; }

/* ---------- base (feuille) ---------- */
function classeur_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function feuille_(nom) {
  var s = classeur_().getSheetByName(nom);
  if (!s) { s = classeur_().insertSheet(nom); s.appendRow(FEUILLES[nom]); }
  return s;
}
function lire_(nom) {
  var v = feuille_(nom).getDataRange().getValues(), h = FEUILLES[nom], out = [];
  for (var i = 1; i < v.length; i++) {
    var o = { _l: i + 1 };
    for (var j = 0; j < h.length; j++) o[h[j]] = v[i][j] === undefined ? '' : v[i][j];
    out.push(o);
  }
  return out;
}
function ligne_(nom, o) { return FEUILLES[nom].map(function (k) { return o[k] === undefined || o[k] === null ? '' : o[k]; }); }
function ajouter_(nom, o) { feuille_(nom).appendRow(ligne_(nom, o)); }
function ecrire_(nom, o) { feuille_(nom).getRange(o._l, 1, 1, FEUILLES[nom].length).setValues([ligne_(nom, o)]); }
function supprimer_(nom, lignes) {   /* de bas en haut pour garder les numéros valides */
  var s = feuille_(nom);
  lignes.map(function (o) { return o._l; }).sort(function (a, b) { return b - a; }).forEach(function (l) { s.deleteRow(l); });
}
function installer() { Object.keys(FEUILLES).forEach(feuille_); return 'Feuilles prêtes : ' + Object.keys(FEUILLES).join(', '); }

/* ---------- outils ---------- */
function maintenant_() { return Date.now(); }
function sel_() {
  var p = PropertiesService.getScriptProperties(), s = p.getProperty('SEL');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); p.setProperty('SEL', s); }
  return s;
}
function hash_(t) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, sel_() + '|' + t, Utilities.Charset.UTF_8);
  return b.map(function (x) { return ('0' + ((x + 256) % 256).toString(16)).slice(-2); }).join('');
}
function hasard_(n, alphabet) {
  var hex = '', out = '';
  while (hex.length < n * 4) hex += Utilities.getUuid().replace(/-/g, '');
  for (var i = 0; i < n; i++) out += alphabet.charAt(parseInt(hex.substr(i * 4, 4), 16) % alphabet.length);
  return out;
}
/* Texte venant d'un utilisateur : jamais interprété comme une formule par la feuille */
function texte_(v, max) {
  var s = String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
  return s.slice(0, max);
}
function cellule_(v, max) { return texte_(v, max).replace(/^[=+\-@\t\r]+/, ''); }
function email_(v) {
  var s = String(v || '').trim().toLowerCase();
  if (s.length > 120 || !/^[a-z0-9][a-z0-9._%+-]*@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(s)) throw err_('email', 'Adresse e-mail non valide');
  return s;
}
function nombre_(v, min, max, defaut) { var n = Number(v); if (!isFinite(n)) n = defaut; return Math.min(max, Math.max(min, n)); }

/* ---------- connexion par code ---------- */
function connexionDemander_(req) {
  var email = email_(req.email), t = maintenant_();
  var anciennes = lire_('Connexions').filter(function (c) { return String(c.email) === email; });
  if (anciennes.some(function (c) { return t - Number(c.cree) < 60000; })) throw err_('attendre', 'Un code vient d\'être envoyé. Patientez une minute avant d\'en redemander un.');
  supprimer_('Connexions', anciennes);
  var code = hasard_(6, '0123456789');
  ajouter_('Connexions', { email: email, hash: hash_(email + '|' + code), expire: t + CONFIG.CODE_MINUTES * 60000, essais: 0, cree: t });
  MailApp.sendEmail(email, 'Votre code de connexion : ' + code,
    'Bonjour,\n\nVotre code de connexion est : ' + code + '\n\nIl est valable ' + CONFIG.CODE_MINUTES + ' minutes. Si vous n\'avez rien demandé, ignorez ce message.\n');
  return {};
}
function connexionVerifier_(req) {
  var email = email_(req.email), code = String(req.code || '').replace(/\D/g, ''), t = maintenant_();
  var c = lire_('Connexions').filter(function (x) { return String(x.email) === email; })[0];
  if (!c || t > Number(c.expire)) throw err_('expire', 'Ce code a expiré. Demandez-en un nouveau.');
  if (Number(c.essais) >= CONFIG.ESSAIS_CODE) throw err_('trop', 'Trop d\'essais. Demandez un nouveau code.');
  if (String(c.hash) !== hash_(email + '|' + code)) {
    c.essais = Number(c.essais) + 1; ecrire_('Connexions', c);
    throw err_('code', 'Code incorrect.');
  }
  supprimer_('Connexions', [c]);
  var g = lire_('Guides').filter(function (x) { return String(x.email) === email; })[0];
  if (!g) { g = { email: email, nom: '', cree: t, offre: 'gratuit' }; ajouter_('Guides', g); }
  var jeton = hasard_(40, 'abcdefghijklmnopqrstuvwxyz0123456789');
  var perimees = lire_('Sessions').filter(function (s) { return Number(s.expire) < t; });
  if (perimees.length) supprimer_('Sessions', perimees);
  ajouter_('Sessions', { jeton: hash_(jeton), email: email, expire: t + CONFIG.SESSION_JOURS * 86400000 });
  return { jeton: jeton, guide: guidePublic_(g) };
}
function guidePublic_(g) { return { email: String(g.email), nom: String(g.nom || ''), offre: String(g.offre || 'gratuit') }; }
function session_(req) {
  var h = hash_(String(req.jeton || '')), t = maintenant_();
  var s = lire_('Sessions').filter(function (x) { return String(x.jeton) === h; })[0];
  if (!s || Number(s.expire) < t) throw err_('session', 'Session expirée. Reconnectez-vous.');
  var g = lire_('Guides').filter(function (x) { return String(x.email) === String(s.email); })[0];
  if (!g) throw err_('session', 'Compte introuvable.');
  return g;
}
function deconnexion_(req) {
  var h = hash_(String(req.jeton || ''));
  supprimer_('Sessions', lire_('Sessions').filter(function (x) { return String(x.jeton) === h; }));
  return {};
}
function profil_(req) {
  var g = session_(req);
  if (req.nom !== undefined) { g.nom = cellule_(req.nom, 80); ecrire_('Guides', g); }
  return { guide: guidePublic_(g) };
}

/* ---------- tours ---------- */
function decouper_(json) {
  var out = {}, n = 0;
  for (var i = 0; i < json.length; i += 45000) { n++; if (n > 4) throw err_('taille', 'Ce tour est trop long. Raccourcissez les textes.'); out['j' + n] = 'J:' + json.substr(i, 45000); }
  for (var k = n + 1; k <= 4; k++) out['j' + k] = '';
  return out;
}
function contenu_(t) {
  var s = '';
  for (var k = 1; k <= 4; k++) { var c = String(t['j' + k] || ''); if (c.indexOf('J:') === 0) s += c.slice(2); }
  return JSON.parse(s || '{}');
}
function nettoyerTour_(src) {
  src = src || {};
  var arrets = (Array.isArray(src.arrets) ? src.arrets : []).slice(0, CONFIG.MAX_ARRETS).map(function (a, i) {
    var lat = Number(a.lat), lon = Number(a.lon);
    if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw err_('arret', 'Position d\'un arrêt non valide.');
    return { id: 'a' + (i + 1), nom: texte_(a.nom, 120) || ('Arrêt ' + (i + 1)), lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5,
      rayon: Math.round(nombre_(a.rayon, 15, 500, 40)), texte: texte_(a.texte, CONFIG.MAX_TEXTE) };
  });
  var trace = (Array.isArray(src.trace) ? src.trace : []).slice(0, CONFIG.MAX_TRACE).map(function (p) {
    return [Math.round(Number(p[0]) * 1e5) / 1e5, Math.round(Number(p[1]) * 1e5) / 1e5];
  }).filter(function (p) { return isFinite(p[0]) && isFinite(p[1]); });
  return {
    titre: texte_(src.titre, 120) || 'Tour sans titre', ville: texte_(src.ville, 80),
    langue: /^[a-z]{2}$/.test(String(src.langue || '')) ? String(src.langue) : 'fr',
    mode: src.mode === 'voiture' ? 'voiture' : 'pied',
    intro: texte_(src.intro, CONFIG.MAX_TEXTE), fin: texte_(src.fin, CONFIG.MAX_TEXTE),
    arrets: arrets, trace: trace
  };
}
function resume_(t) {
  var c = contenu_(t);
  return { id: String(t.id), titre: String(t.titre), publie: !!t.publie, maj: Number(t.maj), arrets: (c.arrets || []).length, mode: c.mode || 'pied', langue: c.langue || 'fr' };
}
function monTour_(g, id) {
  var t = lire_('Tours').filter(function (x) { return String(x.id) === String(id) && String(x.email) === String(g.email); })[0];
  if (!t) throw err_('introuvable', 'Tour introuvable.');
  return t;
}
function toursLister_(req) {
  var g = session_(req);
  var tours = lire_('Tours').filter(function (x) { return String(x.email) === String(g.email); }).map(resume_);
  tours.sort(function (a, b) { return b.maj - a.maj; });
  return { guide: guidePublic_(g), tours: tours, quota: quota_(g) };
}
function tourLire_(req) { var g = session_(req), t = monTour_(g, req.id); var c = contenu_(t); c.id = String(t.id); c.publie = !!t.publie; return { tour: c }; }
function tourEnregistrer_(req) {
  var g = session_(req), src = req.tour || {}, c = nettoyerTour_(src), t = maintenant_(), publie = !!src.publie, ligne;
  var tous = lire_('Tours');
  if (src.id) ligne = tous.filter(function (x) { return String(x.id) === String(src.id) && String(x.email) === String(g.email); })[0];
  if (src.id && !ligne) throw err_('introuvable', 'Tour introuvable.');
  if (publie) {
    if (!c.arrets.length) throw err_('vide', 'Ajoutez au moins un arrêt avant de publier.');
    var autres = tous.filter(function (x) { return String(x.email) === String(g.email) && x.publie && (!ligne || String(x.id) !== String(ligne.id)); }).length;
    if (String(g.offre) !== 'abonne' && autres >= CONFIG.TOURS_PUBLIES_GRATUIT) throw err_('limite_tours', 'L\'offre gratuite permet un seul tour publié.');
  }
  var champs = decouper_(JSON.stringify(c));
  if (!ligne) {
    var id; do { id = hasard_(8, 'abcdefghjkmnpqrstuvwxyz23456789'); } while (tous.some(function (x) { return String(x.id) === id; }));
    ligne = { id: id, email: g.email };
    ligne.titre = cellule_(c.titre, 120); ligne.publie = publie ? 1 : ''; ligne.maj = t;
    for (var k in champs) ligne[k] = champs[k];
    ajouter_('Tours', ligne);
  } else {
    ligne.titre = cellule_(c.titre, 120); ligne.publie = publie ? 1 : ''; ligne.maj = t;
    for (var k2 in champs) ligne[k2] = champs[k2];
    ecrire_('Tours', ligne);
  }
  return { id: String(ligne.id), publie: publie, maj: t };
}
function tourSupprimer_(req) {
  var g = session_(req), t = monTour_(g, req.id);
  lire_('Codes').filter(function (c) { return String(c.tour) === String(t.id) && !c.annule; }).forEach(function (c) { c.annule = 1; ecrire_('Codes', c); });
  supprimer_('Tours', [monTour_(g, req.id)]);
  return {};
}

/* ---------- codes clients et de groupe ---------- */
function quota_(g) {
  var d = new Date(maintenant_()), debut = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  var acces = lire_('Acces'), prises = 0;
  lire_('Codes').forEach(function (c) {
    if (String(c.email) !== String(g.email) || Number(c.cree) < debut) return;
    prises += c.annule ? acces.filter(function (a) { return String(a.code) === String(c.code); }).length : Number(c.places);
  });
  var illimite = String(g.offre) === 'abonne';
  return { prises: prises, limite: illimite ? null : CONFIG.PLACES_GRATUITES_MOIS };
}
function codePublic_(c, acces, t) {
  var premier = Number(c.premier) || 0, fin = premier ? premier + Number(c.heures) * 3600000 : 0;
  return { code: String(c.code), type: String(c.type), places: Number(c.places), heures: Number(c.heures), cree: Number(c.cree),
    prises: acces.filter(function (a) { return String(a.code) === String(c.code); }).length,
    fin: fin, annule: !!c.annule, expire: !!fin && t > fin };
}
function codesLister_(req) {
  var g = session_(req), tr = monTour_(g, req.tour), acces = lire_('Acces'), t = maintenant_();
  var codes = lire_('Codes').filter(function (c) { return String(c.tour) === String(tr.id); }).map(function (c) { return codePublic_(c, acces, t); });
  codes.sort(function (a, b) { return b.cree - a.cree; });
  return { codes: codes, quota: quota_(g) };
}
function codeCreer_(req) {
  var g = session_(req), tr = monTour_(g, req.tour), t = maintenant_();
  if (!tr.publie) throw err_('non_publie', 'Publiez le tour avant de créer un code.');
  var type = req.type === 'groupe' ? 'groupe' : 'client';
  var places = type === 'groupe' ? Math.round(nombre_(req.places, 2, CONFIG.MAX_PLACES_GROUPE, 10)) : 1;
  var heures = CONFIG.DUREES_HEURES.indexOf(Number(req.heures)) >= 0 ? Number(req.heures) : 72;
  var q = quota_(g);
  if (q.limite !== null && q.prises + places > q.limite) throw err_('limite_places', 'Il vous reste ' + Math.max(0, q.limite - q.prises) + ' place(s) offerte(s) ce mois-ci.', { reste: Math.max(0, q.limite - q.prises) });
  var tous = lire_('Codes'), code;
  do { code = hasard_(6, ALPHABET); } while (tous.some(function (c) { return String(c.code) === code; }));
  var c = { code: code, tour: tr.id, email: g.email, type: type, places: places, heures: heures, cree: t, premier: '', annule: '' };
  ajouter_('Codes', c);
  return { code: codePublic_(c, [], t), quota: quota_(g) };
}
function codeAnnuler_(req) {
  var g = session_(req), code = normaliserCode_(req.code);
  var c = lire_('Codes').filter(function (x) { return String(x.code) === code && String(x.email) === String(g.email); })[0];
  if (!c) throw err_('introuvable', 'Code introuvable.');
  c.annule = 1; ecrire_('Codes', c);
  return { quota: quota_(g) };
}
function normaliserCode_(v) { return String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12); }

/* ---------- côté client (sans compte) ---------- */
function tourPublie_(id) {
  var t = lire_('Tours').filter(function (x) { return String(x.id) === String(id) && x.publie; })[0];
  if (!t) throw err_('introuvable', 'Ce tour n\'existe pas ou n\'est plus publié.');
  return t;
}
function nomGuide_(email) {
  var g = lire_('Guides').filter(function (x) { return String(x.email) === String(email); })[0];
  return g ? String(g.nom || '') : '';
}
function tourInfo_(req) {
  var t = tourPublie_(req.tour), c = contenu_(t);
  return { titre: c.titre, ville: c.ville, langue: c.langue, mode: c.mode, guide: nomGuide_(t.email), arrets: (c.arrets || []).map(function (a) { return a.nom; }) };
}
function tourOuvrir_(req) {
  var id = String(req.tour || ''), code = normaliserCode_(req.code), appareil = texte_(req.appareil, 64), t = maintenant_();
  if (!/^[A-Za-z0-9-]{8,64}$/.test(appareil)) throw err_('appareil', 'Identifiant de téléphone manquant.');
  var cache = CacheService.getScriptCache(), cle = 'essais:' + id, essais = Number(cache.get(cle) || 0);
  if (essais >= CONFIG.ESSAIS_OUVERTURE_HEURE) throw err_('trop', 'Trop d\'essais. Réessayez dans une heure.');
  var tr = tourPublie_(id);
  var c = lire_('Codes').filter(function (x) { return String(x.code) === code && String(x.tour) === String(tr.id); })[0];
  if (!code || !c || c.annule) { cache.put(cle, String(essais + 1), 3600); throw err_('code', 'Code incorrect.'); }
  var premier = Number(c.premier) || 0;
  if (premier && t > premier + Number(c.heures) * 3600000) throw err_('expire', 'Ce code a expiré.');
  var acces = lire_('Acces').filter(function (a) { return String(a.code) === code; });
  if (!acces.some(function (a) { return String(a.appareil) === appareil; })) {
    if (acces.length >= Number(c.places)) throw err_('complet', Number(c.places) > 1 ? 'Toutes les places de ce code sont prises.' : 'Ce code est déjà utilisé sur un autre téléphone.');
    ajouter_('Acces', { code: code, appareil: appareil, date: t });
    acces.push(1);
    if (!premier) { premier = t; c.premier = t; ecrire_('Codes', c); }
  }
  var contenu = contenu_(tr); contenu.id = String(tr.id);
  return { tour: contenu, guide: nomGuide_(tr.email), fin: premier + Number(c.heures) * 3600000, places: { prises: acces.length, total: Number(c.places) } };
}
/* Accès permanent du guide à son propre tour (aperçu), publié ou non */
function tourApercu_(req) {
  var g = session_(req), tr = monTour_(g, req.id), contenu = contenu_(tr); contenu.id = String(tr.id);
  return { tour: contenu, guide: String(g.nom || ''), fin: 0, apercu: true };
}

var ACTIONS = {
  version: function () { return { version: VERSION }; },
  connexion_demander: connexionDemander_, connexion_verifier: connexionVerifier_, deconnexion: deconnexion_, profil: profil_,
  tours_lister: toursLister_, tour_lire: tourLire_, tour_enregistrer: tourEnregistrer_, tour_supprimer: tourSupprimer_,
  codes_lister: codesLister_, code_creer: codeCreer_, code_annuler: codeAnnuler_,
  tour_info: tourInfo_, tour_ouvrir: tourOuvrir_, tour_apercu: tourApercu_
};
