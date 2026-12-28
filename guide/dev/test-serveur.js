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

/* --- langues d'un tour --- */
{
  const s = charger(), a = connecter(s, 'a@exemple.lu');
  const base = tourExemple({ langue: 'ru', langues: ['en', 'ru', 'EN', 'en', 'x1', 'es'], publie: true,
    t: { en: { titre: 'Old town', intro: 'Welcome.', fin: 'Thanks.', relu: 1, h: 'abc' }, zz: { titre: 'pirate' } } });
  base.arrets[0].t = { en: { nom: 'Square', texte: '=English text', h: '12-abc' }, de: { texte: 'nicht erlaubt' } };
  base.arrets[1].t = { en: { nom: 'Palace', texte: '' } };
  const id = s.appel('tour_enregistrer', { jeton: a, tour: base }).id;
  let lu = s.appel('tour_lire', { jeton: a, id }).tour;
  ok(lu.langue === 'ru' && lu.langues.join() === 'en,es', 'langues : codes valides, sans doublon ni langue d\'origine');
  ok(lu.t.en.titre === 'Old town' && lu.t.en.relu === true && !lu.t.zz && lu.t.es.titre === '', 'traductions du tour gardées pour les seules langues ajoutées');
  ok(lu.arrets[0].t.en.texte === '=English text' && lu.arrets[0].t.en.h === '12-abc' && !lu.arrets[0].t.de, 'traduction d\'un arrêt gardée, langue non ajoutée écartée');
  ok(s.appel('tour_info', { tour: id }).langues.join() === 'ru', 'langue incomplète : pas proposée aux visiteurs');
  lu.arrets[1].t = { en: { nom: 'Palace', texte: 'The palace.' } }; lu.publie = true;
  s.appel('tour_enregistrer', { jeton: a, tour: lu });
  ok(s.appel('tour_info', { tour: id }).langues.join() === 'ru,en', 'langue complète : proposée');
  /* on déplace un arrêt : sa traduction le suit */
  lu = s.appel('tour_lire', { jeton: a, id }).tour; lu.arrets.reverse(); lu.publie = true;
  s.appel('tour_enregistrer', { jeton: a, tour: lu });
  lu = s.appel('tour_lire', { jeton: a, id }).tour;
  ok(lu.arrets[0].nom === '+352 Palais' && lu.arrets[0].t.en.texte === 'The palace.' && lu.arrets[0].id === 'a1', 'la traduction suit l\'arrêt déplacé');
  const code = s.appel('code_creer', { jeton: a, tour: id }).code.code;
  const o = s.appel('tour_ouvrir', { tour: id, code, appareil: 'tel-00000009' });
  ok(o.ok && o.tour.langues.join() === 'en,es' && o.tour.arrets[1].t.en.nom === 'Square', 'le visiteur reçoit les traductions');
  /* mot d'accueil d'origine sans traduction : langue retirée de l'offre */
  lu.t.en.intro = ''; lu.publie = true; s.appel('tour_enregistrer', { jeton: a, tour: lu });
  ok(s.appel('tour_info', { tour: id }).langues.join() === 'ru', 'mot d\'accueil non traduit : langue plus proposée');
  /* retirer une langue efface ses textes */
  lu.langues = ['es']; s.appel('tour_enregistrer', { jeton: a, tour: lu });
  lu = s.appel('tour_lire', { jeton: a, id }).tour;
  ok(!lu.t.en && !lu.arrets[0].t.en && s.appel('tours_lister', { jeton: a }).tours[0].langues.join() === 'es', 'langue retirée : textes effacés');
  /* tour long en plusieurs langues : tient sur huit cellules */
  const gros = tourExemple({ langues: ['en', 'es', 'de'], arrets: Array.from({ length: 20 }, (_, i) => ({ nom: 'A' + i, lat: 49.6, lon: 6.1, texte: 'é'.repeat(3000),
    t: { en: { texte: 'e'.repeat(3000) }, es: { texte: 's'.repeat(3000) }, de: { texte: 'd'.repeat(3000) } } })) });
  const rg = s.appel('tour_enregistrer', { jeton: a, tour: gros });
  ok(rg.ok && s.appel('tour_lire', { jeton: a, id: rg.id }).tour.arrets[19].t.de.texte.length === 3000, 'tour de 20 arrêts en 4 langues enregistré et relu');
}

