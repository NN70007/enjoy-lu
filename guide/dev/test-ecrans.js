/* Vérifie le dictionnaire des écrans : node guide/dev/test-ecrans.js [fichier de textes relevés]
   Sans fichier : contrôles de base. Avec le relevé (COLLECTE=1), liste les textes restés en français. */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
function charger(langue) {
  const ctx = { window: {}, document: { documentElement: null, addEventListener() {} }, navigator: { language: langue }, localStorage: { getItem: () => null, setItem() {} }, WeakMap, MutationObserver: function () {} };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'lib', 'ecrans-langues.js'), 'utf8'), ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'lib', 'ecrans.js'), 'utf8'), ctx);
  return ctx.window.ECRANS;
}
let n = 0; const ok = (c, m) => { n++; assert.ok(c, m); };
const fr = charger('fr-FR'), en = charger('en-GB'), ru = charger('ru'), de = charger('de-DE'), lb = charger('lb');
ok(fr.langue() === 'fr' && fr.tr('Annuler') === 'Annuler', 'français : rien ne change');
const es = charger('es-ES'), it = charger('it'), nl = charger('nl-NL');
ok(en.langue() === 'en' && de.langue() === 'de' && es.langue() === 'es' && it.langue() === 'it' && nl.langue() === 'en' && lb.langue() === 'fr' && ru.langue() === 'ru', 'langue des écrans la plus proche');
ok(de.tr('Annuler') === 'Abbrechen' && es.tr('3 arrêts · à pied') === '3 paradas · a pie' && it.tr('1 arrêt') === '1 tappa' && de.tr('GPS actif · précision 8 m') === 'GPS aktiv · Genauigkeit 8 m', 'allemand, espagnol, italien');
ok(es.tr('Il vous reste 1 place(s) offerte(s) ce mois-ci.') === 'Le queda 1 plaza gratis este mes.' && es.tr('Il vous reste 3 place(s) offerte(s) ce mois-ci.') === 'Le quedan 3 plazas gratis este mes.', 'accords espagnols');
ok(en.tr('Annuler') === 'Cancel' && ru.tr('Annuler') === 'Отмена', 'mot simple');
ok(en.tr('  Annuler\n') === '  Cancel\n', 'espaces gardés');
ok(en.tr('Vous êtes arrivé. Merci d’avoir suivi cette visite.') === 'Vous êtes arrivé. Merci d’avoir suivi cette visite.', 'texte inconnu laissé tel quel');
ok(en.tr('1 arrêt') === '1 stop' && en.tr('3 arrêts') === '3 stops', 'accord anglais');
ok(ru.tr('1 arrêt') === '1 остановка' && ru.tr('3 arrêts') === '3 остановки' && ru.tr('5 arrêts') === '5 остановок' && ru.tr('11 arrêts') === '11 остановок' && ru.tr('21 arrêts') === '21 остановка' && ru.tr('112 arrêts') === '112 остановок', 'accord russe à trois formes');
ok(en.tr('Proposé par Claire Exemple · 3 arrêts · à pied') === 'Offered by Claire Exemple · 3 stops · on foot', 'ligne composée');
ok(en.tr('GPS actif · précision 8 m') === 'GPS on · accuracy 8 m', 'état du GPS');
ok(en.tr('0 sur 3 téléphones · valable 24 h après la 1re ouverture') === '0 of 3 phones · valid for 24 h after first opening', 'ligne d\'un code');
ok(ru.tr('pas encore utilisé · valable 3 jours après la 1re ouverture') === 'ещё не использован · действует 3 дня после первого открытия', 'ligne d\'un code en russe');
ok(en.tr('Question sur : Luxembourg et ma visite') === 'Question about: Luxembourg and my tour', 'morceau traduit à son tour');
ok(en.tr('Proposée · 1 texte à mettre à jour') === 'Offered · 1 text to update', 'état d\'une langue');
ok(en.tr('Arrêt 2 · ce que le visiteur entend') === 'Stop 2 · what the visitor hears', 'champ de traduction');
ok(en.tr('Ville Haute · audioguide') === 'Ville Haute · audio guide', 'titre de page : le nom du tour reste');
ok(en.tr('Pas d’article Wikipédia trouvé pour Palais.') === 'No Wikipedia article found for Palais.', 'apostrophe typographique reconnue');
ok(en.tr('Il vous reste 0 place(s) offerte(s) ce mois-ci. Les places illimitées viendront avec l\'abonnement.') === 'You have 0 free seats left this month. Unlimited seats will come with the subscription.', 'deux phrases');
console.log('Écrans : ' + n + ' vérifications réussies.');
if (process.argv[2]) {
  const vus = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), reste = [];
  vus.forEach((t) => { const s = t.replace(/^@/, ''); if (en.tr(s) === s && /[a-zà-ÿ]{3}/i.test(s)) reste.push(s); });
  [['de', de], ['es', es], ['it', it], ['ru', ru]].forEach(([n, x]) => { const m = vus.filter((t) => { const s = t.replace(/^@/, ''); return en.tr(s) !== s && x.tr(s) === s; }); console.log(n + ' : ' + m.length + ' texte(s) traduits en anglais mais pas dans cette langue ' + m.slice(0, 5).join(' | ')); });
  console.log('Textes relevés non traduits (' + reste.length + ') :\n' + reste.join('\n'));
}
