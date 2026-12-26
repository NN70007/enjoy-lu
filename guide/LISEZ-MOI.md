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

## Administration (ajout du 27/12/2026, pas encore en ligne)

- Page `guide/admin.html`, réservée aux adresses de la propriété du script `ADMINS` (séparées par des virgules ; à défaut, `ADMINS_INITIAUX` dans `Code.gs`). On s'y connecte par l'espace guide.
- Choix du fournisseur de voix professionnelle en un clic (feuille `Reglages`), avec un essai à l'oreille par fournisseur et par langue.
- Fournisseurs : `google` (Chirp 3 HD), `azure` (Neural), `elevenlabs`, `elevenlabs_flash`. En ajouter un = une entrée dans `VOIX` de `Code.gs`.
- Clés, uniquement dans les propriétés du script : `CLE_GOOGLE_TTS` ; `CLE_AZURE_TTS` et `REGION_AZURE_TTS` ; `CLE_ELEVENLABS`. Facultatif : `VOIX_GOOGLE` (nom de voix, « Aoede » par défaut), `VOIX_ELEVENLABS` (identifiant de voix).
- Essai local : `node guide/dev/serveur-local.js`, se connecter avec `admin@exemple.lu` ; les fournisseurs sont simulés par un bip.
- Pas encore fait : création du son d'un arrêt par le guide (crédits, stockage du fichier), essai avec de vraies clés.
