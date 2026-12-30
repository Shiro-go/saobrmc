# SAO — BRMC

Un RPG en français où les activités du quotidien font progresser un personnage. Version jouable pour un petit groupe d’amis. Les illustrations pixel art sont originales. Le projet n’est affilié à aucune licence de jeu ou d’anime.

## Jouer

Ouvrir **index.html** dans un navigateur moderne, avec son répertoire **web** à côté. Une adresse statique servant le dépôt fonctionne également. Pour créer un fichier autonome avec toutes les images et le JavaScript embarqués, exécuter `node build.js`, puis ouvrir **dist/SAO-BRMC.html**. La partie locale reste liée au navigateur et à l’adresse d’ouverture. Exporter le JSON dans les paramètres avant un changement d’appareil ou de chemin.

- Sur l’accueil, cocher une quête pour la valider, ou toucher son nom pour indiquer l’effort, la difficulté et le résultat. Le chronomètre des activités en minutes reporte les minutes complètes.
- Choisir **Créer mon activité** pour saisir un nom, une quantité et une fréquence. Le jeu propose un objectif et estime le gain en XP. **Options avancées** permet de choisir le domaine et la caractéristique à entraîner.
- Choisir **Ajouter à mes quêtes** pour planifier l'activité ou **Déjà fait ? Valider maintenant** pour l'ajouter et l'enregistrer en une fois. Le second choix est disponible uniquement si l’activité est prévue à la date sélectionnée et que cette date est déjà atteinte.
- **Catalogue** propose 240 modèles à personnaliser. Si la recherche ne donne rien, **Créer mon activité** reprend le texte saisi. Le calendrier permet de planifier sur un an, de consulter l’historique et de corriger les sept derniers jours. Les jours sont calculés dans le fuseau Europe/Paris.
- L’estimation d’XP tient compte du domaine et de l’effort cumulé dans ce domaine pendant les 28 jours précédents. À difficulté normale, sans historique et pour une première session de 30 minutes, la lecture donne 20 XP et la vie sociale 25 XP. Le coefficient peut diminuer de 18 % au maximum. Le bonus de régularité des 14 derniers jours reste indépendant. Les validations antérieures à la mise à jour gardent leur ancien barème.
- Dans **Personnage → crayon**, importer un portrait PNG, JPEG ou WebP de 5 Mo maximum. Le navigateur le recadre au centre en PNG 128 × 128. Le sprite de combat animé reste au choix parmi les quatre personnages. Ce menu permet aussi de changer le pseudo et de choisir l’affinité initiale. À partir du niveau 2, choisir sa classe. Toucher une caractéristique pour investir les points libres. Les révisions des kana sont accessibles depuis les maîtrises et les activités de japonais.
- Dans **Monde → Tous les paliers**, choisir l’une des 15 régions. Chaque palier a cinq espèces et un boss. Toucher un adversaire pour voir ses techniques. La fiche du boss indique son objet unique et le bonus associé.
- Choisir **Chasser en solo** ou **En groupe**. Au départ, le jeu privilégie les espèces qu’il manque au plus grand nombre de joueurs. À égalité, le tirage est uniforme. Après une victoire sur chacune des cinq espèces, le boss devient accessible. Sa défaite ouvre le palier suivant à tous les participants. Son objet revient au dernier coup, une fois par personnage. Le Souverain de l’éclipse termine l’ascension au palier 15. Toutes les zones restent rejouables.
- Après une victoire, **Continuer la chasse** conserve les PV et l’endurance restants. En groupe, chaque joueur doit confirmer pour repartir ensemble. Revenir au monde ne soigne pas le personnage. Le repos le soigne et suspend le PvE pendant 10 minutes. Un K.O. impose ce repos. Les duels et le journal restent disponibles. Le **Jour de repos** du journal évite les pénalités d’inactivité et n’a aucun effet sur le combat.
- Brise-garde prépare un Estoc critique. La parade est utile quand le monstre annonce un coup lourd. La boutique est dans Inventaire.
- L’arène locale permet un duel amical à deux sur le même appareil. Ce duel de démonstration utilise deux profils de combat identiques sans modifier la progression.
- Après chaque tour, les coups, les parades et les ripostes apparaissent dans leur ordre de résolution. **Passer** affiche immédiatement la fin du tour. **Paramètres → Désactiver les animations** mémorise ce choix sur l’appareil. Le jeu respecte aussi la préférence système de réduction des animations.

