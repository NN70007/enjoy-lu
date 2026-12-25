# Pilote « audioguides pour guides »

Branche de travail : `pilote-guides` (rien n'est en ligne tant qu'elle n'est pas fusionnée dans `main`).

- `guide/index.html` : espace du guide (connexion par code, mes tours, éditeur sur carte, arrêt, partage, codes clients et de groupe, QR code).
- `t/index.html` : lecteur unique pour les clients (`/t/?v=<id du tour>`, code de groupe dans `#c=<code>`). Même code que le modèle `nimegue`, les données venant du serveur.
- `guide/serveur/Code.gs` : serveur Apps Script attaché à une feuille Google privée (feuilles Guides, Connexions, Sessions, Tours, Codes, Acces).
- `guide/config.js` : adresse du serveur (`API_URL`), vide tant que le script n'est pas installé.
- `guide/lib/qrcode.js` : qrcode-generator 1.4.4 (licence MIT, Kazuhiko Arase).

## Essayer sans rien mettre en ligne
    node guide/dev/test-serveur.js        # tests du serveur
    node guide/dev/serveur-local.js       # puis http://localhost:8765/guide/ (les codes s'affichent dans le terminal)

## Règles tenues par le serveur
- Le texte d'un tour n'est donné qu'avec un code valide, ou au guide connecté (aperçu).
- Code client : un téléphone. Code de groupe : N téléphones. Durée comptée à partir de la première ouverture.
- Offre gratuite : 1 tour publié, 5 places offertes par mois.
- Jetons de session et codes de connexion stockés sous forme d'empreinte, jamais en clair.

## Pas encore fait
Création d'un tour à la voix (IA), voix professionnelle, traduction, page publique du guide, vente en ligne et abonnement,
sauvegarde quotidienne de la feuille (à ajouter avant d'ouvrir à de vrais guides), interface du lecteur dans d'autres langues que le français.