/* --- photos et lien vidéo --- */
{
  const s = charger(), a = connecter(s, 'a@exemple.lu'), b = connecter(s, 'b@exemple.lu');
  const jpeg = (n) => Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.alloc(n, 7)]).toString('base64');
  const id = s.appel('tour_enregistrer', { jeton: a, tour: tourExemple() }).id;
  ok(s.appel('photo_ajouter', { tour: id, image: jpeg(500) }).erreur === 'session', 'pas de dépôt sans connexion');
  ok(s.appel('photo_ajouter', { jeton: b, tour: id, image: jpeg(500) }).erreur === 'introuvable', 'pas de dépôt dans le tour d\'un autre');
  ok(s.appel('photo_ajouter', { jeton: a, tour: id, image: Buffer.from('<html><script>alert(1)</script>'.repeat(10)).toString('base64') }).erreur === 'photo', 'fichier qui n\'est pas une photo refusé');
  ok(s.appel('photo_ajouter', { jeton: a, tour: id, image: jpeg(700000) }).erreur === 'photo', 'photo trop lourde refusée');
  const p1 = s.appel('photo_ajouter', { jeton: a, tour: id, image: jpeg(2000) }), p2 = s.appel('photo_ajouter', { jeton: a, tour: id, image: jpeg(3000) });
  ok(p1.ok && /^[a-z0-9]{12}$/.test(p1.id) && p2.photos.prises === 2 && p2.photos.limite === 100, 'deux photos déposées, compteur à jour');
  ok(Object.keys(s.dossiers).length === 1 && Object.keys(s.fichiers).length === 2 && s.proprietes.DOSSIER_MEDIAS, 'un seul dossier privé, deux fichiers');
  const autre = s.appel('tour_enregistrer', { jeton: b, tour: tourExemple() }).id, pb = s.appel('photo_ajouter', { jeton: b, tour: autre, image: jpeg(1000) }).id;
  const t = tourExemple({ id, publie: true });
  t.arrets[0].photos = [p1.id, p2.id, pb, 'inconnu00000', '../../etc', p1.id]; t.arrets[0].video = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10';
  t.arrets[1].video = 'javascript:alert(1)';
  ok(s.appel('tour_enregistrer', { jeton: a, tour: t }).ok, 'tour enregistré avec photos et vidéo');
  let lu = s.appel('tour_lire', { jeton: a, id });
  ok(lu.tour.arrets[0].photos.join() === [p1.id, p2.id].join() && lu.photos.prises === 2, 'seules les photos de ce tour sont gardées (pas celles d\'un autre guide, ni les fausses)');
  ok(lu.tour.arrets[0].video === 'https://youtu.be/dQw4w9WgXcQ' && lu.tour.arrets[1].video === '', 'lien YouTube réécrit, lien dangereux écarté');
  const v = (u) => s.ctx.video_(u);
  ok(v('https://youtu.be/dQw4w9WgXcQ?si=x') === 'https://youtu.be/dQw4w9WgXcQ' && v('https://youtube.com/shorts/dQw4w9WgXcQ') === 'https://youtu.be/dQw4w9WgXcQ' && v('https://vimeo.com/123456789') === 'https://vimeo.com/123456789', 'formes de liens acceptées');
  ok(v('https://evil.example/youtu.be/dQw4w9WgXcQ') === '' && v('https://youtu.be.evil.example/dQw4w9WgXcQ') === '' && v('https://vimeo.com/abc') === '' && v('') === '', 'autres sites refusés');
  ok(Buffer.from(s.appel('photo_lire', { jeton: a, id: p1.id }).image, 'base64').length === 2004, 'le guide relit sa photo');
  ok(s.appel('photo_lire', { jeton: b, id: p1.id }).erreur === 'introuvable', 'un autre guide ne la lit pas');
  /* visiteur */
  const code = s.appel('code_creer', { jeton: a, tour: id }).code.code, tel = 'tel-00000001';
  ok(s.appel('photo_lire', { tour: id, code, appareil: tel, id: p1.id }).erreur === 'expire', 'pas de photo avant d\'être entré dans la visite');
  ok(s.appel('photo_lire', { tour: id, code: 'ZZZZZZ', appareil: tel, id: p1.id }).erreur === 'code', 'pas de photo sans code');
  ok(s.appel('tour_ouvrir', { tour: id, code, appareil: tel }).tour.arrets[0].photos.length === 2, 'le visiteur reçoit la liste des photos');
  ok(Buffer.from(s.appel('photo_lire', { tour: id, code, appareil: tel, id: p2.id }).image, 'base64').length === 3004, 'le visiteur entré reçoit la photo');
  ok(s.appel('photo_lire', { tour: id, code, appareil: 'tel-00000002', id: p2.id }).erreur === 'code', 'un autre téléphone avec le même code ne reçoit rien');
  ok(s.appel('photo_lire', { tour: id, code, appareil: tel, id: pb }).erreur === 'introuvable', 'pas de photo d\'un autre tour');
  s.horloge.t += 73 * H;
  ok(s.appel('photo_lire', { tour: id, code, appareil: tel, id: p2.id }).erreur === 'expire', 'code expiré : plus de photo');
  /* suppression */
  ok(s.appel('photo_supprimer', { jeton: b, id: p1.id }).erreur === 'introuvable', 'un autre guide ne supprime pas la photo');
  ok(s.appel('photo_supprimer', { jeton: a, id: p1.id }).photos.prises === 1 && s.appel('photo_lire', { jeton: a, id: p1.id }).erreur === 'introuvable', 'photo supprimée');
  ok(Object.values(s.fichiers).filter((f) => f.corbeille).length === 1, 'le fichier part à la corbeille');
  ok(s.appel('tour_supprimer', { jeton: a, id }).ok && Object.values(s.fichiers).filter((f) => f.corbeille).length === 2 && s.feuilles.Medias._lignes.length === 2, 'tour supprimé : ses photos aussi, pas celles des autres');
  /* limite par tour */
  s.ctx.CONFIG.PHOTOS_PAR_TOUR = 2;
  const id2 = s.appel('tour_enregistrer', { jeton: a, tour: tourExemple() }).id;
  s.appel('photo_ajouter', { jeton: a, tour: id2, image: jpeg(500) }); s.appel('photo_ajouter', { jeton: a, tour: id2, image: jpeg(500) });
  ok(s.appel('photo_ajouter', { jeton: a, tour: id2, image: jpeg(500) }).erreur === 'limite_photos', 'limite de photos par tour');
}

/* --- enregistrement de la voix du guide --- */
{
  const s = charger(), a = connecter(s, 'a@exemple.lu'), b = connecter(s, 'b@exemple.lu');
  const webm = (n) => Buffer.concat([Buffer.from([0x1A, 0x45, 0xDF, 0xA3]), Buffer.alloc(n, 3)]).toString('base64');
  const mp4 = (n) => Buffer.concat([Buffer.from([0, 0, 0, 0x1C]), Buffer.from('ftypM4A '), Buffer.alloc(n, 3)]).toString('base64');
  const jpeg = Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.alloc(900, 7)]).toString('base64');
  const id = s.appel('tour_enregistrer', { jeton: a, tour: tourExemple() }).id;
  ok(s.appel('son_ajouter', { jeton: a, tour: id, audio: jpeg }).erreur === 'son' && s.appel('son_ajouter', { jeton: a, tour: id, audio: 'pas du son' }).erreur === 'son', 'ce qui n\'est pas un enregistrement est refusé');
  ok(s.appel('son_ajouter', { jeton: a, tour: id, audio: webm(3100000) }).erreur === 'son', 'enregistrement trop long refusé');
  ok(s.appel('son_ajouter', { jeton: b, tour: id, audio: webm(2000) }).erreur === 'introuvable', 'pas dans le tour d\'un autre');
  const s1 = s.appel('son_ajouter', { jeton: a, tour: id, audio: webm(2000) }), s2 = s.appel('son_ajouter', { jeton: a, tour: id, audio: mp4(2000) });
  ok(s1.ok && s1.mime === 'audio/webm' && s2.mime === 'audio/mp4', 'formats WebM et MP4 acceptés');
  const ph = s.appel('photo_ajouter', { jeton: a, tour: id, image: jpeg });
  ok(ph.photos.prises === 1, 'les enregistrements ne comptent pas dans les photos');
  const t = tourExemple({ id, publie: true, langues: ['en'] });
  t.arrets[0].son = s1.id; t.arrets[0].photos = [s2.id, ph.id]; t.arrets[1].son = ph.id;
  s.appel('tour_enregistrer', { jeton: a, tour: t });
  const lu = s.appel('tour_lire', { jeton: a, id }).tour;
  ok(lu.arrets[0].son === s1.id && lu.arrets[0].photos.join() === ph.id && lu.arrets[1].son === '', 'un son n\'est pas une photo, une photo n\'est pas un son');
  const r = s.appel('son_lire', { jeton: a, id: s2.id });
  ok(r.mime === 'audio/mp4' && Buffer.from(r.audio, 'base64').length === 2012 && !r.image, 'le guide réécoute son enregistrement');
  const code = s.appel('code_creer', { jeton: a, tour: id }).code.code;
  ok(s.appel('son_lire', { tour: id, code: 'AAAAAA', appareil: 'tel-00000001', id: s1.id }).erreur === 'code', 'pas de son sans code');
  s.appel('tour_ouvrir', { tour: id, code, appareil: 'tel-00000001' });
  ok(s.appel('son_lire', { tour: id, code, appareil: 'tel-00000001', id: s1.id }).mime === 'audio/webm', 'le visiteur entré reçoit le son');
  ok(s.appel('son_supprimer', { jeton: a, id: s1.id }).ok && s.appel('son_lire', { jeton: a, id: s1.id }).erreur === 'introuvable', 'enregistrement supprimé');
  s.appel('tour_enregistrer', { jeton: a, tour: Object.assign(s.appel('tour_lire', { jeton: a, id }).tour, { publie: true }) });
  ok(s.appel('tour_lire', { jeton: a, id }).tour.arrets[0].son === '', 'l\'arrêt revient à la voix du téléphone');
}

