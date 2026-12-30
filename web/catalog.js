// Les positions dans les listes font partie du format des sauvegardes.
const Atlas = (world => {
  const stats = [
    ['Force','BicepsFlexed','#ff8889','Dégâts des attaques physiques'],
    ['Dextérité','Crosshair','#f9b866','Précision des techniques'],
    ['Agilité','Wind','#6edbb3','Ordre des actions'],
    ['Vitalité','Heart','#f5749a','Points de vie maximum'],
    ['Endurance','Zap','#f3d16f','Réserve de combat'],
    ['Perception','Eye','#69ceee','Exploitation des ouvertures'],
    ['Intelligence','Brain','#ae97ff','Puissance des techniques'],
    ['Chance','Clover','#87e49d','Butin supplémentaire']
  ]
  // Domaine, icône pixel, caractéristiques principales, activités ponctuelles.
  const groups = [
    ['Lecture',0,[6,5], 'Lire un roman|Lire une BD|Lire un manga|Lire de la poésie|Lire un essai|Lire une pièce de théâtre|Lire la presse|Lire un article de fond|Lire une nouvelle|Écouter un livre audio|Étudier un auteur|Analyser un texte|Résumer un chapitre|Tenir un carnet de lecture|Échanger sur un livre|Comparer deux traductions'],
    ['Japonais',2,[6,5], 'Étudier le japonais|Réviser les hiraganas|Réviser les katakanas|Apprendre des kanjis|Réviser le vocabulaire|Lire un texte en japonais|Écrire un journal en japonais|Écouter un dialogue|Étudier une particule|Revoir les conjugaisons|S’entraîner à parler|Réviser les compteurs|Traduire une chanson|Faire une dictée|Préparer le JLPT|Étudier les niveaux de politesse|Travailler la compréhension orale|Pratiquer la calligraphie'],
    ['Mouvement',3,[4,2], 'Marcher|Se promener en forêt|Faire du vélo|Danser|Jouer au badminton|Nager|Courir|Faire du roller|Jouer au football|Pratiquer le yoga|Faire des étirements|Jouer au tennis|Travailler son équilibre|Découvrir un sentier|Faire une randonnée|Jouer au basket'],
    ['Quotidien',4,[3,4], 'Se brosser les dents|Préparer ses affaires|Faire son lit|Ranger son bureau|Prendre soin de sa peau|Faire la vaisselle|Trier son courrier|Changer les draps|Passer l’aspirateur|Nettoyer la cuisine|Ranger sa chambre|Lancer une lessive|Faire les courses|Sortir les poubelles|Aérer son logement|Planifier sa semaine|Arroser les plantes|Nettoyer son matériel'],
    ['Mathématiques',8,[6,5], 'Résoudre des exercices|Étudier l’algèbre|Travailler la géométrie|Étudier les suites|Réviser les probabilités|Calculer des intégrales|Travailler la logique|Démontrer un théorème|Réviser les dérivées|Étudier les matrices|Résoudre un problème ouvert|Faire du calcul mental|Étudier la combinatoire|Étudier les graphes|Réviser les statistiques|Expliquer une démonstration'],
    ['Sciences',9,[5,6], 'Observer le ciel|Étudier la mécanique|Étudier la chimie|Étudier la biologie|Étudier la géologie|Découvrir l’astronomie|Étudier l’optique|Revoir la thermodynamique|Lire une publication|Étudier l’écologie|Étudier la botanique|Observer des oiseaux|Visiter un musée scientifique|Rédiger une synthèse scientifique|Étudier le climat|Analyser des données'],
    ['Arts',7,[1,5], 'Dessiner|Peindre|Créer du pixel art|Travailler la perspective|Faire de la photo|Créer une planche de BD|Dessiner un portrait|Faire un croquis|Créer une animation|Modeler de l’argile|Sculpter|Visiter une exposition|Composer une palette|Retoucher une photo|Créer une affiche|Étudier l’histoire de l’art'],
    ['Musique',15,[1,5], 'Travailler le rythme|Répéter un morceau|Improviser|Chanter|Étudier le solfège|Composer|Enregistrer une maquette|Jouer en groupe|Travailler son oreille|Jouer du piano|Jouer de la guitare|Accorder un instrument|Faire un arrangement|Apprendre un accord|Étudier l’harmonie|Répéter une chorégraphie'],
    ['Jeux vidéo',6,[2,5], 'Jouer en équipe|Travailler sa stratégie|Analyser un replay|Découvrir un jeu|Compléter une quête|Organiser une partie|S’entraîner à viser|Concevoir un niveau|Tester une mécanique|Relever un défi chronométré|Créer un mod|Accompagner un débutant|Résoudre une énigme|Organiser un tournoi|Jouer en coopération|Rédiger un guide'],
    ['Informatique',10,[6,1], 'Programmer|Déboguer|Écrire des tests|Refactoriser un module|Faire une revue de code|Documenter un projet|Étudier les réseaux|Apprendre un langage|Étudier un algorithme|Étudier les systèmes|Concevoir une interface|Maintenir un serveur|Prototyper un jeu|Entraîner un modèle|Étudier une architecture|Contribuer à un projet libre'],
    ['Création & écriture',8,[6,1], 'Écrire une nouvelle|Écrire un poème|Rédiger une lettre|Écrire un article|Relire un texte|Créer un personnage|Tenir un journal|Construire un univers|Écrire des dialogues|Concevoir un scénario|Écrire une critique|Créer un storyboard|Travailler son orthographe|Prendre des notes|Écrire une scène|Animer un atelier'],
    ['Vie sociale',14,[5,3], 'Appeler un proche|Rencontrer un ami|Aider quelqu’un|Participer à une association|Animer une réunion|Envoyer des nouvelles|Faire du bénévolat|Préparer une sortie|Écouter un ami|Inviter des amis|Organiser un repas|Participer à un événement|Rendre visite à sa famille|Enseigner une compétence|Préparer une présentation|Prendre la parole en public'],
    ['Savoir-faire',5,[1,0], 'Cuisiner|Essayer une recette|Faire du pain|Jardiner|Réparer un objet|Entretenir son vélo|Coudre|Tricoter|Bricoler|Monter un meuble|Rempoter une plante|Faire de la pâtisserie|Apprendre un nœud|Faire de l’origami|Restaurer un meuble|Faire pousser des aromates'],
    ['Entraînement',11,[0,4], 'Faire du renforcement|Faire de l’escalade|Pratiquer un art martial|Faire de la gymnastique|Pratiquer l’aviron|Travailler sa mobilité|Suivre une séance encadrée|Faire du gainage|Pratiquer l’escrime|Jouer au handball|Faire de l’aquagym|Pratiquer le volley|Faire du kayak|Faire de la boxe|Jouer au rugby|Faire du tir à l’arc'],
    ['Bien-être',1,[3,5], 'Prendre une pause|Atteindre mon objectif d’hydratation|Méditer|Prendre l’air|Faire une activité relaxante|Préparer mon coucher|Noter un bon souvenir|Prendre du temps pour moi|Déconnecter des écrans|Écouter de la musique|Se détendre au calme|Faire une pause visuelle']
  ]
  const catalog=groups.flatMap(([label,icon,weights,list],group)=>list.split('|').map(name=>({
    name,group,icon,unit:[3,11,14].includes(group)?'fois':'min',target:[3,11,14].includes(group)?1:20
  })))
  const {areas,enemies,patterns}=world
  const classes=[
    ['Aventurier',0,3,4],['Épéiste',2,0,1],['Éclaireur',2,2,5],['Gardien',2,3,4],
    ['Lancier',3,1,0],['Duelliste',4,1,2],['Tacticien',4,6,5],['Berserker',5,0,4],
    ['Sentinelle',6,3,0],['Bretteur',7,2,6],['Veilleur',8,5,4]
  ]
  // Nom, prix, icône, caractéristique, bonus, emplacement.
  const gear=[
    ['Lame de voyage',0,13,0,15,'Arme'],['Rapière solaire',75,13,1,42,'Arme'],
    ['Talisman sylvestre',60,10,3,30,'Charme'],['Bottes du vent',55,3,2,34,'Pieds'],
    ['Lame du guetteur',110,13,0,55,'Arme'],['Éclat de chance',90,15,7,48,'Charme'],
    ...world.trophies,
    // Inventaire du bourg. Palier minimum (à partir de 1), puis recette si forgé.
    ['Sabre des embruns',38,12,0,34,'Arme',1,[[2,2],[3,1]]],
    ['Bottes de piste',40,13,4,30,'Pieds',1],
    ['Pendentif de l’aube',58,14,6,48,'Charme',1,[[1,2],[0,2]]],
    ['Aiguille du crépuscule',96,15,1,87,'Arme',2,[[2,3],[5,1],[4,2]]],
    ['Ailes du messager',120,16,2,85,'Pieds',2,[[4,3],[3,2],[6,1]]],
    ['Anneau des sylves',185,17,5,96,'Charme',3],
    ['Flamberge solaire',240,18,0,136,'Arme',5,[[2,6],[6,2],[7,1]]],
    ['Pas du blizzard',210,19,4,125,'Pieds',4,[[1,4],[5,2],[6,1]]],
    ['Lune d’améthyste',320,20,6,175,'Charme',7,[[5,6],[4,5],[7,2]]],
    ['Hallebarde du zénith',580,21,0,229,'Arme',11,[[3,8],[6,6],[7,3]]],
    ['Bottes sidérales',480,22,2,208,'Pieds',9,[[4,7],[5,5],[7,2]]],
    ['Boussole des confins',440,23,7,188,'Charme',8]
  ]
  const materials=[
    ['Herbe douce',3],['Gel azur',4],['Minerai de fer',5],['Croc sauvage',4],
    ['Plume de soie',5],['Cristal nocturne',7],['Lingot solaire',13],['Perle astrale',22]
  ]
  return {groups,stats,catalog,areas,enemies,patterns,classes,gear,materials}
})(typeof module!=='undefined'?require('./world.js'):World)
if(typeof module!=='undefined') module.exports=Atlas
