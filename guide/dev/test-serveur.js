/* Tests hors ligne du serveur : node guide/dev/test-serveur.js */
const assert = require('assert');
const { charger } = require('./google-faux');
let n = 0;
const ok = (cond, msg) => { n++; assert.ok(cond, msg); };
const H = 3600000;

function connecter(s, email) {
  ok(s.appel('connexion_demander', { email }).ok, 'demande de code');
  const r = s.appel('connexion_verifier', { email, code: s.dernierCode() });
  ok(r.ok && r.jeton, 'connexion');
  return r.jeton;
}
const tourExemple = (plus) => Object.assign({
  titre: 'Ville Haute et Grund', ville: 'Luxembourg', langue: 'fr', intro: 'Bienvenue.', fin: 'Merci.',
  arrets: [{ nom: 'Place Guillaume II', lat: 49.6106, lon: 6.1302, rayon: 40, texte: '=SOMME(A1) texte qui commence comme une formule' },
           { nom: '+352 Palais', lat: 49.6111, lon: 6.1328, rayon: 9999, texte: 'Le palais.' }],
  trace: [[49.6106, 6.1302], [49.6111, 6.1328]]
}, plus || {});

/* --- connexion --- */
{
  const s = charger();
  ok(!s.appel('connexion_demander', { email: 'pas-un-email' }).ok, 'e-mail refusé');
  ok(!s.appel('connexion_demander', { email: '=cmd@x.lu' }).ok, 'e-mail formule refusé');
  ok(s.appel('connexion_demander', { email: 'Guide@Exemple.LU' }).ok, 'code envoyé');
  ok(s.courriels.length === 1 && s.courriels[0].a === 'guide@exemple.lu', 'un courriel, adresse en minuscules');
  ok(s.appel('connexion_demander', { email: 'guide@exemple.lu' }).erreur === 'attendre', 'pas deux codes en une minute');
  const bon = s.dernierCode(), faux = bon === '000000' ? '111111' : '000000';
  ok(s.appel('connexion_verifier', { email: 'guide@exemple.lu', code: faux }).erreur === 'code', 'mauvais code');
  for (let i = 0; i < 4; i++) s.appel('connexion_verifier', { email: 'guide@exemple.lu', code: faux });
  ok(s.appel('connexion_verifier', { email: 'guide@exemple.lu', code: bon }).erreur === 'trop', 'bloqué après 5 essais, même avec le bon code');
  s.horloge.t += 61000;
  s.appel('connexion_demander', { email: 'guide@exemple.lu' });
  s.horloge.t += 11 * 60000;
  ok(s.appel('connexion_verifier', { email: 'guide@exemple.lu', code: s.dernierCode() }).erreur === 'expire', 'code expiré après 10 minutes');
  s.appel('connexion_demander', { email: 'guide@exemple.lu' });
  const r = s.appel('connexion_verifier', { email: 'guide@exemple.lu', code: s.dernierCode() });
  ok(r.ok && r.guide.offre === 'gratuit', 'connexion réussie, offre gratuite');
  ok(s.appel('connexion_verifier', { email: 'guide@exemple.lu', code: s.dernierCode() }).erreur === 'expire', 'un code ne sert qu\'une fois');
  ok(s.appel('tours_lister', { jeton: r.jeton }).ok, 'session valide');
  ok(s.appel('tours_lister', { jeton: 'faux' }).erreur === 'session', 'faux jeton refusé');
  ok(!JSON.stringify(s.feuilles.Sessions._lignes).includes(r.jeton), 'le jeton n\'est pas stocké en clair');
  s.horloge.t += 31 * 24 * H;
  ok(s.appel('tours_lister', { jeton: r.jeton }).erreur === 'session', 'session expirée après 30 jours');
}

/* --- tours --- */
{
  const s = charger(), a = connecter(s, 'a@exemple.lu'), b = connecter(s, 'b@exemple.lu');
  ok(s.appel('profil', { jeton: a, nom: '=Guide A' }).guide.nom === 'Guide A', 'nom nettoyé');
  const r = s.appel('tour_enregistrer', { jeton: a, tour: tourExemple() });
  ok(r.ok && /^[a-z0-9]{8}$/.test(r.id), 'tour créé');
  const lu = s.appel('tour_lire', { jeton: a, id: r.id }).tour;
  ok(lu.arrets.length === 2 && lu.arrets[0].texte.startsWith('=SOMME'), 'texte gardé tel quel dans le contenu');
  ok(lu.arrets[1].rayon === 500 && lu.arrets[1].nom === '+352 Palais', 'rayon borné, nom gardé');
  ok(s.appel('tour_lire', { jeton: b, id: r.id }).erreur === 'introuvable', 'un autre guide ne lit pas le tour');
  ok(s.appel('tour_enregistrer', { jeton: b, tour: tourExemple({ id: r.id }) }).erreur === 'introuvable', 'un autre guide ne le modifie pas');
  ok(s.appel('tour_info', { tour: r.id }).erreur === 'introuvable', 'brouillon invisible du public');
  ok(s.appel('tour_enregistrer', { jeton: a, tour: { titre: 'Vide', publie: true } }).erreur === 'vide', 'pas de publication sans arrêt');
  ok(s.appel('tour_enregistrer', { jeton: a, tour: tourExemple({ id: r.id, publie: true }) }).publie === true, 'publication');
  const info = s.appel('tour_info', { tour: r.id });
  ok(info.ok && info.guide === 'Guide A' && info.arrets.length === 2 && !JSON.stringify(info).includes('Le palais'), 'infos publiques sans les textes');
  ok(s.appel('tour_enregistrer', { jeton: a, tour: tourExemple({ titre: 'Deuxième', publie: true }) }).erreur === 'limite_tours', 'un seul tour publié en offre gratuite');
  ok(s.appel('tour_enregistrer', { jeton: a, tour: tourExemple({ titre: 'Deuxième' }) }).ok, 'deuxième tour en brouillon');
  ok(s.appel('tours_lister', { jeton: a }).tours.length === 2 && s.appel('tours_lister', { jeton: b }).tours.length === 0, 'chacun ses tours');
  const long = tourExemple({ arrets: Array.from({ length: 30 }, (_, i) => ({ nom: 'A' + i, lat: 49.6, lon: 6.1, texte: 'é'.repeat(5900) })) });
  const rl = s.appel('tour_enregistrer', { jeton: a, tour: long });
  ok(rl.ok && s.appel('tour_lire', { jeton: a, id: rl.id }).tour.arrets[29].texte.length === 5900, 'long tour découpé sur plusieurs cellules puis relu');
  ok(s.appel('tour_supprimer', { jeton: a, id: rl.id }).ok && s.appel('tours_lister', { jeton: a }).tours.length === 2, 'suppression');
}