/* --- page publique du guide --- */
{
  const s = charger(), a = connecter(s, 'a@exemple.lu'), b = connecter(s, 'b@exemple.lu');
  const jpeg = (n) => Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.alloc(n, 7)]).toString('base64');
  ok(s.appel('page_enregistrer', { bio: 'x' }).erreur === 'session', 'page : connexion obligatoire');
  ok(s.appel('page_enregistrer', { jeton: a, visible: true }).erreur === 'nom', 'pas de page publique sans nom');
  s.appel('profil', { jeton: a, nom: 'Claire Éxemple-Müller' }); s.appel('profil', { jeton: b, nom: 'Claire Exemple Muller' });
  let r = s.appel('page_enregistrer', { jeton: a, bio: '=Guide à Luxembourg\ndepuis 2010', visible: true });
  ok(r.ok && r.guide.page === 'claire-exemple-muller' && r.guide.visible === true && r.guide.bio === 'Guide à Luxembourg\ndepuis 2010', 'adresse tirée du nom, présentation nettoyée');
  ok(s.appel('page_enregistrer', { jeton: b, visible: true }).guide.page === 'claire-exemple-muller-2', 'deux guides du même nom : adresses différentes');
  s.appel('profil', { jeton: a, nom: 'Autre Nom' });
  ok(s.appel('page_enregistrer', { jeton: a, bio: 'Nouvelle présentation' }).guide.page === 'claire-exemple-muller', 'l\'adresse ne change plus ensuite');
  const pub = s.appel('tour_enregistrer', { jeton: a, tour: tourExemple({ titre: 'Tour public', publie: true, langues: ['en'] }) }).id;
  const cache = s.appel('tour_enregistrer', { jeton: a, tour: tourExemple({ titre: 'Brouillon secret' }) }).id;
  s.appel('tour_enregistrer', { jeton: b, tour: tourExemple({ titre: 'Tour de B', publie: true }) });
  r = s.appel('guide_page', { page: 'claire-exemple-muller' });
  ok(r.ok && r.nom === 'Autre Nom' && r.bio === 'Nouvelle présentation' && r.photo === false, 'page lue sans connexion');
  ok(r.tours.length === 1 && r.tours[0].id === pub && r.tours[0].arrets === 2 && r.tours[0].langues.join() === 'fr' && !JSON.stringify(r).includes('exemple.lu') && !JSON.stringify(r).includes('Voici'), 'seuls les tours publiés de ce guide, sans adresse e-mail ni texte des arrêts');
  ok(s.appel('guide_page', { page: 'inconnu' }).erreur === 'introuvable' && s.appel('guide_page', { page: '../x' }).erreur === 'introuvable' && s.appel('guide_page', {}).erreur === 'introuvable', 'adresse inconnue ou piégée refusée');
  ok(s.appel('page_photo', { jeton: a, image: Buffer.from('<svg onload=alert(1)>'.repeat(20)).toString('base64') }).erreur === 'photo', 'portrait : seule une photo JPEG passe');
  const p1 = s.appel('page_photo', { jeton: a, image: jpeg(4000) }).guide.photo;
  ok(/^[a-z0-9]{12}$/.test(p1) && Buffer.from(s.appel('guide_photo', { page: 'claire-exemple-muller' }).image, 'base64').length === 4004 && s.appel('guide_page', { page: 'claire-exemple-muller' }).photo === true, 'portrait déposé et visible sur la page');
  const p2 = s.appel('page_photo', { jeton: a, image: jpeg(5000) }).guide.photo;
  ok(p2 !== p1 && Object.values(s.fichiers).filter((f) => f.corbeille).length === 1 && s.feuilles.Medias._lignes.length === 2, 'nouveau portrait : l\'ancien part à la corbeille');
  ok(s.appel('photo_lire', { jeton: a, id: p2 }).ok && s.appel('photo_lire', { jeton: b, id: p2 }).erreur === 'introuvable', 'le guide relit son portrait dans son espace');
  const code = s.appel('code_creer', { jeton: a, tour: pub }).code.code; s.appel('tour_ouvrir', { tour: pub, code, appareil: 'tel-00000001' });
  ok(s.appel('photo_lire', { tour: pub, code, appareil: 'tel-00000001', id: p2 }).erreur === 'introuvable', 'le portrait n\'est pas servi comme photo de tour');
  // photo de couverture d'un tour
  const nMed = s.feuilles.Medias._lignes.length, qAvant = s.appel('tour_lire', { jeton: a, id: pub }).photos.prises;
  ok(s.appel('couverture_lire', { tour: pub }).erreur === 'introuvable' && s.appel('guide_page', { page: 'claire-exemple-muller' }).tours[0].couverture === false, 'sans couverture : rien à lire, drapeau faux');
  ok(s.appel('couverture_enregistrer', { jeton: b, tour: pub, image: jpeg(3000) }).ok === false && s.appel('couverture_enregistrer', { tour: pub, image: jpeg(3000) }).erreur === 'session', 'couverture : réservée au guide du tour');
  ok(s.appel('couverture_enregistrer', { jeton: a, tour: pub, image: Buffer.from('<svg onload=alert(1)>'.repeat(20)).toString('base64') }).erreur === 'photo', 'couverture : seule une photo JPEG passe');
  ok(s.appel('couverture_enregistrer', { jeton: a, tour: pub, image: jpeg(3000) }).couverture === true && Buffer.from(s.appel('couverture_lire', { tour: pub }).image, 'base64').length === 3004, 'couverture déposée, lisible sans connexion pour un tour publié');
  ok(s.appel('guide_page', { page: 'claire-exemple-muller' }).tours[0].couverture === true && s.appel('tours_lister', { jeton: a }).tours.filter((t) => t.id === pub)[0].couverture === true && s.appel('tour_info', { tour: pub }).couverture === true && s.appel('tour_lire', { jeton: a, id: pub }).couverture === true, 'drapeau de couverture dans les listes');
  ok(s.appel('tour_lire', { jeton: a, id: pub }).photos.prises === qAvant, 'la couverture ne compte pas dans les photos du tour');
  s.appel('couverture_enregistrer', { jeton: a, tour: pub, image: jpeg(3500) });
  ok(s.feuilles.Medias._lignes.length === nMed + 1 && Buffer.from(s.appel('couverture_lire', { tour: pub }).image, 'base64').length === 3504, 'nouvelle couverture : elle remplace l\'ancienne');
  const brouillon = s.appel('tour_enregistrer', { jeton: a, tour: tourExemple({ titre: 'Pas encore public' }) }).id;
  s.appel('couverture_enregistrer', { jeton: a, tour: brouillon, image: jpeg(2000) });
  ok(s.appel('couverture_lire', { tour: brouillon }).erreur === 'introuvable' && s.appel('couverture_lire', { jeton: a, tour: brouillon }).ok && s.appel('couverture_lire', { jeton: b, tour: brouillon }).ok === false, 'couverture d\'un brouillon : visible du seul guide');
  s.appel('tour_supprimer', { jeton: a, id: brouillon });
  ok(s.appel('couverture_enregistrer', { jeton: a, tour: pub, image: '' }).couverture === false && s.appel('couverture_lire', { tour: pub }).erreur === 'introuvable' && s.feuilles.Medias._lignes.length === nMed, 'couverture retirée ; celle du tour supprimé aussi');
  const t = s.appel('tour_lire', { jeton: a, id: pub }).tour; t.arrets[0].photos = [p2]; t.publie = true; s.appel('tour_enregistrer', { jeton: a, tour: t });
  ok(s.appel('tour_lire', { jeton: a, id: pub }).tour.arrets[0].photos.length === 0 && s.appel('tour_lire', { jeton: a, id: pub }).photos.prises === 0, 'le portrait ne compte pas dans les photos d\'un tour');
  ok(s.appel('page_enregistrer', { jeton: a, visible: false }).guide.visible === false && s.appel('guide_page', { page: 'claire-exemple-muller' }).erreur === 'introuvable' && s.appel('guide_photo', { page: 'claire-exemple-muller' }).erreur === 'introuvable', 'page masquée : plus rien de public, portrait compris');
  ok(s.appel('tour_info', { tour: pub }).ok, 'page masquée : le tour reste ouvrable par son lien');
  s.appel('page_enregistrer', { jeton: a, visible: true });
  ok(s.appel('page_photo', { jeton: a, image: '' }).guide.photo === '' && s.appel('guide_photo', { page: 'claire-exemple-muller' }).erreur === 'introuvable', 'portrait retiré');
  /* feuille créée avant cette version : les colonnes manquantes se lisent vides, les titres se remettent à jour */
  const v = charger(); const va = connecter(v, 'v@exemple.lu');
  v.feuilles.Guides._lignes.forEach((l) => { l.length = 4; });
  ok(v.appel('tours_lister', { jeton: va }).guide.visible === false && v.appel('page_enregistrer', { jeton: va, bio: 'Bonjour' }).guide.bio === 'Bonjour', 'ancienne feuille : compte lu puis complété');
  v.ctx.installer();
  ok(v.feuilles.Guides._lignes[0].join() === 'email,nom,cree,offre,page,bio,photo,visible' && v.feuilles.Guides._lignes[1][0] === 'v@exemple.lu', 'installer : titres de colonnes à jour, données intactes');
}

