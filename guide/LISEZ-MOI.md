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

## Langues d'un tour (ajout du 27/12/2026, pas encore en ligne)

- Un tour a une langue d'origine (`langue`) et jusqu'à 8 langues ajoutées (`langues`). Les traductions sont rangées avec chaque arrêt (`a.t.en = { nom, texte, h }`) et, pour le titre et les mots d'accueil et de fin, dans `t.en`.
- Pour l'instant le guide écrit ses traductions à la main (écrans « Langues » et traduction). La traduction automatique viendra remplir les mêmes champs.
- Une langue n'est proposée aux visiteurs que si tous les textes sont traduits. Si le texte d'origine change ensuite, l'écran signale « à mettre à jour ».
- Le visiteur choisit sa langue à l'ouverture ; le bouton de langue du lecteur permet d'en changer.

## Langue des écrans (ajout du 27/12/2026, pas encore en ligne)

- `guide/lib/ecrans.js` : le code des pages reste en français ; ce fichier remplace à l'affichage chaque texte connu par sa traduction (dictionnaire `D`, modèles à morceaux variables `P`). En français, il ne fait rien.
- Langues disponibles : français, anglais, russe (dans `ecrans.js`), allemand, espagnol, italien (dans `ecrans-langues.js`, chargé avant). Ajouter une langue = une entrée de plus dans `ecrans-langues.js` ; un texte absent retombe sur l'anglais.
- Espace guide : menu « Langue de mes écrans » (connexion et « Mes tours »), choix gardé sur le téléphone ; à défaut, langue du téléphone.
- Lecteur du visiteur : écrans dans la langue du tour choisie ; si elle n'a pas de dictionnaire, anglais.
- La page d'administration reste en français.
- Tout nouveau texte d'écran doit être ajouté au dictionnaire. Contrôles : `node guide/dev/test-ecrans.js` et, avec `COLLECTE=1 node guide/dev/serveur-local.js`, le relevé des textes affichés (`/tmp/textes.json`) à passer en argument.
- Les traductions des écrans ont été écrites par Claude et n'ont été relues par aucune personne dont c'est la langue.

## Photos et lien vidéo (ajout du 27/12/2026, pas encore en ligne)

- Photos : jusqu'à 5 par arrêt et 100 par tour. Le téléphone du guide les réduit (1 600 points de côté, moins de 420 Ko) avant l'envoi.
- Elles sont rangées dans un dossier Drive privé du script (propriété `DOSSIER_MEDIAS`, créé au premier dépôt) et suivies dans la feuille `Medias`. Le script demandera donc l'autorisation Drive.
- Une photo n'est remise qu'au guide du tour, ou à un téléphone déjà entré avec un code encore valable (`photo_lire`). Le lecteur les garde sur le téléphone pour le hors-connexion.
- Vidéo : un lien YouTube ou Vimeo par arrêt, réécrit sous une forme sûre ; tout autre lien est refusé. Le visiteur l'ouvre par « Voir la vidéo ».
- Pas encore fait : paiement des photos au-delà de 100, sauvegarde quotidienne du dossier de photos.

## Prestataire de paiement (ajout du 27/12/2026, pas encore en ligne)

- Page d'administration, section « Paiement en ligne » : choix en un clic entre Stripe, Mollie, PayPal ou « pas de vente en ligne », et bouton « Vérifier la clé » (un appel de lecture chez le prestataire, aucun paiement créé).
- Clés, uniquement dans les propriétés du script : `CLE_STRIPE` ; `CLE_MOLLIE` ; `PAYPAL_CLIENT_ID` et `PAYPAL_SECRET` (`PAYPAL_MODE` = `reel` pour sortir du bac à sable). Le mode essai ou réel est lu sur la clé.
- Pas encore fait : la vente elle-même (page d'achat, confirmation du paiement, reversement aux guides, remboursements). Un script Google ne lit pas la signature des avis de paiement : le serveur devra redemander l'état de chaque paiement au prestataire.

## La voix du guide (ajout du 27/12/2026, pas encore en ligne)

- Écran d'un arrêt, carte « Voix » : enregistrer, réécouter, garder, recommencer, supprimer. Quatre minutes au plus, 3 Mo au plus.
- Format : MP4 si le téléphone le propose, sinon WebM. Le fichier est rangé comme les photos (dossier Drive privé, feuille `Medias`, type `son`) et remis aux mêmes conditions (`son_lire`).
- Lecteur : pour la langue d'origine, l'enregistrement remplace la voix du téléphone ; s'il manque ou ne peut pas être lu, le téléphone lit le texte. Dans les autres langues, le téléphone lit la traduction.
- À vérifier sur de vrais téléphones : lecture sur iPhone d'un enregistrement fait sur Android (WebM), et déclenchement du son par le GPS écran allumé.
- Pas encore fait : voix clonée du guide dans les autres langues (ElevenLabs), voix professionnelle par arrêt.

## Installation du 27/12/2026

- Feuille Google « Audioguides des guides – Base (privée) » et projet Apps Script « Audioguides des guides – serveur », sur le compte jb@niedercorn.com.
- Application Web déployée (exécutée sous ce compte, accès « tout le monde »), version 2026-12-27.5 ; son adresse est dans `guide/config.js`.
- Mise à jour du serveur : coller le nouveau `Code.gs` dans l'éditeur, puis Déployer › Gérer les déploiements › crayon › Nouvelle version (l'adresse ne change pas).
- Pas encore fait : sauvegarde quotidienne de la feuille et du dossier de photos, publication automatique du script depuis GitHub, clés des fournisseurs.

## Fonds de carte (correction du 27/12/2026)

- Les pages ne doivent pas porter `referrer: no-referrer` : OpenStreetMap refuse les fonds de carte demandés sans provenance (image « Access blocked »). La consigne est `strict-origin-when-cross-origin` : seul le nom du site est transmis, jamais l'adresse complète de la page.
- Les essais automatiques remplacent les fonds de carte par une image vide : ce défaut ne se voit qu'en ligne.

## Page publique du guide (ajout du 27/12/2026)

- Adresse : `enjoy.lu/g/?g=<adresse>` ; l'adresse est tirée du nom du guide la première fois qu'il affiche sa page, puis ne change plus.
- Réglage dans « Mes tours », carte « Ma page publique » : photo, présentation (600 caractères), case « Afficher ma page publique », lien à copier.
- La page montre le nom, la photo, la présentation et les tours publiés (titre, ville, nombre d'arrêts, langues). Jamais l'adresse e-mail ni le contenu des tours ; chaque tour reste protégé par son code. Page masquée = plus rien de public.
- Le portrait est rangé comme les photos (feuille `Medias`, type `portrait`).
- Serveur 2026-12-27.6 : la feuille `Guides` gagne quatre colonnes (`page`, `bio`, `photo`, `visible`) ; relancer `installer` remet les titres à jour.
- Pas encore fait : présentation en plusieurs langues, choix des tours à montrer, prix et achat depuis la page.
- Proposition de l'IA : carte des lieux proposés, et photos sous licence libre de Wikimedia Commons (image de la page Wikipédia du lieu si elle est libre, puis photos géolocalisées à moins de 120 m ; seules les licences CC0, domaine public, CC BY et CC BY-SA en JPEG d'au moins 800 points sont retenues). Le guide choisit ; les photos gardées sont copiées dans le tour avec leur crédit (`credits` de l'arrêt), affiché sous les photos dans le lecteur et dans l'écran de l'arrêt.