## Bourg d’Aster

Les **huit habitants** ont chacun une quête personnelle de trois étapes. Toucher **Quête** chez un habitant pour voir sa demande. Les activités et victoires déjà enregistrées comptent. Les anciennes victoires ne donnent pas rétroactivement de matériaux. La dernière étape débloque une bannière au choix dans **Personnage → palette**.

| Habitant | Service |
| --- | --- |
| Alba | Acheter et vendre. Une ressource est mieux payée chaque jour. La dernière vente reste rachetable au même prix jusqu’à la vente suivante. |
| Orso | Forger neuf pièces et améliorer leurs plans jusqu’au rang III. Chaque rang ajoute 5 % du bonus de base et reste acquis après la vente. |
| Lys | Fabriquer des potions de soin ou boire un des trois élixirs. Un élixir agit sur la prochaine chasse en solo ou en groupe, jusqu’à sa fin, même en cas d’abandon. |
| Hana | Retirer les primes de cinq contrats d’activités et participer à la fête des lanternes en ligne. |
| Kaël | Consulter le bestiaire, retrouver les derniers combats et retirer les primes de quatre contrats de chasse. |
| Iris | Choisir un des 19 titres ou réviser les kana et 96 mots de japonais. |
| Rin | Suivre cinq leçons contre quatre adversaires ou simuler une rencontre accessible. Les essais sont possibles pendant le repos et ne coûtent rien. Aucune récompense ni modification de la progression. |
| Milo | Choisir parmi douze familiers animés. Après avoir réalisé des activités, choisir une des quatre sorties pour obtenir des matériaux une fois par jour. |

### Inventaire et butin

Dans **Inventaire → Vendre**, sélectionner un article, ajuster la quantité puis confirmer le prix du lot. La lame de départ, les objets équipés et les trophées de boss sont protégés. Dans **Sac**, utiliser **Retirer** pour enlever une pièce, ou toucher son nom pour comparer les effets. Les potions de soin et les huit matériaux se vendent aussi. Les prix et les quantités sont vérifiés par le serveur.

**Ensembles** mémorise trois combinaisons de classe, d’équipement et de techniques. Un ensemble devient indisponible si le niveau est insuffisant ou si un objet manque. Il redevient utilisable une fois ses prérequis rétablis.

Une victoire en chasse rapporte des matériaux à chaque membre du groupe. Seul le dernier coup donne le trophée du boss. Toucher un ingrédient pour voir ses sources. **Monde → Historique** affiche les combats, les récompenses et la part des 40 XP de combat déjà acquise aujourd’hui.

### Contrats et révisions

Les primes des contrats se retirent une seule fois par période, avant minuit pour les contrats du jour ou avant le lundi pour ceux de la semaine, heure de Paris. Les récompenses du bourg sont des pièces, des matériaux et des cosmétiques. Elles ne donnent pas d’XP d’activité.

En ligne, chaque participant peut allumer une lanterne par jour chez Hana après avoir atteint un objectif. Quand le serveur atteint six lanternes avec au moins deux participants distincts, chaque participant peut retirer une fois sa récompense avant la fin de la semaine. Seuls les totaux sont partagés. La participation collective est conservée sur le serveur.

Dans **Personnage → Japonais**, choisir un thème, puis une traduction dans l’un des deux sens ou la lecture des kanji. Enregistrer la série pour conserver les résultats. Les mots à revoir apparaissent en priorité. Trois bonnes réponses espacées valident un mot. Une série libre avant l’échéance ne change pas la maîtrise. Utiliser **Noter ma séance** pour indiquer le temps réellement étudié dans le journal.

## Jeu en réseau facultatif

Le serveur et les tests utilisent Node.js 24 et ses modules intégrés, dont SQLite. Aucune installation de package n’est requise. Depuis la racine du dépôt, exécuter la commande suivante.