/* --- administration : choix du fournisseur de voix --- */
{
  const s = charger(); s.proprietes.ADMINS = 'chef@exemple.lu, Autre@exemple.lu';
  const g = connecter(s, 'guide@exemple.lu'), a = connecter(s, 'chef@exemple.lu');
  ok(s.appel('tours_lister', { jeton: g }).guide.admin === false && s.appel('tours_lister', { jeton: a }).guide.admin === true, 'seul l\'administrateur est marqué admin');
  ok(s.appel('admin_reglages_lire', { jeton: g }).erreur === 'interdit', 'réglages fermés à un guide');
  ok(s.appel('admin_reglages_enregistrer', { jeton: g, voix_fournisseur: 'aucun' }).erreur === 'interdit', 'un guide ne change pas le fournisseur');
  ok(s.appel('admin_voix_tester', { jeton: g, fournisseur: 'google', texte: 'x' }).erreur === 'interdit', 'un guide ne lance pas d\'essai');
  ok(s.appel('admin_reglages_lire', {}).erreur === 'session', 'réglages fermés sans session');
  let r = s.appel('admin_reglages_lire', { jeton: a });
  ok(r.ok && r.voix.choisi === 'aucun' && r.voix.fournisseurs.length === 4 && r.voix.fournisseurs.every((f) => !f.pret), 'au départ : voix du téléphone, aucune clé');
  ok(s.appel('tours_lister', { jeton: a }).options.voixPro === false, 'voix pro annoncée fermée aux guides');
  ok(s.appel('admin_reglages_enregistrer', { jeton: a, voix_fournisseur: 'google' }).erreur === 'cle', 'pas de fournisseur sans sa clé');
  ok(s.appel('admin_reglages_enregistrer', { jeton: a, voix_fournisseur: 'inconnu' }).erreur === 'voix', 'fournisseur inconnu refusé');
  ok(s.appel('admin_reglages_enregistrer', { jeton: a, voix_fournisseur: '__proto__' }).erreur === 'voix', 'nom piégé refusé');
  s.proprietes.CLE_GOOGLE_TTS = 'cle-google-secrete'; s.proprietes.CLE_AZURE_TTS = 'cle-azure-secrete';
  r = s.appel('admin_reglages_enregistrer', { jeton: a, voix_fournisseur: 'google' });
  ok(r.ok && r.voix.choisi === 'google' && r.voix.fournisseurs[0].pret === true, 'Google choisi en un appel');
  ok(!JSON.stringify(r).includes('secrete'), 'la clé ne sort jamais du serveur');
  ok(s.appel('tours_lister', { jeton: g }).options.voixPro === true, 'voix pro annoncée ouverte aux guides');
  ok(r.voix.fournisseurs[1].pret === false && r.voix.fournisseurs[1].manque.join() === 'REGION_AZURE_TTS', 'Azure : région manquante signalée');
  s.proprietes.REGION_AZURE_TTS = 'westeurope'; s.proprietes.CLE_ELEVENLABS = 'cle-eleven-secrete';
  ok(s.appel('admin_reglages_enregistrer', { jeton: a, voix_fournisseur: 'azure' }).voix.choisi === 'azure', 'changement vers Azure');
  ok(s.feuilles.Reglages._lignes.length === 2 && s.feuilles.Reglages._lignes[1][3] === 'chef@exemple.lu', 'une seule ligne de réglage, avec l\'auteur');
  ok(s.appel('admin_reglages_enregistrer', { jeton: a, voix_fournisseur: 'aucun' }).voix.choisi === 'aucun', 'retour à la voix du téléphone');

  /* essais : la bonne demande part chez le bon fournisseur */
  const mp3 = [73, 68, 51, 255, 251, 0];
  s.web.reponse = (url) => (url.includes('googleapis') ? { code: 200, texte: JSON.stringify({ audioContent: Buffer.from(mp3).toString('base64') }) } : { code: 200, octets: mp3 });
  r = s.appel('admin_voix_tester', { jeton: a, fournisseur: 'google', langue: 'ru', texte: 'Привет.' });
  let d = s.appelsWeb[s.appelsWeb.length - 1], corps = JSON.parse(d.options.payload);
  ok(r.ok && r.mime === 'audio/mpeg' && Buffer.from(r.audio, 'base64').equals(Buffer.from(mp3)), 'Google : son renvoyé intact');
  ok(d.url === 'https://texttospeech.googleapis.com/v1/text:synthesize' && d.options.headers['X-Goog-Api-Key'] === 'cle-google-secrete' && !d.url.includes('secrete'), 'Google : clé en en-tête, pas dans l\'adresse');
  ok(corps.voice.name === 'ru-RU-Chirp3-HD-Aoede' && corps.input.text === 'Привет.' && corps.audioConfig.audioEncoding === 'MP3', 'Google : voix russe demandée');
  r = s.appel('admin_voix_tester', { jeton: a, fournisseur: 'azure', langue: 'fr', texte: 'Tom & "Léa" <ici>' });
  d = s.appelsWeb[s.appelsWeb.length - 1];
  ok(r.ok && Buffer.from(r.audio, 'base64').equals(Buffer.from(mp3)) && d.url === 'https://westeurope.tts.speech.microsoft.com/cognitiveservices/v1', 'Azure : son renvoyé, bonne région');
  ok(d.options.payload.includes('<voice name="fr-FR-DeniseNeural">Tom &amp; &quot;Léa&quot; &lt;ici&gt;</voice>'), 'Azure : texte protégé dans le SSML');
  r = s.appel('admin_voix_tester', { jeton: a, fournisseur: 'elevenlabs_flash', langue: 'es', texte: 'Hola.' });
  d = s.appelsWeb[s.appelsWeb.length - 1]; corps = JSON.parse(d.options.payload);
  ok(r.ok && d.url.startsWith('https://api.elevenlabs.io/v1/text-to-speech/21m00Tcm4TlvDq8ikWAM') && corps.model_id === 'eleven_flash_v2_5' && d.options.headers['xi-api-key'] === 'cle-eleven-secrete', 'ElevenLabs Flash : bon modèle');
  ok(JSON.parse(s.appelsWeb.length && (s.appel('admin_voix_tester', { jeton: a, fournisseur: 'elevenlabs', langue: 'es', texte: 'Hola.' }), s.appelsWeb[s.appelsWeb.length - 1].options.payload)).model_id === 'eleven_multilingual_v2', 'ElevenLabs v2 : bon modèle');
  ok(s.appel('admin_voix_tester', { jeton: a, fournisseur: 'google', langue: 'zz', texte: 'x' }).erreur === 'voix', 'langue inconnue refusée');
  ok(s.appel('admin_voix_tester', { jeton: a, fournisseur: 'google', langue: 'fr', texte: '   ' }).erreur === 'voix', 'texte vide refusé');
  const avant = s.appelsWeb.length;
  s.appel('admin_voix_tester', { jeton: a, fournisseur: 'google', langue: 'fr', texte: 'a'.repeat(5000) });
  ok(s.appelsWeb.length === avant + 1 && JSON.parse(s.appelsWeb[avant].options.payload).input.text.length === 300, 'essai limité à 300 caractères');
  s.web.reponse = () => ({ code: 403, texte: 'API key not valid' });
  r = s.appel('admin_voix_tester', { jeton: a, fournisseur: 'google', langue: 'fr', texte: 'Bonjour.' });
  ok(r.erreur === 'voix' && /code 403/.test(r.message) && r.info.detail === 'API key not valid', 'refus du fournisseur expliqué');
  s.proprietes.REGION_AZURE_TTS = 'evil.example/x?';
  ok(s.appel('admin_voix_tester', { jeton: a, fournisseur: 'azure', langue: 'fr', texte: 'x' }).erreur === 'voix', 'région Azure piégée refusée');
  s.web.reponse = () => ({ code: 200, octets: mp3 });
  let dernier; for (let i = 0; i < 25; i++) dernier = s.appel('admin_voix_tester', { jeton: a, fournisseur: 'elevenlabs', langue: 'fr', texte: 'x' });
  ok(dernier.erreur === 'trop', 'essais de voix limités par heure');

  /* long texte : coupé en fin de phrase, sons mis bout à bout */
  const long = Array.from({ length: 60 }, (_, i) => 'Phrase numéro ' + i + ' du long texte de cet arrêt, avec quelques mots de plus.').join(' ');
  const m = s.ctx.morceaux_(long, 1800);
  ok(m.length === Math.ceil(long.length / 1800) + (m.length > Math.ceil(long.length / 1800) ? 1 : 0) && m.every((x) => x.length <= 1800 && /\.$/.test(x)) && m.join(' ') === long, 'découpage sans perte, en fin de phrase');
  ok(s.ctx.morceaux_('x'.repeat(4000), 1800).join('').length === 4000, 'texte sans espace : découpé quand même');
  const n0 = s.appelsWeb.length, son = s.ctx.synthese_('elevenlabs', long, 'fr');
  ok(s.appelsWeb.length - n0 === m.length && Buffer.from(son.audio, 'base64').length === mp3.length * m.length, 'un appel par morceau, sons assemblés');
}

