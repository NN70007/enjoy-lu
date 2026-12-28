/* Langue des écrans (espace guide et lecteur du visiteur).
   Le code des pages reste écrit en français ; ce fichier remplace à l'affichage chaque texte connu par sa traduction.
   En français, il ne fait rien. Ajouter une langue = ajouter une colonne à LANGUES, D et P.
   Les textes saisis par les guides (titres, arrêts) ne sont pas dans le dictionnaire et restent tels quels. */
(function () {
  'use strict';
  var LANGUES = ['en', 'ru'];                       /* ordre des colonnes de D et P */
  var NOMS = { fr: 'Français', en: 'English', ru: 'Русский' };
  var D = {
    /* --- commun --- */
    'Annuler': ['Cancel', 'Отмена'], 'Écouter': ['Listen', 'Прослушать'], 'Arrêter': ['Stop', 'Остановить'], 'Fermer': ['Close', 'Закрыть'],
    'Supprimer': ['Delete', 'Удалить'], 'Modifier': ['Edit', 'Изменить'], 'Partager': ['Share', 'Поделиться'], 'Envoyer': ['Send', 'Отправить'],
    'Ajouter': ['Add', 'Добавить'], 'Retirer': ['Remove', 'Убрать'], 'Terminé': ['Done', 'Готово'], 'Aller': ['Go', 'Найти'],
    'Enregistrement…': ['Saving…', 'Сохранение…'], 'Enregistré': ['Saved', 'Сохранено'], 'Enregistré automatiquement': ['Saved automatically', 'Сохраняется автоматически'],
    'Enregistrement impossible': ['Could not save', 'Не удалось сохранить'], 'à pied': ['on foot', 'пешком'], 'en voiture': ['by car', 'на машине'],
    'À pied': ['On foot', 'Пешком'], 'En voiture': ['By car', 'На машине'], '24 h': ['24 h', '24 ч'], '3 jours': ['3 days', '3 дня'], '7 jours': ['7 days', '7 дней'],
    'audioguide': ['audio guide', 'аудиогид'], 'audioguides': ['audio guides', 'аудиогиды'], 'Audioguide': ['Audio guide', 'Аудиогид'],
    'Chargement…': ['Loading…', 'Загрузка…'], 'Code d\'accès': ['Access code', 'Код доступа'], 'QR code': ['QR code', 'QR-код'],
    /* --- espace guide : connexion et mes tours --- */
    'Espace guide': ['Guide area', 'Кабинет гида'], 'Créez vos audioguides GPS': ['Create your GPS audio guides', 'Создавайте свои GPS-аудиогиды'],
    'Vos clients les ouvrent par un lien ou un QR code, sans rien installer.': ['Your clients open them with a link or a QR code, with nothing to install.', 'Клиенты открывают их по ссылке или QR-коду, ничего не устанавливая.'],
    'Votre adresse e-mail': ['Your e-mail address', 'Ваш адрес электронной почты'], 'Recevoir mon code': ['Send me my code', 'Получить код'],
    'Pas de mot de passe : un code à 6 chiffres vous est envoyé à chaque connexion.': ['No password: a 6-digit code is e-mailed to you each time you sign in.', 'Пароль не нужен: при каждом входе вам на почту приходит код из 6 цифр.'],
    'Code reçu par e-mail': ['Code received by e-mail', 'Код из письма'], 'Entrer': ['Sign in', 'Войти'],
    'Premier tour gratuit. Aucune carte bancaire demandée.': ['First tour free. No bank card required.', 'Первый тур бесплатно. Банковская карта не нужна.'],
    'Le service ouvre prochainement : la connexion n\'est pas encore active.': ['The service opens soon: sign-in is not active yet.', 'Сервис скоро откроется: вход пока не работает.'],
    'Mes tours': ['My tours', 'Мои туры'], 'Se déconnecter': ['Sign out', 'Выйти'], 'Dicter · bientôt': ['Dictate · coming soon', 'Надиктовать · скоро'],
    'Arrive dans une prochaine étape': ['Coming in a later version', 'Появится в одной из следующих версий'], 'Créer un tour': ['Create a tour', 'Создать тур'],
    'Aucun tour pour l\'instant. Créez le premier : posez vos arrêts sur la carte, écrivez ce que vous racontez, puis partagez.': ['No tour yet. Create your first one: place your stops on the map, write what you tell, then share.', 'Туров пока нет. Создайте первый: отметьте остановки на карте, напишите свой рассказ и поделитесь.'],
    'Votre nom, tel que vos clients le verront': ['Your name, as your clients will see it', 'Ваше имя — так его увидят клиенты'], 'Prénom Nom': ['First name Last name', 'Имя Фамилия'],
    'Nom enregistré.': ['Name saved.', 'Имя сохранено.'], 'Offre gratuite': ['Free plan', 'Бесплатный тариф'],
    '1 tour publié, 5 places offertes par mois (codes clients et de groupe).': ['1 published tour, 5 free seats per month (client and group codes).', '1 опубликованный тур, 5 бесплатных мест в месяц (коды для клиентов и групп).'],
    'Abonnement : places illimitées.': ['Subscription: unlimited seats.', 'Подписка: количество мест не ограничено.'],
    'Brouillon': ['Draft', 'Черновик'], 'Publié': ['Published', 'Опубликован'], 'Nouveau tour': ['New tour', 'Новый тур'], 'Tour sans titre': ['Untitled tour', 'Тур без названия'],
    'Langue de mes écrans': ['Language of my screens', 'Язык интерфейса'], 'Administration': ['Administration', 'Администрирование'],
    /* --- éditeur --- */
    'Retour à mes tours': ['Back to my tours', 'Назад к моим турам'], 'Carte du tour : touchez pour poser un arrêt': ['Tour map: tap to place a stop', 'Карта тура: коснитесь, чтобы поставить остановку'],
    'Aller à une ville ou une adresse': ['Go to a city or an address', 'Перейти к городу или адресу'],
    'Touchez la carte pour poser un arrêt, faites glisser une épingle pour la déplacer. Le tracé suit les rues.': ['Tap the map to place a stop, drag a pin to move it. The route follows the streets.', 'Коснитесь карты, чтобы поставить остановку; перетащите метку, чтобы её передвинуть. Маршрут идёт по улицам.'],
    'Aucun arrêt. Touchez la carte à l\'endroit du premier lieu.': ['No stop yet. Tap the map where the first place is.', 'Остановок нет. Коснитесь карты там, где находится первое место.'],
    'Texte à écrire': ['Text to write', 'Текст ещё не написан'], 'Langues proposées aux visiteurs': ['Languages offered to visitors', 'Языки для посетителей'],
    'Réglages du tour': ['Tour settings', 'Настройки тура'], 'Titre': ['Title', 'Название'], 'Ville': ['City', 'Город'], 'J\'écris en': ['I write in', 'Я пишу на языке'], 'Parcours': ['Route', 'Маршрут'],
    'Mot d\'accueil (lu au départ)': ['Welcome words (read at the start)', 'Приветствие (звучит в начале)'], 'Mot de fin (lu à l\'arrivée)': ['Closing words (read on arrival)', 'Заключение (звучит в конце)'],
    'Aperçu client': ['Client preview', 'Как видит клиент'], 'Supprimer ce tour ?': ['Delete this tour?', 'Удалить этот тур?'],
    'Ses codes cesseront de fonctionner. C\'est définitif.': ['Its codes will stop working. This cannot be undone.', 'Его коды перестанут работать. Отменить это нельзя.'], 'Oui, supprimer': ['Yes, delete', 'Да, удалить'],
    /* --- un arrêt --- */
    'Retour au tour': ['Back to the tour', 'Назад к туру'], 'Nom du lieu': ['Name of the place', 'Название места'], 'Ce que le visiteur entend': ['What the visitor hears', 'Что слышит посетитель'],
    'Écrivez ici ce que vous racontez devant ce lieu. Pour dicter, touchez le micro du clavier.': ['Write here what you tell in front of this place. To dictate, tap the microphone on the keyboard.', 'Напишите здесь то, что вы рассказываете у этого места. Чтобы надиктовать, коснитесь микрофона на клавиатуре.'],
    'Comptez 150 à 250 mots pour une à deux minutes d\'écoute.': ['Allow 150 to 250 words for one to two minutes of listening.', 'На одну-две минуты звучания нужно 150–250 слов.'],
    'Distance de déclenchement': ['Trigger distance', 'Расстояние срабатывания'], 'Supprimer cet arrêt': ['Delete this stop', 'Удалить эту остановку'],
    /* --- page publique du guide --- */
    'Ma page publique': ['My public page', 'Моя публичная страница'],
    'Elle montre votre nom, votre photo, votre présentation et vos tours publiés. Chaque tour reste protégé par son code.': ['It shows your name, your photo, your introduction and your published tours. Each tour stays protected by its code.', 'На ней видны ваше имя, фото, рассказ о себе и опубликованные туры. Каждый тур по-прежнему защищён кодом.'],
    'Choisir ma photo': ['Choose my photo', 'Выбрать фото'],
    'Changer ma photo': ['Change my photo', 'Сменить фото'],
    'Retirer ma photo': ['Remove my photo', 'Убрать фото'],
    'Présentation': ['Introduction', 'О себе'],
    'Présentez-vous en quelques lignes : qui vous êtes, ce que vous aimez faire découvrir.': ['Introduce yourself in a few lines: who you are, what you love to show people.', 'Расскажите о себе в нескольких строках: кто вы и что любите показывать гостям.'],
    'Afficher ma page publique': ['Show my public page', 'Показывать мою публичную страницу'],
    'Copier le lien de ma page': ['Copy the link to my page', 'Скопировать ссылку на страницу'],
    'Voir ma page': ['View my page', 'Открыть мою страницу'],
    'Présentation enregistrée.': ['Introduction saved.', 'Рассказ о себе сохранён.'],
    'Votre page est en ligne.': ['Your page is online.', 'Ваша страница опубликована.'],
    'Votre page n\'est plus affichée.': ['Your page is no longer shown.', 'Ваша страница больше не показывается.'],
    'Envoi de la photo…': ['Uploading the photo…', 'Отправка фото…'],
    'Photo enregistrée.': ['Photo saved.', 'Фото сохранено.'],
    'Photo retirée.': ['Photo removed.', 'Фото убрано.'],
    'Photo de couverture': ['Cover photo', 'Обложка'],
    'Choisir une photo': ['Choose a photo', 'Выбрать фото'],
    'Changer la photo': ['Change the photo', 'Сменить фото'],
    'Sans photo, la carte du tour montre le dessin du parcours.': ['Without a photo, the tour card shows a sketch of the route.', 'Без фото на карточке тура показан рисунок маршрута.'],
    'Photo de couverture enregistrée.': ['Cover photo saved.', 'Обложка сохранена.'],
    'Photo de couverture retirée.': ['Cover photo removed.', 'Обложка убрана.'],
    'Indiquez d\'abord votre nom.': ['Enter your name first.', 'Сначала укажите своё имя.'],
    'Cette page n\'existe pas ou n\'est plus affichée.': ['This page does not exist or is no longer shown.', 'Эта страница не существует или больше не показывается.'],
    'Page introuvable': ['Page not found', 'Страница не найдена'],
    'Guide': ['Guide', 'Гид'],
    'Ouvrir la visite': ['Open the tour', 'Открыть экскурсию'],
    'Un code remis par le guide est demandé à l\'ouverture.': ['A code given by the guide is required to open a tour.', 'Чтобы открыть экскурсию, нужен код от гида.'],
    'Aucun tour en ligne pour l\'instant.': ['No tour online yet.', 'Пока нет опубликованных туров.'],
    /* --- la voix du guide --- */
    'Voix du téléphone': ['Phone voice', 'Голос телефона'], 'Ma voix': ['My voice', 'Мой голос'], 'Enregistrer ma voix': ['Record my voice', 'Записать мой голос'],
    'Sans enregistrement, le téléphone du visiteur lit votre texte.': ['Without a recording, the visitor\'s phone reads your text aloud.', 'Без записи ваш текст читает телефон посетителя.'],
    'Vos visiteurs entendent votre enregistrement pour cet arrêt, dans la langue d\'origine du tour.': ['Your visitors hear your recording for this stop, in the tour\'s original language.', 'На этой остановке посетители слышат вашу запись — на исходном языке тура.'],
    'Recommencer': ['Record again', 'Записать заново'], 'Garder': ['Keep', 'Оставить'],
    'Ce téléphone ne permet pas d\'enregistrer ici.': ['This phone cannot record here.', 'На этом телефоне запись здесь невозможна.'],
    'Micro refusé : autorisez-le dans les réglages du navigateur.': ['Microphone denied: allow it in the browser settings.', 'Доступ к микрофону запрещён: разрешите его в настройках браузера.'],
    'Cet enregistrement n\'a pas un format reconnu.': ['This recording is not in a recognised format.', 'Формат этой записи не распознан.'], 'Cet enregistrement est trop long.': ['This recording is too long.', 'Эта запись слишком длинная.'],
    'Trop d\'enregistrements pour ce tour. Supprimez-en avant d\'en ajouter.': ['Too many recordings for this tour. Delete some before adding more.', 'Слишком много записей в этом туре. Удалите часть, прежде чем добавлять новые.'],
    /* --- photos et vidéo --- */
    'Photos': ['Photos', 'Фотографии'], 'Ajouter des photos': ['Add photos', 'Добавить фотографии'],
    'Vos photos sont allégées automatiquement avant l\'envoi. Le visiteur les voit en arrivant devant le lieu.': ['Your photos are made lighter automatically before upload. The visitor sees them on arriving at the place.', 'Перед отправкой фотографии автоматически уменьшаются. Посетитель видит их, когда подходит к месту.'],
    'Vidéo (facultatif)': ['Video (optional)', 'Видео (необязательно)'], 'Collez un lien YouTube ou Vimeo': ['Paste a YouTube or Vimeo link', 'Вставьте ссылку на YouTube или Vimeo'],
    'Mettez votre vidéo sur YouTube en « non répertoriée », puis collez son lien ici. Elle se lit seulement avec du réseau.': ['Upload your video to YouTube as "unlisted", then paste its link here. It only plays with a connection.', 'Загрузите видео на YouTube с доступом «по ссылке» и вставьте ссылку сюда. Видео воспроизводится только при наличии связи.'],
    'Lien non reconnu : collez un lien YouTube ou Vimeo.': ['Link not recognised: paste a YouTube or Vimeo link.', 'Ссылка не распознана: вставьте ссылку на YouTube или Vimeo.'],
    'Cette photo n\'a pas pu être lue.': ['This photo could not be read.', 'Не удалось прочитать эту фотографию.'], 'Cette image n\'est pas une photo JPEG valide.': ['This image is not a valid JPEG photo.', 'Это изображение не является корректной фотографией JPEG.'],
    'Cette photo est trop lourde.': ['This photo is too large.', 'Эта фотография слишком большая.'], 'Photo introuvable.': ['Photo not found.', 'Фотография не найдена.'],
    'Voir la vidéo': ['Watch the video', 'Смотреть видео'], 'Fermer la photo': ['Close the photo', 'Закрыть фотографию'],
    /* --- langues --- */
    'Langues': ['Languages', 'Языки'], 'Retour aux langues': ['Back to languages', 'Назад к языкам'], 'Ajouter une langue': ['Add a language', 'Добавить язык'], 'Traduire': ['Translate', 'Перевести'],
    'Vous écrivez la traduction vous-même, arrêt par arrêt. La traduction automatique arrive dans une prochaine étape.': ['You write the translation yourself, stop by stop. Automatic translation is coming in a later version.', 'Вы пишете перевод сами, остановка за остановкой. Автоматический перевод появится в одной из следующих версий.'],
    'Recherche de photos libres…': ['Looking for free photos…', 'Поиск свободных фото…'],
    'Photos libres de droits (Wikimedia Commons). Touchez une photo pour la garder ou l\'enlever.': ['Freely licensed photos (Wikimedia Commons). Tap a photo to keep or remove it.', 'Фото со свободной лицензией (Wikimedia Commons). Нажмите на фото, чтобы оставить или убрать его.'],
    'Ajout des photos…': ['Adding the photos…', 'Добавление фото…'],
    'Photo proposée': ['Suggested photo', 'Предложенное фото'],
    'Demander à l\'IA': ['Ask the AI', 'Спросить ИИ'],
    'Compléter avec l\'IA': ['Add stops with AI', 'Дополнить с ИИ'],
    'Décrivez le tour que vous voulez': ['Describe the tour you want', 'Опишите нужный тур'],
    'Que voulez-vous ajouter ?': ['What would you like to add?', 'Что вы хотите добавить?'],
    'Exemple : un tour historique de 45 minutes dans le centre de Rome, à pied. Vous pouvez dicter avec le micro du clavier.': ['Example: a 45-minute historical walking tour in the centre of Rome. You can dictate with the keyboard microphone.', 'Пример: 45-минутная историческая пешая экскурсия по центру Рима. Можно диктовать через микрофон клавиатуры.'],
    'Exemple : ajoute trois arrêts sur le thème du vin, près des arrêts existants.': ['Example: add three stops about wine, near the existing stops.', 'Пример: добавь три остановки на тему вина рядом с существующими.'],
    'Nombre d\'arrêts': ['Number of stops', 'Число остановок'],
    'Langue du tour': ['Tour language', 'Язык тура'],
    'Proposer un tour': ['Suggest a tour', 'Предложить тур'],
    'Proposer des arrêts': ['Suggest stops', 'Предложить остановки'],
    'L\'IA choisit les lieux…': ['The AI is choosing the places…', 'ИИ выбирает места…'],
    'Placement sur la carte…': ['Placing on the map…', 'Размещение на карте…'],
    'L\'IA écrit les textes…': ['The AI is writing the texts…', 'ИИ пишет тексты…'],
    'Proposition de l\'IA': ['AI suggestion', 'Предложение ИИ'],
    'L\'IA peut se tromper : vérifiez les lieux, leur position et les faits avant de publier.': ['The AI can be wrong: check the places, their position and the facts before publishing.', 'ИИ может ошибаться: проверьте места, их положение и факты перед публикацией.'],
    'Placé sur la carte': ['Placed on the map', 'Размещено на карте'],
    'Position à vérifier': ['Position to check', 'Положение нужно проверить'],
    'Lieu introuvable : non ajouté': ['Place not found: not added', 'Место не найдено: не добавлено'],
    'Créer ce tour': ['Create this tour', 'Создать этот тур'],
    'Ajouter ces arrêts': ['Add these stops', 'Добавить эти остановки'],
    'Décrivez votre demande en une phrase ou deux.': ['Describe your request in a sentence or two.', 'Опишите запрос одной-двумя фразами.'],
    'Aucun lieu n\'a pu être placé sur la carte. Reformulez votre demande.': ['No place could be put on the map. Rephrase your request.', 'Ни одно место не удалось разместить на карте. Переформулируйте запрос.'],
    'L\'IA n\'est pas disponible pour le moment. Réessayez plus tard.': ['The AI is not available right now. Try again later.', 'ИИ сейчас недоступен. Повторите попытку позже.'],
    'Vous avez atteint la limite de demandes à l\'IA pour aujourd\'hui.': ['You have reached today\'s limit of AI requests.', 'Вы достигли сегодняшнего лимита запросов к ИИ.'],
    'La réponse de l\'IA n\'est pas utilisable. Réessayez.': ['The AI\'s answer cannot be used. Try again.', 'Ответ ИИ нельзя использовать. Повторите попытку.'],
    'Certains textes n\'ont pas pu être écrits : vous pourrez les compléter vous-même.': ['Some texts could not be written: you can complete them yourself.', 'Некоторые тексты не удалось написать: вы сможете дописать их сами.'],
    'Votre demande est trop longue.': ['Your request is too long.', 'Ваш запрос слишком длинный.'],
    'Vous pouvez écrire la traduction vous-même ou la demander à l\'IA, puis la relire.': ['You can write the translation yourself or ask the AI for it, then proofread it.', 'Вы можете написать перевод сами или запросить его у ИИ, а затем проверить.'],
    'L\'IA propose une traduction des textes qui ne sont pas encore traduits. Vous la relisez avant de la garder.': ['The AI suggests a translation for the texts not yet translated. You proofread it before keeping it.', 'ИИ предлагает перевод ещё не переведённых текстов. Вы проверяете его, прежде чем сохранить.'],
    'Traduire automatiquement': ['Translate automatically', 'Перевести автоматически'],
    'Traduction en cours…': ['Translating…', 'Идёт перевод…'],
    'Relisez les textes proposés, puis gardez-les ou annulez.': ['Proofread the suggested texts, then keep them or cancel.', 'Проверьте предложенные тексты, затем сохраните их или отмените.'],
    'Garder cette traduction': ['Keep this translation', 'Сохранить перевод'],
    'Proposé par l\'IA': ['Suggested by AI', 'Предложено ИИ'],
    'Tout est déjà traduit.': ['Everything is already translated.', 'Всё уже переведено.'],
    'Traduction gardée. Cochez « J\'ai relu cette langue » quand vous l\'avez relue.': ['Translation kept. Tick “I have proofread this language” once you have read it.', 'Перевод сохранён. Отметьте «Я проверил этот язык», когда прочитаете его.'],
    'La traduction n\'a rien donné. Réessayez.': ['The translation returned nothing. Try again.', 'Перевод не дал результата. Повторите попытку.'],
    'La traduction automatique n\'est pas disponible pour le moment. Réessayez plus tard.': ['Automatic translation is not available right now. Try again later.', 'Автоматический перевод сейчас недоступен. Повторите попытку позже.'],
    'Vous avez atteint la limite de traductions automatiques pour aujourd\'hui.': ['You have reached today\'s limit of automatic translations.', 'Вы достигли сегодняшнего лимита автоматических переводов.'],
    'Trop de texte à traduire en une fois.': ['Too much text to translate at once.', 'Слишком много текста для одного перевода.'],
    'La traduction reçue n\'est pas utilisable. Réessayez.': ['The translation received cannot be used. Try again.', 'Полученный перевод нельзя использовать. Повторите попытку.'],
    'Une langue est proposée aux visiteurs dès que tous ses textes sont traduits. Le visiteur choisit sa langue à l\'ouverture.': ['A language is offered to visitors as soon as all its texts are translated. The visitor picks a language when opening the tour.', 'Язык предлагается посетителям, как только переведены все тексты. Посетитель выбирает язык при открытии тура.'],
    'J\'ai relu cette langue': ['I have reviewed this language', 'Я проверил(а) этот язык'], 'Oui, retirer': ['Yes, remove', 'Да, убрать'], 'Texte d\'origine modifié': ['Original text changed', 'Исходный текст изменён'],
    'Rien de traduit pour l\'instant': ['Nothing translated yet', 'Пока ничего не переведено'], 'Écrivez d\'abord le tour': ['Write the tour first', 'Сначала напишите тур'],
    'Rien à traduire pour l\'instant : écrivez d\'abord vos arrêts.': ['Nothing to translate yet: write your stops first.', 'Переводить пока нечего: сначала напишите остановки.'],
    'Proposée': ['Offered', 'Предлагается'], 'relue': ['reviewed', 'проверен'], 'à relire': ['to review', 'нужно проверить'],
    'Titre du tour (facultatif)': ['Tour title (optional)', 'Название тура (необязательно)'], 'Mot d\'accueil': ['Welcome words', 'Приветствие'], 'Mot de fin': ['Closing words', 'Заключение'],
    'nom (facultatif)': ['name (optional)', 'название (необязательно)'], 'ce que le visiteur entend': ['what the visitor hears', 'что слышит посетитель'],
    /* --- partage et codes --- */
    'Partager le tour': ['Share the tour', 'Поделиться туром'], 'Retour au partage': ['Back to sharing', 'Назад'], 'Tour publié': ['Tour published', 'Тур опубликован'],
    'Un tour publié s\'ouvre avec un code valide. Vous seul gardez un accès permanent.': ['A published tour opens with a valid code. Only you keep permanent access.', 'Опубликованный тур открывается по действующему коду. Постоянный доступ есть только у вас.'],
    'Copier le lien': ['Copy the link', 'Скопировать ссылку'], 'Envoyer le lien': ['Send the link', 'Отправить ссылку'], 'Lien copié': ['Link copied', 'Ссылка скопирована'], 'Copié': ['Copied', 'Скопировано'],
    'Le lien et le QR code ne suffisent pas : il faut un code.': ['The link and the QR code are not enough: a code is required.', 'Ссылки и QR-кода недостаточно: нужен код.'],
    'Codes clients': ['Client codes', 'Коды для клиентов'], 'Un code par client, ou un code de groupe à scanner.': ['One code per client, or a group code to scan.', 'Один код на клиента или групповой код для сканирования.'],
    'Un client': ['One client', 'Один клиент'], 'Un groupe': ['A group', 'Группа'], 'Nombre de téléphones': ['Number of phones', 'Количество телефонов'],
    'Un téléphone de moins': ['One phone fewer', 'На один телефон меньше'], 'Un téléphone de plus': ['One more phone', 'На один телефон больше'], 'Durée de validité': ['Valid for', 'Срок действия'],
    'Créer un code client': ['Create a client code', 'Создать код для клиента'], 'Créer un code de groupe': ['Create a group code', 'Создать групповой код'],
    'Annulé': ['Cancelled', 'Отменён'], 'Expiré': ['Expired', 'Истёк'], 'pas encore utilisé': ['not used yet', 'ещё не использован'], 'utilisé': ['used', 'использован'],
    'Les places illimitées viendront avec l\'abonnement.': ['Unlimited seats will come with the subscription.', 'Неограниченное число мест появится с подпиской.'],
    'Code de groupe': ['Group code', 'Групповой код'], 'Scannez pour suivre la visite': ['Scan to follow the tour', 'Отсканируйте, чтобы присоединиться'], 'Ouvert': ['Open', 'Открыт'], 'Fermer le code': ['Close the code', 'Закрыть код'],
    /* --- messages du serveur --- */
    'Adresse e-mail non valide': ['Invalid e-mail address', 'Неверный адрес электронной почты'],
    'Un code vient d\'être envoyé. Patientez une minute avant d\'en redemander un.': ['A code has just been sent. Wait one minute before asking for another.', 'Код только что отправлен. Подождите минуту, прежде чем запросить новый.'],
    'Ce code a expiré. Demandez-en un nouveau.': ['This code has expired. Ask for a new one.', 'Срок действия кода истёк. Запросите новый.'], 'Trop d\'essais. Demandez un nouveau code.': ['Too many attempts. Ask for a new code.', 'Слишком много попыток. Запросите новый код.'],
    'Code incorrect.': ['Wrong code.', 'Неверный код.'], 'Session expirée. Reconnectez-vous.': ['Session expired. Please sign in again.', 'Сеанс истёк. Войдите снова.'], 'Compte introuvable.': ['Account not found.', 'Учётная запись не найдена.'],
    'Ce tour est trop long. Raccourcissez les textes.': ['This tour is too long. Shorten the texts.', 'Тур слишком длинный. Сократите тексты.'], 'Position d\'un arrêt non valide.': ['Invalid stop position.', 'Неверное положение остановки.'],
    'Tour introuvable.': ['Tour not found.', 'Тур не найден.'], 'Ajoutez au moins un arrêt avant de publier.': ['Add at least one stop before publishing.', 'Перед публикацией добавьте хотя бы одну остановку.'],
    'L\'offre gratuite permet un seul tour publié.': ['The free plan allows one published tour only.', 'Бесплатный тариф позволяет опубликовать только один тур.'], 'Publiez le tour avant de créer un code.': ['Publish the tour before creating a code.', 'Опубликуйте тур, прежде чем создавать код.'],
    'Code introuvable.': ['Code not found.', 'Код не найден.'], 'Ce tour n\'existe pas ou n\'est plus publié.': ['This tour does not exist or is no longer published.', 'Этот тур не существует или больше не опубликован.'],
    'Trop d\'essais. Réessayez dans une heure.': ['Too many attempts. Try again in an hour.', 'Слишком много попыток. Повторите через час.'], 'Ce code a expiré.': ['This code has expired.', 'Срок действия кода истёк.'],
    'Ce code est déjà utilisé sur un autre téléphone.': ['This code is already in use on another phone.', 'Этот код уже используется на другом телефоне.'], 'Toutes les places de ce code sont prises.': ['All seats for this code are taken.', 'Все места по этому коду заняты.'],
    'Pas de connexion au serveur. Réessayez dans un instant.': ['No connection to the server. Try again in a moment.', 'Нет связи с сервером. Повторите чуть позже.'],
    /* --- lecteur du visiteur : accès --- */
    'Code personnel, valable pour une durée limitée.': ['Personal code, valid for a limited time.', 'Личный код, действует ограниченное время.'], 'Démarrer la visite': ['Start the tour', 'Начать экскурсию'], 'Au programme': ['On the programme', 'В программе'],
    'Rien à installer. Autorisez la localisation quand le téléphone le demande et gardez cette page ouverte.': ['Nothing to install. Allow location when your phone asks, and keep this page open.', 'Ничего устанавливать не нужно. Разрешите определение местоположения, когда телефон спросит, и не закрывайте эту страницу.'],
    'Bientôt disponible': ['Coming soon', 'Скоро'], 'Ce service d\'audioguides ouvre prochainement.': ['This audio guide service opens soon.', 'Этот сервис аудиогидов скоро откроется.'],
    'Lien incomplet': ['Incomplete link', 'Неполная ссылка'], 'Demandez à votre guide le lien complet de la visite.': ['Ask your guide for the full link to the tour.', 'Попросите у гида полную ссылку на экскурсию.'],
    'Pas de connexion': ['No connection', 'Нет связи'], 'Vérifiez votre connexion puis rechargez la page.': ['Check your connection, then reload the page.', 'Проверьте связь и перезагрузите страницу.'],
    'Visite indisponible': ['Tour unavailable', 'Экскурсия недоступна'], 'Pas de connexion. Réessayez dans un instant.': ['No connection. Try again in a moment.', 'Нет связи. Повторите чуть позже.'],
    'Accès refusé.': ['Access denied.', 'Доступ закрыт.'], 'Saisissez le code reçu de votre guide.': ['Enter the code you received from your guide.', 'Введите код, полученный от гида.'],
    'Aperçu du guide': ['Guide preview', 'Просмотр гида'], 'Hors connexion': ['Offline', 'Без связи'], 'Changer de langue': ['Change language', 'Сменить язык'],
    /* --- lecteur du visiteur : visite --- */
    'Prêt pour la balade': ['Ready for the walk', 'Всё готово к прогулке'], 'GPS inactif': ['GPS off', 'GPS выключен'], 'appuyez sur Démarrer': ['press Start', 'нажмите «Начать»'], 'GPS actif': ['GPS on', 'GPS работает'],
    'Recherche du signal GPS…': ['Looking for a GPS signal…', 'Поиск сигнала GPS…'], 'En attente de votre position…': ['Waiting for your position…', 'Ожидание вашего местоположения…'],
    'Signal GPS faible': ['Weak GPS signal', 'Слабый сигнал GPS'], 'utilisez les boutons Écouter si besoin': ['use the Listen buttons if needed', 'при необходимости нажимайте «Прослушать»'],
    'Localisation refusée': ['Location denied', 'Доступ к местоположению запрещён'], 'autorisez-la dans les réglages du navigateur, ou utilisez les boutons Écouter': ['allow it in the browser settings, or use the Listen buttons', 'разрешите его в настройках браузера или нажимайте «Прослушать»'],
    'Visite en cours': ['Tour in progress', 'Экскурсия идёт'], 'En route…': ['On the way…', 'В пути…'], 'Prochaine étape :': ['Next stop:', 'Следующая остановка:'],
    'Toutes les étapes sont écoutées. Retour vers le point de départ.': ['All stops have been played. Head back to the starting point.', 'Все остановки прослушаны. Возвращайтесь к началу маршрута.'],
    'Arrêter la voix': ['Stop the voice', 'Остановить голос'], 'Voix arrêtée': ['Voice stopped', 'Голос остановлен'], 'Orienter la carte': ['Rotate the map with me', 'Карта по направлению'], 'Carte orientée': ['Map follows me', 'Карта по направлению: вкл.'],
    'Rotation indisponible': ['Rotation unavailable', 'Поворот недоступен'], 'Remettre le nord en haut': ['Put north back at the top', 'Вернуть север наверх'], 'Carte du parcours': ['Route map', 'Карта маршрута'],
    'Carte indisponible (connexion ?). Les étapes et l\'audio fonctionnent quand même.': ['Map unavailable (connection?). The stops and the audio still work.', 'Карта недоступна (нет связи?). Остановки и звук всё равно работают.'],
    'Depuis le départ :': ['From the start:', 'От начала:'], '· Reste :': ['· Left:', '· Осталось:'], '(à 4,5 km/h)': ['(at 4.5 km/h)', '(при 4,5 км/ч)'], '(à votre rythme)': ['(at your pace)', '(в вашем темпе)'],
    'Introduction': ['Introduction', 'Вступление'], 'Arrivée': ['Arrival', 'Финиш'], 'Étapes': ['Stops', 'Остановки'], 'Sur le retour': ['On the way back', 'На обратном пути'], 'Écouté': ['Played', 'Прослушано'],
    'En savoir plus': ['Learn more', 'Подробнее'], 'Poser une question': ['Ask a question', 'Задать вопрос'], 'Autour de moi': ['Around me', 'Вокруг меня'], 'Je vise': ['Point and find', 'Навести'], 'Je vise : activé': ['Point and find: on', 'Навести: вкл.'],
    'Actualiser': ['Refresh', 'Обновить'], 'Fermer la question': ['Close the question', 'Закрыть вопрос'], 'Fermer Autour de moi': ['Close Around me', 'Закрыть «Вокруг меня»'],
    'Votre question (touchez le micro du clavier pour dicter), puis « Demander » : Google répond aussitôt': ['Your question (tap the keyboard microphone to dictate), then "Ask": Google answers right away', 'Ваш вопрос (чтобы надиктовать, коснитесь микрофона на клавиатуре), затем «Спросить»: Google ответит сразу'],
    'Ex. : qui a construit ce bâtiment ?': ['E.g. who built this building?', 'Например: кто построил это здание?'], 'Demander à Google IA': ['Ask Google AI', 'Спросить Google ИИ'], 'Google IA': ['Google AI', 'Google ИИ'],
    'Autres IA :': ['Other AIs:', 'Другие ИИ:'], 'Effacer la question': ['Clear the question', 'Стереть вопрос'],
    'Lieux répertoriés sur Wikipédia autour de votre position. Mode « Je vise » : tenez le téléphone à plat, le haut pointé vers ce qui vous intéresse.': ['Places listed on Wikipedia around you. "Point and find" mode: hold the phone flat, its top pointing at what interests you.', 'Места из Википедии вокруг вас. Режим «Навести»: держите телефон горизонтально, верхним краем к тому, что вас интересует.'],
    'Recherche de votre position…': ['Finding your position…', 'Определение вашего местоположения…'], 'Recherche des lieux autour de vous…': ['Looking for places around you…', 'Поиск мест вокруг вас…'],
    'Impossible de charger les lieux (connexion ou Wikipédia). Appuyez sur Actualiser.': ['Could not load the places (connection or Wikipedia). Press Refresh.', 'Не удалось загрузить места (связь или Википедия). Нажмите «Обновить».'],
    'Position GPS introuvable pour l\'instant (délai dépassé). Appuyez sur Actualiser.': ['GPS position not found for now (timed out). Press Refresh.', 'Местоположение пока не определено (время ожидания истекло). Нажмите «Обновить».'],
    'Localisation refusée : autorisez-la dans les réglages du navigateur pour utiliser « Autour de moi ».': ['Location denied: allow it in the browser settings to use "Around me".', 'Доступ к местоположению запрещён: разрешите его в настройках браузера, чтобы пользоваться «Вокруг меня».'],
    'Accès à la boussole refusé : le mode « Je vise » ne peut pas fonctionner.': ['Compass access denied: "Point and find" mode cannot work.', 'Доступ к компасу запрещён: режим «Навести» работать не может.'],
    'Boussole en attente : bougez un peu le téléphone. En attendant, voici tout ce qui est autour de vous.': ['Waiting for the compass: move the phone a little. Meanwhile, here is everything around you.', 'Компас настраивается: немного подвигайте телефон. Пока вот всё, что есть вокруг вас.'],
    'Wikipédia ne répond pas (connexion ?). Réessayez dans un instant.': ['Wikipedia is not answering (connection?). Try again in a moment.', 'Википедия не отвечает (нет связи?). Повторите чуть позже.'],
    '· Wikipédia —': ['· Wikipedia —', '· Википедия —'], 'ouvrir l\'article': ['open the article', 'открыть статью'], 'Selon Wikipédia.': ['According to Wikipedia.', 'По данным Википедии.'],
    'tout près': ['very close', 'совсем рядом'], 'droit devant': ['straight ahead', 'прямо перед вами'], 'un peu à gauche': ['slightly to the left', 'чуть левее'], 'un peu à droite': ['slightly to the right', 'чуть правее'],
    'vers le nord': ['to the north', 'к северу'], 'vers le nord-est': ['to the north-east', 'к северо-востоку'], 'vers l\'est': ['to the east', 'к востоку'], 'vers le sud-est': ['to the south-east', 'к юго-востоку'],
    'vers le sud': ['to the south', 'к югу'], 'vers le sud-ouest': ['to the south-west', 'к юго-западу'], 'vers l\'ouest': ['to the west', 'к западу'], 'vers le nord-ouest': ['to the north-west', 'к северо-западу'],
    'Voix': ['Voice', 'Голос'], 'Voix choisie dans les réglages du téléphone': ['Voice chosen in the phone settings', 'Голос из настроек телефона'], 'Tester la voix': ['Test the voice', 'Проверить голос'], 'Vitesse de lecture': ['Reading speed', 'Скорость речи'],
    'Bonjour, je serai votre guide aujourd\'hui.': ['Hello, I will be your guide today.', 'Здравствуйте, сегодня я буду вашим гидом.'], 'améliorée': ['enhanced', 'улучшенный'],
    'Visite': ['Tour', 'Экскурсия'], 'Télécharger le GPX (montre)': ['Download the GPX (watch)', 'Скачать GPX (для часов)'], 'Recommencer la visite à zéro': ['Restart the tour from zero', 'Начать экскурсию заново'],
    'Êtes-vous sûr de vouloir recommencer la visite à partir de zéro ?': ['Are you sure you want to restart the tour from zero?', 'Вы уверены, что хотите начать экскурсию заново?'],
    'Toutes les étapes seront marquées comme non écoutées et l\'introduction sera relancée.': ['All stops will be marked as not played and the introduction will start again.', 'Все остановки будут отмечены как непрослушанные, а вступление прозвучит снова.'],
    'Oui, recommencer': ['Yes, restart', 'Да, начать заново'], 'Visite remise à zéro': ['Tour reset', 'Экскурсия начата заново'],
    'Gardez cette page ouverte et l\'écran allumé pendant la balade : le téléphone ne transmet plus la position quand il est verrouillé. Si une description ne se déclenche pas, appuyez sur « Écouter ». Pour une voix plus naturelle sur iPhone : Réglages › Accessibilité › Contenu énoncé › Voix › Français, puis téléchargez une voix « améliorée » ou « premium ».':
      ['Keep this page open and the screen on during the walk: the phone stops sharing its position when it is locked. If a description does not start, press "Listen". For a more natural voice on iPhone: Settings › Accessibility › Spoken Content › Voices › English, then download an "enhanced" or "premium" voice.',
       'Не закрывайте эту страницу и не выключайте экран во время прогулки: заблокированный телефон перестаёт передавать местоположение. Если описание не включилось, нажмите «Прослушать». Чтобы голос на iPhone звучал естественнее: Настройки › Универсальный доступ › Устный контент › Голоса › Русский, затем загрузите голос «улучшенный» или «премиум».']
  };
  /* Textes à morceaux variables. $1 = morceau tel quel, $t1 = morceau traduit à son tour, {1|un|plusieurs} = accord sur le nombre $1 (trois formes en russe). */
  var P = [
    [/^(\d+) arrêts?$/, ['$1 {1|stop|stops}', '$1 {1|остановка|остановки|остановок}']],
    [/^(\d+) mots$/, ['$1 {1|word|words}', '$1 {1|слово|слова|слов}']],
    [/^(\d+) mots, environ (\d+) min d'écoute$/, ['$1 {1|word|words}, about $2 min of listening', '$1 {1|слово|слова|слов}, примерно $2 мин звучания']],
    [/^(\d+) min$/, ['$1 min', '$1 мин']],
    [/^Places offertes utilisées ce mois-ci : (\d+) sur (\d+)\.$/, ['Free seats used this month: $1 of $2.', 'Бесплатных мест использовано в этом месяце: $1 из $2.']],
    [/^Il vous reste (\d+) place\(s\) offerte\(s\) ce mois-ci\.$/, ['You have $1 free {1|seat|seats} left this month.', 'В этом месяце у вас осталось бесплатных мест: $1.']],
    [/^(Il vous reste .+? ce mois-ci\.) (Les places illimitées .+)$/, ['$t1 $t2', '$t1 $t2']],
    [/^(\d+) sur (\d+) téléphones$/, ['$1 of $2 phones', 'телефонов: $1 из $2']],
    [/^(\d+) sur (\d+) connectés$/, ['$1 of $2 connected', 'подключено: $1 из $2']],
    [/^valable (.+) après la 1re ouverture$/, ['valid for $t1 after first opening', 'действует $t1 после первого открытия']],
    [/^Valable (.+) après le premier scan$/, ['Valid for $t1 after the first scan', 'Действует $t1 после первого сканирования']],
    [/^jusqu'au (.+)$/, ['until $1', 'до $1']], [/^Valable jusqu'au (.+)$/, ['Valid until $1', 'Действует до $1']],
    [/^(\d+) textes? sur (\d+) traduits?$/, ['$1 of $2 texts translated', 'переведено текстов: $1 из $2']],
    [/^(\d+) textes? à mettre à jour$/, ['$1 {1|text|texts} to update', 'нужно обновить текстов: $1']],
    [/^Enregistrement… (\d+):(\d+)$/, ['Recording… $1:$2', 'Идёт запись… $1:$2']],
    [/^Photo de (.+)$/, ['Photo of $1', 'Фото: $1']],
    [/^Photo (\d+)$/, ['Photo $1', 'Фотография $1']], [/^Retirer la photo (\d+)$/, ['Remove photo $1', 'Убрать фотографию $1']],
    [/^(\d+) sur (\d+) pour cet arrêt$/, ['$1 of $2 for this stop', '$1 из $2 для этой остановки']], [/^Photos de ce tour : (\d+) sur (\d+)$/, ['Photos in this tour: $1 of $2', 'Фотографий в этом туре: $1 из $2']],
    [/^Envoi de la photo (\d+) sur (\d+)…$/, ['Uploading photo $1 of $2…', 'Отправка фотографии $1 из $2…']], [/^Ce tour a atteint ses (\d+) photos\.$/, ['This tour has reached its $1 photos.', 'В этом туре уже $1 фотографий — это максимум.']],
    [/^Arrêt (\d+)$/, ['Stop $1', 'Остановка $1']],
    [/^Vous écrivez ce tour en (.+) \(modifiable dans les réglages du tour\)\.$/, ['You write this tour in $1 (can be changed in the tour settings).', 'Вы пишете этот тур на языке: $1 (можно изменить в настройках тура).']],
    [/^(.+) seulement$/, ['$1 only', 'только $1']],
    [/^Modifier l'arrêt (\d+) : (.*)$/, ['Edit stop $1: $2', 'Изменить остановку $1: $2']], [/^Monter l'arrêt (\d+)$/, ['Move stop $1 up', 'Поднять остановку $1']], [/^Descendre l'arrêt (\d+)$/, ['Move stop $1 down', 'Опустить остановку $1']],
    [/^Annuler le code (.+)$/, ['Cancel code $1', 'Отменить код $1']], [/^Envoyer le code (.+)$/, ['Send code $1', 'Отправить код $1']], [/^Afficher le QR code du groupe (.+)$/, ['Show the group QR code $1', 'Показать QR-код группы $1']],
    [/^Traduire en (.+)$/, ['Translate into $1', 'Перевести: $1']], [/^Retirer (.+)$/, ['Remove $1', 'Убрать: $1']],
    [/^Proposé par (.+)$/, ['Offered by $1', 'Автор: $1']], [/^par (.+)$/, ['by $1', 'автор: $1']],
    [/^précision (\d+) m$/, ['accuracy $1 m', 'точность $1 м']],
    [/^Hors du parcours \(à (.+) du tracé\)$/, ['Off the route ($1 from the path)', 'Вы сошли с маршрута ($1 от линии)']],
    [/^Question sur : (.+)$/, ['Question about: $t1', 'Вопрос о: $t1']], [/^(.+) \(dernier lieu écouté\)$/, ['$t1 (last place played)', '$t1 (последнее прослушанное место)']],
    [/^(.+) \(autour de moi\)$/, ['$1 (around me)', '$1 (вокруг меня)']], [/^(.+) \(Wikipédia\)$/, ['$1 (Wikipedia)', '$1 (Википедия)']], [/^(.+) et ma visite$/, ['$1 and my tour', '$1 и моя экскурсия']],
    [/^Recherche sur Wikipédia : (.+)…$/, ['Searching Wikipedia: $1…', 'Поиск в Википедии: $1…']],
    [/^Pas d'article Wikipédia trouvé pour (.+)\.$/, ['No Wikipedia article found for $1.', 'Статья в Википедии не найдена: $1.']], [/^Pas de résumé Wikipédia disponible pour (.+)\.$/, ['No Wikipedia summary available for $1.', 'В Википедии нет краткого описания: $1.']],
    [/^Rien de répertorié dans cette direction jusqu'à (\d+) m\. Tournez-vous un peu\.$/, ['Nothing listed in this direction within $1 m. Turn a little.', 'В этом направлении в пределах $1 м ничего нет. Немного повернитесь.']],
    [/^Aucun lieu répertorié sur Wikipédia à moins de (\d+) m\.$/, ['No place listed on Wikipedia within $1 m.', 'В Википедии нет мест ближе $1 м.']],
    [/^Dans la direction visée \(jusqu'à (\d+) m\) : le plus dans l'axe en premier\.$/, ['In the direction you are pointing (up to $1 m): best aligned first.', 'В выбранном направлении (до $1 м): сначала то, что точнее по курсу.']],
    [/^(\d+) lieux? à moins de (\d+) m, du plus proche au plus loin\.$/, ['$1 {1|place|places} within $2 m, nearest first.', 'Мест ближе $2 м: $1, сначала ближайшие.']],
    [/^Selon Wikipédia\. ([\s\S]+)$/, ['According to Wikipedia. $1', 'По данным Википедии. $1']]
  ];

  /* langues supplémentaires (fichier ecrans-langues.js, chargé avant celui-ci) */
  var PLUS = window.ECRANS_PLUS || {};
  Object.keys(PLUS).forEach(function (l) {
    LANGUES.push(l); NOMS[l] = (window.ECRANS_PLUS_NOMS || {})[l] || l;
    Object.keys(D).forEach(function (k) { D[k].push(PLUS[l].D.hasOwnProperty(k) ? PLUS[l].D[k] : D[k][0]); });
    P.forEach(function (x) { x[1].push(PLUS[l].P.hasOwnProperty(x[0].source) ? PLUS[l].P[x[0].source] : x[1][0]); });
  });
  var norm = function (s) { return s.replace(/[\u2019\u2018]/g, '\'').replace(/\u00a0/g, ' '); };
  var Dn = {}; Object.keys(D).forEach(function (k) { Dn[norm(k)] = D[k]; });
  function pluriel(n, formes, langue) {
    n = Math.abs(Number(n)) || 0;
    if (langue === 'ru' && formes.length > 2) { var d = n % 10, c = n % 100; return formes[d === 1 && c !== 11 ? 0 : (d >= 2 && d <= 4 && (c < 12 || c > 14) ? 1 : 2)]; }
    return formes[n === 1 ? 0 : 1];
  }
  function un(t, langue, fond) {                     /* traduit un texte entier, sinon null */
    var col = LANGUES.indexOf(langue), k = norm(t);
    if (col < 0) return null;
    if (Dn.hasOwnProperty(k)) return Dn[k][col];
    if (fond > 3) return null;
    for (var i = 0; i < P.length; i++) {
      var m = P[i][0].exec(k);
      if (m) return P[i][1][col]
        .replace(/\{(\d)\|([^}]*)\}/g, function (_, g, f) { return pluriel(m[+g], f.split('|'), langue); })
        .replace(/\$t(\d)/g, function (_, g) { return tr(m[+g] || '', langue, fond + 1); })
        .replace(/\$(\d)/g, function (_, g) { return m[+g] || ''; });
    }
    return null;
  }
  function tr(t, langue, fond) {                     /* garde les espaces autour ; essaie aussi morceau par morceau autour de « · » */
    langue = langue || courante; fond = fond || 0;
    if (langue === 'fr' || !t) return t;
    var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(t), coeur = m[2];
    if (!coeur) return t;
    var k = norm(coeur), r = Dn.hasOwnProperty(k) ? Dn[k][LANGUES.indexOf(langue)] : null;
    if (r === null && coeur.indexOf(' · ') >= 0) {             /* ligne faite de morceaux : chacun est traduit à part */
      var change = false, parts = coeur.split(' · ').map(function (p) { var x = un(p, langue, fond + 1); if (x !== null) change = true; return x === null ? p : x; });
      if (change) r = parts.join(' · ');
    }
    if (r === null) r = un(coeur, langue, fond);
    return r === null ? t : m[1] + r + m[3];
  }

  /* ----- application à la page ----- */
  var ATTR = ['placeholder', 'aria-label', 'title', 'alt'];
  var origine = new WeakMap(), ecrit = new WeakMap(), courante = 'fr', observateur = null, titreFr = null;
  function ignore(el, contenu) { for (; el && el.nodeType === 1; el = el.parentNode) { var n = el.nodeName; if (n === 'SCRIPT' || n === 'STYLE' || (contenu && n === 'TEXTAREA') || el.getAttribute('translate') === 'no') return true; } return false; }
  function texte(n) {
    if (ignore(n.parentNode, true)) return;
    if (ecrit.get(n) !== n.nodeValue) origine.set(n, n.nodeValue);      /* nouveau texte posé par la page */
    var v = tr(origine.get(n), courante);
    if (v !== n.nodeValue) { ecrit.set(n, v); n.nodeValue = v; } else ecrit.set(n, v);
  }
  function attributs(el) {
    if (ignore(el)) return;
    var o = origine.get(el) || {}, e = ecrit.get(el) || {};
    ATTR.forEach(function (a) {
      if (!el.hasAttribute(a)) return;
      var v = el.getAttribute(a);
      if (e[a] !== v) o[a] = v;
      var x = tr(o[a], courante); e[a] = x;
      if (x !== v) el.setAttribute(a, x);
    });
    origine.set(el, o); ecrit.set(el, e);
  }
  function parcourir(n) {
    if (n.nodeType === 3) return texte(n);
    if (n.nodeType !== 1 || ignore(n)) return;
    attributs(n);
    for (var c = n.firstChild; c; c = c.nextSibling) parcourir(c);
  }
  function titre() {
    if (titreFr === null || (document.title !== tr(titreFr, courante) && document.title !== titreFr)) titreFr = document.title;
    var v = tr(titreFr, courante); if (document.title !== v) document.title = v;
  }
  function demarrer() {
    if (observateur || !document.documentElement) return;
    observateur = new MutationObserver(function (ms) {
      ms.forEach(function (m) {
        if (m.type === 'characterData') texte(m.target);
        else if (m.type === 'attributes') attributs(m.target);
        else for (var i = 0; i < m.addedNodes.length; i++) parcourir(m.addedNodes[i]);
      });
      titre();
    });
    observateur.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
  }
  function connue(c) { return c === 'fr' || LANGUES.indexOf(c) >= 0; }
  function proche(c) { c = String(c || '').slice(0, 2).toLowerCase(); return connue(c) ? c : (c === 'lb' ? 'fr' : 'en'); }
  function choisir(c, memoriser) {
    courante = proche(c);
    if (memoriser) { try { localStorage.setItem('ecrans-langue', courante); } catch (e) {} }
    if (document.documentElement) { if (!document.documentElement.hasAttribute('data-langue-fixe')) document.documentElement.lang = courante; demarrer(); parcourir(document.documentElement); titre(); }
    return courante;
  }
  var depart = null; try { depart = localStorage.getItem('ecrans-langue'); } catch (e) {}
  window.ECRANS = { noms: NOMS, choisir: choisir, tr: function (t) { return tr(t, courante); }, langue: function () { return courante; }, proche: proche };
  choisir(depart || navigator.language || 'fr', false);
  document.addEventListener('DOMContentLoaded', function () { parcourir(document.documentElement); titre(); });
})();