```sh
node server.js
```

Ouvrir http://127.0.0.1:8787 sur la machine hôte. Le site attend la vérification de la session avant d’afficher un personnage. Sans session valide, seul l’écran de connexion apparaît. Le mode solo reste disponible en ouvrant directement **index.html** ou la version autonome.

À la première visite, choisir **Créer un compte sur invitation**, saisir un pseudo, un mot de passe de 10 caractères ou plus et le code d’invitation affiché dans le terminal. Ce code change à chaque démarrage sauf si l’hôte a défini `BRMC_INVITE`. Pour les visites suivantes, le pseudo initial et le mot de passe suffisent, même après un changement du nom affiché. Sur un appareil partagé, utiliser **Paramètres → Se déconnecter** après la partie.

Les comptes en ligne démarrent séparément des sauvegardes locales. Un compte peut exporter son état en JSON pour le reprendre hors ligne. Le serveur refuse d’importer des sauvegardes créées par le navigateur.

Dans **Amis**, ajouter un joueur par son pseudo de connexion ou son numéro précédé de `#`. Une fois la demande acceptée, les amis voient le portrait, la bannière, le titre choisi, la classe, le niveau, le palier, les caractéristiques et les objets équipés. Ils ne voient ni les tâches ni le journal. Retirer un ami révoque son accès au portrait et annule les invitations en attente entre les deux joueurs.

**Inviter** propose une chasse sur un palier commun. **Duel** propose un duel amical. L’hôte peut aussi inviter un ami depuis un salon, y compris pour un boss. Les invitations sont visibles dans **Amis** pendant dix minutes au maximum et disparaissent au lancement ou quand le salon est complet.

Dans l’arène, créer un duel puis transmettre le code du salon en privé. L’invité rejoint via Arène → Rejoindre. L’hôte lance la partie. Le mode à enjeu requiert des objets non équipés parmi les cinq articles de base du marchand que l’adversaire ne possède pas, une liste visible et une double confirmation. L’abandon ou un délai dépassé peut faire perdre l’objet. Si personne ne joue dans le délai de 45 secondes, le duel est nul.

Pour la coopération à deux, trois ou quatre joueurs, l’hôte sélectionne **En groupe** dans Monde. Les invités choisissent **Rejoindre un groupe** depuis l’accueil ou Monde puis saisissent le code du salon. Ils doivent avoir accès à la rencontre. Un abandon en coopération arrête le combat pour tous. Un délai individuel en coopération déclenche Second souffle si un autre participant a joué.

Les comptes, les amitiés, les invitations, les portraits, les blessures, la fin du repos et les salons sont conservés dans la base SQLite. Au démarrage, le serveur ajoute les tables manquantes à la base existante. Pour tester dans une base séparée, lancer `BRMC_DATA="$PWD/data-test" PORT=8788 node server.js` dans une copie du dépôt et ouvrir une fenêtre privée pour isoler le cookie.

Le bourg est ajouté automatiquement aux comptes existants et aux sauvegardes locales. Il ne faut pas recréer la base. Les sauvegardes des trois premiers paliers sont compatibles avec les 15 paliers. Les victoires, les objets, les combats et les boss déjà accessibles sont conservés. Une victoire passée contre le Drake pourpre ouvre directement le palier 4. Redémarrer le serveur et recharger la page après une mise à jour.

### Hébergement privé

Le serveur écoute uniquement en boucle locale par défaut. Pour jouer depuis plusieurs machines, héberger le processus Node avec un disque persistant et servir l’interface et l’API derrière la même origine HTTPS. GitHub Pages seul sert le mode local. Ne jamais placer la base, les invitations ou les sauvegardes dans le répertoire web ou dans un dépôt public.

| Variable | Rôle |
|---|---|
| HOST | Adresse d’écoute, par défaut 127.0.0.1 |
| PORT | Port, par défaut 8787 |
| BRMC_DATA | Dossier persistant pour la base, par défaut data/ |
| BRMC_INVITE | Secret d’inscription facultatif, au moins 12 caractères, sinon généré au démarrage |
| BRMC_HTTPS | Régler à 1 derrière HTTPS pour les cookies Secure. Le proxy doit préserver l’en-tête Host. |

