'use strict'

// Les identifiants sont persistants (victoires, historique, combats, salons).
// Les neuf premiers restent ceux des trois paliers d'origine.
const World=(()=>{
  const sprites=['aube','braise','sylve','azur','slime','wolf','golem','bat','skeleton','griffin','knight','dragon',
    'boar','cap','hare','crab','harpy','scorpion','wisp','cobra','sprig','mimic','jelly','beetle',
    'turtle','fox','scarab','reaper','treant','engine','kraken','phoenix','panther','oni','stag','sovereign',
    'orso','kael','lys','rin']
  // Ordre prévisible des techniques. Le manque d'endurance impose Second souffle.
  const patterns={
    traque:[0,1,2,0,4,5], charge:[0,4,5,1,2,0], rempart:[3,0,1,2,5,4],
    ruse:[0,3,7,0,5,4], bond:[0,6,0,4,5,2], poison:[1,0,2,7,5,0],
    assaut:[4,0,5,1,2,3], spectre:[7,1,2,5,6,0], arcane:[0,8,5,3,1,2],
    colosse:[1,2,4,5,0,3,4], mirage:[0,6,7,1,2,5,8,3], tempete:[1,2,5,8,0,4,5,3],
    sentinelle:[3,8,0,5,4,1,2,5], eclipse:[1,7,2,5,8,3,4,5,0]
  }
  const areas=[],enemies=[],trophies=[]
  function area(name,place,trophy,...entries){
    const floor=areas.length,prey=[]
    const boss=entries.at(-1)[0]
    for(const [id,title,kind,pattern,hue=0] of entries){
      const sprite=sprites.indexOf(kind)
      if(sprite<4||!patterns[pattern]||enemies[id])throw Error('Rencontre invalide · '+title)
      enemies[id]={id,floor,name:title,sprite,pattern,hue,boss:id===boss,rank:prey.length}
      if(id!==boss)prey.push(id)
    }
    const [item,icon,stat,bonus,slot]=trophy
    trophies.push([item,0,icon,stat,bonus,slot])
    areas.push({name,place,prey,boss,drop:6+floor})
  }
  area('Val d’Aster','Bois des lucioles',['Cœur de la forêt',10,3,65,'Charme'],
    [0,'Goutte azur','slime','traque'],[1,'Loup d’ombre','wolf','traque'],
    [9,'Marcassin roux','boar','charge'],[10,'Amanite farceuse','cap','rempart'],
    [11,'Pousse sauvage','sprig','bond'],[2,'Colosse de mousse','golem','colosse'])
  area('Hauts de givre','Passage boréal',['Griffe boréale',13,0,85,'Arme'],
    [3,'Noctule givrée','bat','traque'],[4,'Garde oublié','skeleton','rempart'],
    [12,'Lièvre de cristal','hare','bond'],[13,'Harfang des cimes','harpy','charge',28],
    [14,'Loup de gel','wolf','poison',-49],[5,'Griffon polaire','griffin','colosse'])
  area('Cité des cendres','Remparts de braise',['Étoile du drake',15,6,100,'Charme'],
    [6,'Sentinelle de lave','skeleton','traque',-32],[7,'Chevalier ardent','knight','assaut'],
    [15,'Crabe de scories','crab','rempart'],[16,'Sanglier de suie','boar','charge',-25],
    [17,'Dard de braise','scorpion','poison',70],[8,'Drake pourpre','dragon','colosse'])
  area('Côte d’Opale','Phare des marées',['Bottes du ressac',3,2,110,'Pieds'],
    [18,'Écume vive','slime','bond',-32],[19,'Méduse à rubans','jelly','arcane'],
    [20,'Pince de corail','crab','rempart',-30],[21,'Sirène des récifs','harpy','ruse',-44],
    [22,'Coffre naufragé','mimic','assaut'],[23,'Tortue des abysses','turtle','sentinelle'])
  area('Mont des cerisiers','Escalier des vœux',['Lame des neuf queues',13,1,126,'Arme'],
    [24,'Esprit du papier','wisp','spectre',125],[25,'Lapin de lune','hare','bond',115],
    [26,'Vipère de jade','cobra','poison'],[27,'Gardien des racines','sprig','rempart',-92],
    [28,'Masque du temple','knight','assaut',-40],[29,'Renarde aux neuf queues','fox','mirage'])
  area('Mer de sable','Porte du soleil',['Scarabée royal',15,4,135,'Charme'],
    [30,'Scorpion doré','scorpion','poison',118],[31,'Serpent des dunes','cobra','ruse',-96],
    [32,'Carabe de cuivre','beetle','rempart'],[33,'Pillard sans âge','skeleton','assaut',34],
    [34,'Mirage vorace','mimic','spectre',-22],[35,'Khéren le Solaire','scarab','tempete'])
  area('Val des ombres','Nécropole lunaire',['Faux du dernier souffle',13,0,154,'Arme'],
    [36,'Veilleuse funèbre','wisp','spectre'],[37,'Vampire des cryptes','bat','bond',87],
    [38,'Osselet maudit','skeleton','poison',165],[39,'Molosse spectral','wolf','charge',70],
    [40,'Armure du caveau','knight','rempart',-145],[41,'Faucheur de minuit','reaper','eclipse'])
  area('Forêt des géants','Racines du monde',['Écorce millénaire',10,3,170,'Charme'],
    [42,'Bolet venimeux','cap','poison',95],[43,'Ronce animée','sprig','ruse',35],
    [44,'Défense de fer','boar','charge',50],[45,'Aile des canopées','harpy','bond',-105],
    [46,'Pierre dormante','golem','rempart',22],[47,'Ancêtre des bois','treant','sentinelle'])
  area('Ville des rouages','Beffroi mécanique',['Pas du pendule',3,2,184,'Pieds'],
    [48,'Automate de bronze','beetle','charge',-31],[49,'Coffre à ressort','mimic','ruse',41],
    [50,'Garde à vapeur','knight','rempart',43],[51,'Pince à rivets','crab','assaut',37],
    [52,'Noyau électrique','wisp','arcane',-154],[53,'Titan de la grande horloge','engine','colosse'])
  area('Royaume englouti','Jardins de nacre',['Perle des grands fonds',15,6,200,'Charme'],
    [54,'Ombrelle des fonds','jelly','spectre',-100],[55,'Murène géante','cobra','poison',69],
    [56,'Gelée des fosses','slime','arcane',75],[57,'Homard de nacre','crab','rempart',-149],
    [58,'Gardien du corail','golem','assaut',-110],[59,'Léviathan aux mille bras','kraken','tempete'])
  area('Crêtes du couchant','Caldeira vermeille',['Serre du renouveau',13,1,215,'Arme'],
    [60,'Rapace écarlate','harpy','charge',144],[61,'Rat des cratères','bat','bond',131],
    [62,'Basilic ardent','cobra','poison',-154],[63,'Flammèche errante','wisp','arcane',165],
    [64,'Drake de soufre','dragon','assaut',94],[65,'Phénix du couchant','phoenix','mirage'])
  area('Grottes d’émeraude','Faille de malachite',['Sceau de malachite',10,4,230,'Charme'],
    [66,'Goutte acide','slime','ruse',-91],[67,'Scolopendre de jade','scorpion','poison',-150],
    [68,'Champignon de verre','cap','spectre',172],[69,'Prisme vivant','beetle','arcane',125],
    [70,'Géant de quartz','golem','rempart',120],[71,'Panthère de malachite','panther','eclipse'])
  area('Citadelle de sang','Pont de l’éclipse',['Sabre du crépuscule',13,0,245,'Arme'],
    [72,'Bête carmin','wolf','charge',106],[73,'Ombre du rempart','wisp','spectre',138],
    [74,'Lancier damné','skeleton','poison',-60],[75,'Sentinelle noire','knight','rempart',100],
    [76,'Drake du siège','dragon','assaut',48],[77,'Oni aux quatre lames','oni','sentinelle'])
  area('Archipel céleste','Terrasses de l’aube',['Sandales des nuages',3,2,260,'Pieds'],
    [78,'Griffon solaire','griffin','assaut',-156],[79,'Plume des vents','harpy','bond',-73],
    [80,'Écho des nuages','jelly','arcane',120],[81,'Messager ailé','beetle','ruse',172],
    [82,'Statue du zénith','golem','rempart',-56],[83,'Cerf de la voûte étoilée','stag','tempete'])
  area('Trône des astres','Parvis de l’infini',['Couronne des étoiles',15,3,280,'Charme'],
    [84,'Éclat de nébuleuse','slime','spectre',114],[85,'Dévoreur de comètes','mimic','arcane',-129],
    [86,'Chimère astrale','griffin','bond',71],[87,'Paladin du vide','knight','assaut',-79],
    [88,'Dragon sidéral','dragon','mirage',-80],[89,'Souverain de l’éclipse','sovereign','eclipse'])
  return {sprites,patterns,areas,enemies,trophies}
})()
if(typeof module!=='undefined')module.exports=World