/* --- administration : choix du prestataire de paiement --- */
{
  const s = charger(); s.proprietes.ADMINS = 'chef@exemple.lu';
  const g = connecter(s, 'guide@exemple.lu'), a = connecter(s, 'chef@exemple.lu');
  let r = s.appel('admin_reglages_lire', { jeton: a });
  ok(r.paiement.choisi === 'aucun' && r.paiement.fournisseurs.map((f) => f.id).join() === 'stripe,mollie,paypal' && r.paiement.fournisseurs.every((f) => !f.pret && f.mode === ''), 'au départ : pas de vente en ligne, trois prestataires sans clé');
  ok(s.appel('admin_reglages_enregistrer', { jeton: g, paiement_fournisseur: 'stripe' }).erreur === 'interdit' && s.appel('admin_paiement_verifier', { jeton: g, fournisseur: 'stripe' }).erreur === 'interdit', 'fermé à un guide');
  ok(s.appel('admin_reglages_enregistrer', { jeton: a, paiement_fournisseur: 'stripe' }).erreur === 'cle', 'pas de prestataire sans clé');
  ok(s.appel('admin_reglages_enregistrer', { jeton: a, paiement_fournisseur: 'constructor' }).erreur === 'paiement', 'prestataire inconnu refusé');
  s.proprietes.CLE_STRIPE = 'sk_test_secret123'; s.proprietes.CLE_MOLLIE = 'live_secret456'; s.proprietes.PAYPAL_CLIENT_ID = 'idpaypal';
  r = s.appel('admin_reglages_enregistrer', { jeton: a, paiement_fournisseur: 'stripe' });
  ok(r.paiement.choisi === 'stripe' && r.voix.choisi === 'aucun' && r.paiement.fournisseurs[0].mode === 'essai' && r.paiement.fournisseurs[1].mode === 'reel', 'Stripe choisi ; mode essai ou réel lu sur la clé ; le réglage des voix ne bouge pas');
  ok(r.paiement.fournisseurs[2].pret === false && r.paiement.fournisseurs[2].manque.join() === 'PAYPAL_SECRET' && !JSON.stringify(r).includes('secret'), 'PayPal : secret manquant signalé ; aucune clé ne sort');
  ok(s.appel('tours_lister', { jeton: g }).options.vente === true, 'vente annoncée ouverte');
  s.web.reponse = () => ({ code: 200, texte: '{}' });
  r = s.appel('admin_paiement_verifier', { jeton: a, fournisseur: 'stripe' });
  let d = s.appelsWeb[s.appelsWeb.length - 1];
  ok(r.ok && r.mode === 'essai' && d.url === 'https://api.stripe.com/v1/balance' && d.options.method === 'get' && d.options.headers.Authorization === 'Bearer sk_test_secret123', 'Stripe : vérification par un appel de lecture');
  r = s.appel('admin_paiement_verifier', { jeton: a, fournisseur: 'mollie' }); d = s.appelsWeb[s.appelsWeb.length - 1];
  ok(r.mode === 'reel' && d.url === 'https://api.mollie.com/v2/methods' && d.options.headers.Authorization === 'Bearer live_secret456', 'Mollie : vérification, mode réel');
  ok(s.appel('admin_paiement_verifier', { jeton: a, fournisseur: 'paypal' }).erreur === 'cle', 'PayPal sans secret : pas d\'appel');
  s.proprietes.PAYPAL_SECRET = 'secretpaypal';
  r = s.appel('admin_paiement_verifier', { jeton: a, fournisseur: 'paypal' }); d = s.appelsWeb[s.appelsWeb.length - 1];
  ok(r.mode === 'essai' && d.url === 'https://api-m.sandbox.paypal.com/v1/oauth2/token' && d.options.headers.Authorization === 'Basic ' + Buffer.from('idpaypal:secretpaypal').toString('base64') && d.options.payload === 'grant_type=client_credentials', 'PayPal : bac à sable par défaut');
  s.proprietes.PAYPAL_MODE = 'reel';
  s.appel('admin_paiement_verifier', { jeton: a, fournisseur: 'paypal' });
  ok(s.appelsWeb[s.appelsWeb.length - 1].url === 'https://api-m.paypal.com/v1/oauth2/token', 'PayPal : adresse réelle si PAYPAL_MODE = reel');
  s.web.reponse = () => ({ code: 401, texte: 'Invalid API Key' });
  r = s.appel('admin_paiement_verifier', { jeton: a, fournisseur: 'stripe' });
  ok(r.erreur === 'paiement' && /code 401/.test(r.message), 'clé refusée par le prestataire : expliqué');
  ok(s.appel('admin_reglages_enregistrer', { jeton: a, paiement_fournisseur: 'aucun' }).paiement.choisi === 'aucun' && s.appel('tours_lister', { jeton: g }).options.vente === false, 'retour à « pas de vente en ligne »');
}

