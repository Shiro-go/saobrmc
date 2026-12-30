# SAO — BRMC

Un RPG en français où les activités du quotidien font progresser un personnage. Version jouable v0.1 pour un petit groupe d’amis. Les illustrations pixel art sont originales. Le projet n’est affilié à aucune licence de jeu ou d’anime.

## Jouer

Ouvrir **index.html** dans un navigateur moderne, avec son répertoire **web** à côté. Une adresse statique servant le dépôt fonctionne également. Pour créer un fichier autonome avec toutes les images et le JavaScript embarqués, exécuter `node build.js`, puis ouvrir **dist/SAO-BRMC.html**. La partie locale reste liée au navigateur et à l’adresse d’ouverture. Exporter le JSON dans les paramètres avant un changement d’appareil ou de chemin.

- Sur l’accueil, cocher une quête pour la valider, ou toucher son nom pour indiquer l’effort, la difficulté et le résultat. Le chronomètre des activités en minutes reporte les minutes complètes.
- Choisir **Créer mon activité** pour saisir un nom, une quantité et une fréquence. Le jeu propose un objectif et estime le gain en XP. **Options avancées** permet de choisir le domaine et la caractéristique à entraîner.
- Choisir **Ajouter à mes quêtes** pour planifier l'activité ou **Déjà fait ? Valider maintenant** pour l'ajouter et l'enregistrer en une fois. Le second choix est disponible uniquement si l’activité est prévue à la date sélectionnée et que cette date est déjà atteinte.
- **Catalogue** propose 240 modèles à personnaliser. Si la recherche ne donne rien, **Créer mon activité** reprend le texte saisi. Le calendrier permet de planifier sur un an, de consulter l’historique et de corriger les sept derniers jours. Les jours sont calculés dans le fuseau Europe/Paris.
- Dans Personnage, sélectionner le crayon pour changer l’avatar, le pseudo et l’affinité initiale. À partir du niveau 2, choisir sa classe. Toucher une caractéristique pour investir les points libres. Les révisions des kana sont accessibles depuis les maîtrises et les activités de japonais.
- Dans Monde, battre chaque adversaire pour ouvrir le suivant. Brise-garde prépare un Estoc critique. La parade est utile quand le monstre annonce un coup lourd. Le camp rétablit les ressources. La boutique est dans Inventaire.
- L’arène locale permet un duel amical à deux sur le même appareil. Ce duel de démonstration utilise deux profils de combat identiques sans modifier la progression.
- Après chaque tour, les coups, les parades et les ripostes apparaissent dans leur ordre de résolution. **Passer** affiche immédiatement la fin du tour. **Paramètres → Désactiver les animations** mémorise ce choix sur l’appareil. Le jeu respecte aussi la préférence système de réduction des animations.

## Jeu en réseau facultatif

Le serveur et les tests utilisent Node.js 24 et ses modules intégrés, dont SQLite. Aucune installation de package n’est requise. Depuis la racine du dépôt, exécuter la commande suivante.

```sh
node server.js
```

Ouvrir http://127.0.0.1:8787 sur la machine hôte. Le site attend la vérification de la session avant d’afficher un personnage. Sans session valide, seul l’écran de connexion apparaît. Le mode solo reste disponible en ouvrant directement **index.html** ou la version autonome.

À la première visite, choisir **Créer un compte sur invitation**, saisir un pseudo, un mot de passe de 10 caractères ou plus et le code d’invitation affiché dans le terminal. Ce code change à chaque démarrage sauf si l’hôte a défini `BRMC_INVITE`. Pour les visites suivantes, le pseudo initial et le mot de passe suffisent, même après un changement du nom affiché. Sur un appareil partagé, utiliser **Paramètres → Se déconnecter** après la partie.

Les comptes en ligne démarrent séparément des sauvegardes locales. Un compte peut exporter son état en JSON pour le reprendre hors ligne. Le serveur refuse d’importer des sauvegardes créées par le navigateur.

Dans l’arène, créer un duel puis transmettre le code du salon en privé. L’invité rejoint via Arène → Rejoindre. L’hôte lance la partie. Le mode à enjeu requiert des objets du marchand non équipés que l’adversaire ne possède pas, une liste visible et une double confirmation. L’abandon ou un délai dépassé peut faire perdre l’objet. Si personne ne joue dans le délai de 45 secondes, le duel est nul.

Pour la coopération, l’hôte sélectionne **En groupe** dans Monde. Les invités choisissent **Rejoindre un groupe** depuis l’accueil ou Monde puis saisissent le code du salon. Ils doivent avoir accès à la rencontre. Un abandon en coopération arrête le combat pour tous. Un délai individuel en coopération déclenche Second souffle si un autre participant a joué.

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

Les tests couvrent la progression, les corrections, le catalogue, la création avec validation immédiate, les combats, les récompenses, les salons, le contrôle des enjeux, le serveur HTTP avec base isolée et les parcours d’interface avec un DOM simulé. Pour vérifier le rendu, ouvrir le campement sur ordinateur et sur mobile, tester une recherche dans le catalogue puis saisir une activité avec les options avancées.

## Structure et limites

- **web/catalog.js** contient les activités et le contenu du monde. **web/core.js** contient les règles de progression. **web/fight.js** résout les tours et distribue les récompenses. Ces modules sont partagés entre les deux modes.
- **web/app.js** et **web/style.css** gèrent l'interface et les sauvegardes locales. **web/home.js** et **web/home.css** regroupent le campement, le journal et l’éditeur d’activité. **server.js** stocke les comptes, les journaux privés et les salons. Les choix en cours restent cachés jusqu'à la résolution.
- **web/motion.js** et **web/motion.css** animent le campement et le dernier tour résolu. Chaque image de **web/art/frames/** est un PNG transparent de 128 × 128 px, avec une ligne de sol à 119 px. Remplacer les images en conservant les noms et le point d’appui. Après toute modification, relancer le serveur pour actualiser les fichiers en mémoire et exécuter `node build.js` pour reconstruire la version autonome.
- Paramètres d'essai : 40 XP générales de combat par jour au maximum, 2 points libres par niveau, 6 emplacements de techniques, un exemplaire de chaque objet de boss par personnage. Les dégâts sont déterministes. La première version a trois paliers, neuf rencontres et dix classes en plus de l’aventurier.
- L’affinité remplace temporairement le questionnaire complet. Le campement affiche l’un des quatre avatars choisis dans Personnage. Les maîtrises d’armes distinctes, les arbres de spécialisation, les échanges directs, la gestion d'amis, les quêtes collectives hors combat, l'administration et la détection des sessions qui se chevauchent restent à développer. Les activités déclarées reposent sur la confiance. Le serveur n’est pas déployé par le dépôt.
- Les pictogrammes de navigation sont issus de Lucide. Voir [la licence](web/lucide-LICENSE.txt).