Conserver l’invitation dans le gestionnaire de secrets de l’hôte. Les sessions expirent après 14 jours. Pour une sauvegarde cohérente, arrêter le serveur, copier tout le dossier de données et redémarrer. Prévoir des sauvegardes régulières côté hébergeur. Ce prototype est conçu pour un petit cercle privé. Il n’a pas fait l’objet d’un audit de sécurité ni de tests de charge.

## Tests

```sh
node --test tests/*.test.js
```

Les tests couvrent aussi les prix, le rachat, les recettes, les améliorations, les contrats et la quête collective, les ensembles, les révisions espacées, les sorties des familiers et le dojo. Ils vérifient la progression, les corrections, le catalogue, la création avec validation immédiate, les combats, les récompenses, les salons, le contrôle des enjeux, le repos, les invitations, la confidentialité des portraits, la réouverture d’une base temporaire, le serveur HTTP avec base isolée et les parcours d’interface avec un DOM simulé. Pour vérifier le rendu, ouvrir le campement sur ordinateur et sur mobile, tester une recherche dans le catalogue puis saisir une activité avec les options avancées.

## Structure et limites

- **web/world.js** décrit les paliers, le bestiaire, les enchaînements et les trophées. Conserver les identifiants des rencontres existantes et l’ordre des sprites, des paliers et des objets lors des extensions. **web/catalog.js** regroupe les activités, les classes et l’équipement. **web/core.js** contient les règles de progression et la mise à niveau des sauvegardes. **web/fight.js** résout les tours et distribue les récompenses. Ces modules sont partagés entre les deux modes.
- **web/app.js** et **web/style.css** gèrent l'interface et les sauvegardes locales. **web/home.js** et **web/home.css** regroupent le campement, le journal et l’éditeur d’activité. **server.js** stocke les comptes, les journaux privés et les salons. Les choix en cours restent cachés jusqu'à la résolution.
- **web/town.js** contient les règles du bourg, partagées par le serveur et le jeu local. **web/village.js** et **web/village.css** gèrent ses écrans et l’inventaire. Les identifiants 21 à 32 de l’équipement sont réservés au bourg. Garder stables les identifiants de recettes, quêtes, titres, bannières et familiers.
- **web/lexicon.js** définit le vocabulaire et les dates de révision. **web/study.js** présente les séries de vocabulaire et de kana. Ajouter les nouveaux mots à la fin pour préserver les identifiants.
- **web/expedition.js** gère le monde et la fin des combats. **web/community.js** gère les portraits et la liste d’amis. **web/expedition.css** contient leurs styles. **social.js** stocke les relations et les invitations côté serveur.
- **web/motion.js** et **web/motion.css** animent le campement et le dernier tour résolu. Chaque image de **web/art/frames/** est un PNG transparent de 128 × 128 px, avec une ligne de sol à 119 px. Remplacer les images en conservant les noms et le point d’appui. Après toute modification, relancer le serveur pour actualiser les fichiers en mémoire et exécuter `node build.js` pour reconstruire la version autonome.
- Le jeu compte 15 paliers, 90 rencontres dont 15 boss, 32 familles de sprites de monstres et dix classes en plus de l’aventurier. Les variantes régionales partagent des poses et se distinguent par leur palette, leurs statistiques et leurs techniques. Les dégâts sont déterministes. Les combats donnent au maximum 40 XP générales par jour. Chaque niveau rapporte 2 points libres et le personnage possède 6 emplacements de techniques.
- L’affinité remplace temporairement le questionnaire complet. Le campement affiche l’un des quatre avatars choisis dans Personnage. Les maîtrises d’armes distinctes, les arbres de spécialisation, les échanges directs entre joueurs, l’administration et la détection des sessions qui se chevauchent restent à développer. Les activités déclarées reposent sur la confiance. Le serveur n’est pas déployé par le dépôt.
- Les pictogrammes de navigation sont issus de Lucide. Voir [la licence](web/lucide-LICENSE.txt).