{ // intelligence artificielle : une clé Claude dans les propriétés du script, deux modèles, vérification réservée à l'administrateur
  const s = charger(); s.proprietes.ADMINS = 'chef@exemple.lu';
  const g = connecter(s, 'guide@exemple.lu'), a = connecter(s, 'chef@exemple.lu');
  let r = s.appel('admin_reglages_lire', { jeton: a });
  ok(r.ia.pret === false && r.ia.propriete === 'CLE_CLAUDE' && r.ia.nom === 'Claude (Anthropic)' && /^claude-/.test(r.ia.modeles.creation) && /^claude-/.test(r.ia.modeles.traduction) && r.ia.modeles.creation !== r.ia.modeles.traduction, 'au départ : clé manquante, deux modèles par défaut différents');
  const C = r.ia.modeles.creation, T = r.ia.modeles.traduction, avant = s.appelsWeb.length;
  ok(s.appel('admin_ia_verifier', { jeton: g }).erreur === 'interdit' && s.appel('admin_ia_verifier', {}).erreur === 'session' && s.appel('admin_reglages_enregistrer', { jeton: g, ia_modele_creation: 'claude-x-1' }).erreur === 'interdit', 'fermé à un guide et sans connexion');
  ok(s.appel('admin_ia_verifier', { jeton: a }).erreur === 'cle' && s.appelsWeb.length === avant, 'sans clé : refus, aucun appel à Claude');
  s.proprietes.CLE_CLAUDE = 'sk-ant-secret-789';
  r = s.appel('admin_reglages_lire', { jeton: a });
  ok(r.ia.pret === true && !JSON.stringify(r).includes('secret'), 'clé présente signalée, sans jamais sortir');
  s.web.reponse = () => ({ code: 200, texte: '{"input_tokens":8}' });
  r = s.appel('admin_ia_verifier', { jeton: a });
  const d = s.appelsWeb.slice(avant), corps = d.map((x) => JSON.parse(x.options.payload));
  ok(r.ok && r.modeles.creation === C && r.modeles.traduction === T && d.length === 3 && !JSON.stringify(r).includes('secret'), 'clé acceptée : trois appels, la clé ne revient pas');
  ok(d[0].url === 'https://api.anthropic.com/v1/messages/count_tokens' && d[1].url === d[0].url && corps[0].model === C && corps[1].model === T && corps[0].max_tokens === undefined && d[0].options.headers['x-api-key'] === 'sk-ant-secret-789' && d[0].options.headers['anthropic-version'], 'comptage gratuit avec chacun des deux modèles');
  ok(d[2].url === 'https://api.anthropic.com/v1/messages' && corps[2].max_tokens === 1 && corps[2].model === T && d[2].options.muteHttpExceptions === true, 'une seule réponse payante, d\'un jeton, avec le modèle léger');
  const cas = (rep) => { s.web.reponse = rep; const x = s.appel('admin_ia_verifier', { jeton: a }); return x.erreur === 'ia' && !JSON.stringify(x).includes('secret') ? x.message : 'PAS IA ' + JSON.stringify(x); };
  const payant = (code, texte) => (u) => (u.includes('count_tokens') ? { code: 200, texte: '{}' } : { code, texte: texte || '{}' });
  ok(/refusé la clé/.test(cas(() => ({ code: 401, texte: '{"error":{"type":"authentication_error","message":"invalid x-api-key sk-ant-secret-789"}}' }))), 'clé refusée : message clair, le texte de Claude n\'est pas relayé');
  ok(cas(() => ({ code: 404, texte: '{}' })).includes('« ' + C + ' »') && /ne connaît pas le modèle/.test(cas(() => ({ code: 400, texte: '{}' }))), 'modèle inconnu : le modèle fautif est nommé');
  ok(cas((u, o) => (JSON.parse(o.payload).model === T ? { code: 404, texte: '{}' } : { code: 200, texte: '{}' })).includes('« ' + T + ' »'), 'modèle de traduction inconnu : nommé lui aussi');
  ok(/Crédit épuisé/.test(cas(payant(402))), 'crédit épuisé');
  ok(/plafond de dépense atteint/.test(cas(payant(400))), 'plafond de l\'espace de travail atteint');
  ok(/Plafond de dépense mensuel/.test(cas(payant(429, '{"error":{"type":"rate_limit_error","details":{"error_code":"enforced_spend_limit_reached"}}}'))), 'plafond mensuel du compte');
  ok(/Trop de demandes/.test(cas(() => ({ code: 429, texte: '{}' }))) && /indisponible/.test(cas(() => ({ code: 529, texte: 'pas du json' }))), 'trop de demandes ; service indisponible');
  ok(s.appel('admin_reglages_enregistrer', { jeton: a, ia_modele_creation: 'gpt-4' }).erreur === 'ia' && s.appel('admin_reglages_enregistrer', { jeton: a, ia_modele_traduction: 'claude-x"><script>' }).erreur === 'ia', 'nom de modèle non valide refusé');
  ok(s.appel('admin_reglages_enregistrer', { jeton: a, ia_modele_creation: 'claude-opus-5-6', ia_modele_traduction: 'pas bon' }).erreur === 'ia' && s.appel('admin_reglages_lire', { jeton: a }).ia.modeles.creation === C, 'un modèle refusé : aucun des deux n\'est enregistré');
  r = s.appel('admin_reglages_enregistrer', { jeton: a, ia_modele_creation: ' claude-opus-5-6 ' });
  ok(r.ia.modeles.creation === 'claude-opus-5-6' && r.ia.modeles.traduction === T && r.voix.choisi === 'aucun' && r.paiement.choisi === 'aucun', 'modèle de création changé seul ; traduction, voix et paiement ne bougent pas');
  s.web.reponse = () => ({ code: 200, texte: '{}' }); let n0 = s.appelsWeb.length; s.appel('admin_ia_verifier', { jeton: a });
  ok(JSON.parse(s.appelsWeb[n0].options.payload).model === 'claude-opus-5-6' && JSON.parse(s.appelsWeb[s.appelsWeb.length - 1].options.payload).model === T, 'la vérification suit les modèles réglés');
  s.appel('admin_reglages_enregistrer', { jeton: a, ia_modele_creation: T }); n0 = s.appelsWeb.length; s.appel('admin_ia_verifier', { jeton: a });
  ok(s.appelsWeb.length === n0 + 2, 'même modèle pour les deux usages : un seul comptage');
  ok(!JSON.stringify(s.feuilles.Reglages._lignes).includes('secret') && !JSON.stringify(s.feuilles).includes('sk-ant'), 'la clé n\'est écrite dans aucune feuille');
  let der; for (let i = 0; i < 25; i++) der = s.appel('admin_ia_verifier', { jeton: a });
  ok(der.erreur === 'trop', 'pas plus de 20 vérifications par heure');
}