/* --- codes et ouverture côté client --- */
{
  const s = charger(), a = connecter(s, 'a@exemple.lu');
  const id = s.appel('tour_enregistrer', { jeton: a, tour: tourExemple() }).id;
  ok(s.appel('code_creer', { jeton: a, tour: id }).erreur === 'non_publie', 'pas de code sur un brouillon');
  s.appel('tour_enregistrer', { jeton: a, tour: tourExemple({ id, publie: true }) });
  const c1 = s.appel('code_creer', { jeton: a, tour: id, type: 'client', heures: 24 });
  ok(c1.ok && /^[A-Z2-9]{6}$/.test(c1.code.code) && c1.code.places === 1 && c1.quota.prises === 1, 'code client');
  const code = c1.code.code, tel1 = 'tel-00000001', tel2 = 'tel-00000002';
  ok(s.appel('tour_ouvrir', { tour: id, code: 'ZZZZZZ', appareil: tel1 }).erreur === 'code', 'mauvais code refusé');
  ok(s.appel('tour_ouvrir', { tour: id, code, appareil: '' }).erreur === 'appareil', 'téléphone obligatoire');
  const o = s.appel('tour_ouvrir', { tour: id, code: code.toLowerCase().slice(0, 3) + '-' + code.slice(3), appareil: tel1 });
  ok(o.ok && o.tour.arrets.length === 2 && o.tour.arrets[1].texte === 'Le palais.' && o.fin === s.horloge.t + 24 * H, 'ouverture, durée comptée à la première ouverture');
  ok(s.appel('tour_ouvrir', { tour: id, code, appareil: tel1 }).ok, 'même téléphone : rouvre');
  ok(s.appel('tour_ouvrir', { tour: id, code, appareil: tel2 }).erreur === 'complet', 'un seul téléphone par code client');
  s.horloge.t += 25 * H;
  ok(s.appel('tour_ouvrir', { tour: id, code, appareil: tel1 }).erreur === 'expire', 'expiré après 24 h');

  const g = s.appel('code_creer', { jeton: a, tour: id, type: 'groupe', places: 3, heures: 72 });
  ok(g.ok && g.quota.prises === 4, 'code de groupe de 3 places');
  ok(s.appel('code_creer', { jeton: a, tour: id, type: 'groupe', places: 2 }).erreur === 'limite_places', 'limite de 5 places offertes par mois');
  for (let i = 1; i <= 3; i++) ok(s.appel('tour_ouvrir', { tour: id, code: g.code.code, appareil: 'groupe-000' + i }).places.prises === i, 'place ' + i);
  ok(s.appel('tour_ouvrir', { tour: id, code: g.code.code, appareil: 'groupe-0004' }).erreur === 'complet', 'quatrième téléphone refusé');
  const liste = s.appel('codes_lister', { jeton: a, tour: id });
  ok(liste.codes.length === 2 && liste.codes[0].prises === 3 && liste.codes[1].expire === true, 'liste des codes avec compteur et expiration');
  ok(s.appel('code_annuler', { jeton: a, code: g.code.code }).ok, 'annulation');
  ok(s.appel('tour_ouvrir', { tour: id, code: g.code.code, appareil: 'groupe-0001' }).erreur === 'code', 'code annulé : accès coupé, même pour un téléphone déjà entré');
  ok(s.appel('tour_apercu', { jeton: a, id }).tour.arrets.length === 2, 'le guide garde son accès permanent');
  ok(s.appel('tour_apercu', { jeton: 'x', id }).erreur === 'session', 'aperçu réservé au guide');
  s.appel('tour_enregistrer', { jeton: a, tour: tourExemple({ id, publie: false }) });
  const c3 = s.appel('code_creer', { jeton: a, tour: id });
  ok(c3.erreur === 'non_publie' && s.appel('tour_ouvrir', { tour: id, code, appareil: tel1 }).erreur === 'introuvable', 'tour dépublié : fermé au public');

  /* essais en rafale sur un tour publié */
  s.appel('tour_enregistrer', { jeton: a, tour: tourExemple({ id, publie: true }) });
  let dernier;
  for (let i = 0; i < 31; i++) dernier = s.appel('tour_ouvrir', { tour: id, code: 'AAAAA' + (i % 9), appareil: 'pirate-00001' });
  ok(dernier.erreur === 'trop', 'blocage après 30 mauvais codes en une heure');
  s.horloge.t += 32 * 24 * H;
  ok(s.appel('codes_lister', { jeton: connecter(s, 'a@exemple.lu'), tour: id }).quota.prises === 0, 'le quota repart à zéro le mois suivant');
}

console.log('Serveur : ' + n + ' vérifications réussies.');