{ // traduction automatique : proposée au guide, jamais enregistrée par le serveur
  const s = charger(); s.proprietes.ADMINS = 'chef@exemple.lu';
  const g = connecter(s, 'guide@exemple.lu'), a = connecter(s, 'chef@exemple.lu');
  const dem = (x) => s.appel('ia_traduire', Object.assign({ jeton: g, source: 'fr', cible: 'en', textes: ['Bonjour', 'Voici la place.'] }, x || {}));
  ok(s.appel('tours_lister', { jeton: g }).options.ia === false && dem().erreur === 'ia_indispo' && s.appelsWeb.length === 0, 'sans clé : fonction annoncée fermée, aucun appel');
  s.proprietes.CLE_CLAUDE = 'sk-ant-secret-789';
  ok(s.appel('tours_lister', { jeton: g }).options.ia === true, 'avec la clé : fonction annoncée ouverte');
  ok(dem({ jeton: 'faux' }).erreur === 'session' && dem({ cible: 'xx' }).erreur === 'ia' && dem({ cible: 'fr' }).erreur === 'ia' && dem({ cible: 'constructor' }).erreur === 'ia' && dem({ textes: [] }).erreur === 'ia' && dem({ textes: ['a', ' '] }).erreur === 'ia' && dem({ textes: Array(13).fill('a') }).erreur === 'ia' && dem({ textes: ['x'.repeat(9001)] }).erreur === 'ia' && s.appelsWeb.length === 0, 'demandes non valides refusées avant tout appel');
  const rep = (texte, extra) => () => ({ code: 200, texte: JSON.stringify(Object.assign({ content: [{ type: 'text', text: texte }], usage: { input_tokens: 120, output_tokens: 90 }, stop_reason: 'end_turn' }, extra || {})) });
  s.web.reponse = rep('["Hello","Here is the square."]');
  let r = dem(); const d = s.appelsWeb[s.appelsWeb.length - 1], c = JSON.parse(d.options.payload);
  ok(r.ok && r.textes.join('|') === 'Hello|Here is the square.' && !JSON.stringify(r).includes('secret'), 'traduction rendue dans l\'ordre');
  ok(d.url === 'https://api.anthropic.com/v1/messages' && d.options.headers['x-api-key'] === 'sk-ant-secret-789' && c.model === s.appel('admin_reglages_lire', { jeton: a }).ia.modeles.traduction && /du français vers le anglais/.test(c.system) && c.messages[0].content === '["Bonjour","Voici la place."]', 'appel au modèle de traduction, textes passés comme données');
  ok((s.feuilles.Tours ? s.feuilles.Tours._lignes.length - 1 : 0) === 0 && s.feuilles.IA._lignes.length - 1 === 1 && !JSON.stringify(s.feuilles.IA._lignes).includes('Bonjour'), 'rien n\'est enregistré dans les tours ; seul le compte de jetons est noté, sans les textes');
  r = s.appel('admin_reglages_lire', { jeton: a }).ia.usage.traduction;
  ok(r.demandes === 1 && r.entree === 120 && r.sortie === 90, 'consommation du mois visible de l\'administrateur');
  s.web.reponse = rep('```json\n["Hello","Square"]\n```'); ok(dem().textes[1] === 'Square', 'réponse entourée de balises de code : lue quand même');
  s.web.reponse = rep('["Un seul"]'); ok(dem().erreur === 'ia', 'nombre de textes différent : refusé');
  s.web.reponse = rep('Voici la traduction : Hello'); ok(dem().erreur === 'ia', 'réponse qui n\'est pas un tableau : refusée');
  s.web.reponse = rep('["Hello", 3]'); ok(dem().erreur === 'ia', 'élément qui n\'est pas du texte : refusé');
  s.web.reponse = rep('["Hello","Coup', { stop_reason: 'max_tokens' }); ok(dem().erreur === 'ia', 'réponse coupée : refusée');
  s.web.reponse = () => ({ code: 400, texte: '{"error":{"message":"sk-ant-secret-789"}}' }); r = dem();
  ok(r.erreur === 'ia_indispo' && !JSON.stringify(r).includes('secret') && !/Console|plafond/i.test(r.message), 'plafond ou panne : le guide voit un message simple, sans détail interne');
  s.web.reponse = rep('["a","b"]'); const avant = s.feuilles.IA._lignes.length; let der;
  for (let i = 0; i < 90; i++) der = dem();
  ok(der.erreur === 'ia_limite' && s.feuilles.IA._lignes.length - 1 === 80, 'pas plus de 80 traductions par guide et par jour');
  ok(s.appel('ia_traduire', { jeton: a, source: 'fr', cible: 'de', textes: ['Bonjour', 'Salut'] }).ok, 'la limite est par guide');
}

{ // « Demander à l'IA » : plan du tour puis commentaires ; rien n'est enregistré par le serveur
  const s = charger(); s.proprietes.ADMINS = 'chef@exemple.lu';
  const g = connecter(s, 'guide@exemple.lu'), a = connecter(s, 'chef@exemple.lu');
  const plan = (x) => s.appel('ia_tour_plan', Object.assign({ jeton: g, demande: 'Un tour historique à pied dans le centre de Luxembourg', langue: 'fr', nombre: 4 }, x || {}));
  const textes = (x) => s.appel('ia_tour_textes', Object.assign({ jeton: g, demande: 'Un tour historique à pied dans le centre de Luxembourg', langue: 'fr', ville: 'Luxembourg', titre: 'T', arrets: [{ nom: 'Place', idee: 'i' }, { nom: 'Palais', idee: 'j' }] }, x || {}));
  ok(plan().erreur === 'ia_indispo' && textes().erreur === 'ia_indispo' && s.appelsWeb.length === 0, 'sans clé : fermé, aucun appel');
  s.proprietes.CLE_CLAUDE = 'sk-ant-secret-789';
  ok(plan({ jeton: 'x' }).erreur === 'session' && plan({ demande: 'court' }).erreur === 'ia' && plan({ demande: 'x'.repeat(601) }).erreur === 'ia' && plan({ langue: 'xx' }).erreur === 'ia' && textes({ arrets: [] }).erreur === 'ia' && textes({ arrets: Array(5).fill({ nom: 'a' }) }).erreur === 'ia' && textes({ arrets: [{ nom: '' }] }).erreur === 'ia' && s.appelsWeb.length === 0, 'demandes non valides refusées avant tout appel');
  const rep = (x, extra) => () => ({ code: 200, texte: JSON.stringify(Object.assign({ content: [{ type: 'text', text: typeof x === 'string' ? x : JSON.stringify(x) }], usage: { input_tokens: 300, output_tokens: 500 }, stop_reason: 'end_turn' }, extra || {})) });
  s.web.reponse = rep({ titre: 'Ville Haute', ville: 'Luxembourg', intro: 'Bienvenue.', fin: 'Merci.', arrets: [{ nom: 'Place Guillaume II', adresse: 'Place Guillaume II, Luxembourg', lat: 49.61063, lon: 6.13021, idee: 'La place.' },
    { nom: 'Palais', adresse: 'x', lat: 'abc', lon: 500, idee: 'Le palais.' }, { nom: '', lat: 1, lon: 1 }, 'pas un objet', { nom: '<script>alert(1)</script>', lat: 0, lon: 0 }] });
  let r = plan({ existants: ['Cathédrale'], mode: 'voiture' }); let d = s.appelsWeb[s.appelsWeb.length - 1], c = JSON.parse(d.options.payload);
  ok(r.ok && r.titre === 'Ville Haute' && r.arrets.length === 3 && r.arrets[0].lat === 49.61063 && r.arrets[1].lat === null && r.arrets[1].lon === null && r.arrets[2].lat === null && !JSON.stringify(r).includes('secret'), 'plan nettoyé : lieux sans nom écartés, positions non valides mises de côté');
  ok(c.model === s.appel('admin_reglages_lire', { jeton: a }).ia.modeles.creation && /^Tu prépares le parcours/.test(c.system) && /4 lieux/.test(c.system) && /en voiture/.test(c.system) && /français/.test(c.system) && JSON.parse(c.messages[0].content).deja_dans_le_tour.join() === 'Cathédrale' && d.options.headers['x-api-key'] === 'sk-ant-secret-789', 'plan : modèle fort, consigne complète, demande passée comme donnée');
  s.web.reponse = rep(['Texte un.', 'Texte deux.']); r = textes(); c = JSON.parse(s.appelsWeb[s.appelsWeb.length - 1].options.payload);
  ok(r.ok && r.textes.join('|') === 'Texte un.|Texte deux.' && /^Tu écris les commentaires/.test(c.system) && JSON.parse(c.messages[0].content).lieux.length === 2, 'commentaires rendus dans l\'ordre');
  ok((s.feuilles.Tours ? s.feuilles.Tours._lignes.length - 1 : 0) === 0 && !JSON.stringify(s.feuilles.IA._lignes).includes('Luxembourg'), 'aucun tour créé par le serveur ; la demande n\'est pas conservée');
  r = s.appel('admin_reglages_lire', { jeton: a }).ia.usage;
  ok(r.creation_plan.demandes === 1 && r.creation_texte.demandes === 1 && r.creation_plan.sortie === 500, 'consommation notée par usage');
  s.web.reponse = rep(['Un seul']); ok(textes().erreur === 'ia', 'nombre de textes différent : refusé');
  s.web.reponse = rep('Désolé, je ne peux pas.'); ok(plan().erreur === 'ia' && textes().erreur === 'ia', 'réponse qui n\'est pas du JSON : refusée');
  s.web.reponse = rep({ titre: 'T', arrets: [] }); ok(plan().erreur === 'ia', 'plan sans lieu : refusé');
  s.web.reponse = rep({ titre: 'T', arrets: [{ nom: 'A' }] }, { stop_reason: 'max_tokens' }); ok(plan().erreur === 'ia', 'réponse coupée : refusée');
  s.web.reponse = () => ({ code: 429, texte: '{"error":{"message":"sk-ant-secret-789"}}' }); r = plan();
  ok(r.erreur === 'ia_indispo' && !JSON.stringify(r).includes('secret'), 'panne ou plafond : message simple pour le guide');
  s.web.reponse = rep({ titre: 'T', arrets: [{ nom: 'A', lat: 1, lon: 1 }] }); let der; for (let i = 0; i < 20; i++) der = plan();
  ok(der.erreur === 'ia_limite' && s.appel('ia_tour_plan', { jeton: a, demande: 'Un tour dans le centre de Rome', langue: 'en' }).ok, 'pas plus de 12 plans par guide et par jour ; la limite est par guide');
}

{ // crédits des photos : gardés seulement pour les photos de l'arrêt, texte borné
  const s = charger(); const g = connecter(s, 'guide@exemple.lu');
  const jpeg = (n) => Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.alloc(n, 7)]).toString('base64');
  const id = s.appel('tour_enregistrer', { jeton: g, tour: tourExemple({ titre: 'Avec crédits' }) }).id;
  const ph = s.appel('photo_ajouter', { jeton: g, tour: id, image: jpeg(3000) }).id;
  const t = s.appel('tour_lire', { jeton: g, id }).tour;
  t.arrets[0].photos = [ph]; t.arrets[0].credits = { [ph]: 'Jean Photographe · CC BY-SA 4.0 · Wikimedia Commons', aaaaaaaaaaaa: 'photo absente', 'pas-un-id': 'x', [ph + 'x']: 'y' };
  t.arrets[1].credits = { [ph]: 'crédit sans photo' };
  s.appel('tour_enregistrer', { jeton: g, tour: t });
  let r = s.appel('tour_lire', { jeton: g, id }).tour;
  ok(JSON.stringify(r.arrets[0].credits) === JSON.stringify({ [ph]: 'Jean Photographe · CC BY-SA 4.0 · Wikimedia Commons' }) && JSON.stringify(r.arrets[1].credits) === '{}', 'crédit gardé pour la photo de l\'arrêt, les autres écartés');
  r.arrets[0].credits = { [ph]: 'x'.repeat(500) }; s.appel('tour_enregistrer', { jeton: g, tour: r });
  ok(s.appel('tour_lire', { jeton: g, id }).tour.arrets[0].credits[ph].length === 200, 'crédit borné à 200 caractères');
  r.arrets[0].credits = [1, 2]; r.arrets[0].photos = []; s.appel('tour_enregistrer', { jeton: g, tour: r });
  ok(JSON.stringify(s.appel('tour_lire', { jeton: g, id }).tour.arrets[0].credits) === '{}', 'photo retirée : son crédit part aussi');
}

console.log('Serveur : ' + n + ' vérifications réussies.');
