'use strict'

// Les identifiants sont stables. Un mot correspond à sa position dans la liste.
const Lexicon=(G=>{
  const topics=[
    ['À la maison',[
      ['家','いえ','Maison'],['部屋','へや','Pièce'],['窓','まど','Fenêtre'],['机','つくえ','Bureau (meuble)'],
      ['椅子','いす','Chaise'],['鍵','かぎ','Clé'],['時計','とけい','Horloge'],['鏡','かがみ','Miroir'],
      ['台所','だいどころ','Cuisine'],['庭','にわ','Jardin'],['本','ほん','Livre'],['靴','くつ','Chaussures']
    ]],
    ['En ville',[
      ['駅','えき','Gare'],['電車','でんしゃ','Train'],['自転車','じてんしゃ','Vélo'],['道','みち','Chemin'],
      ['橋','はし','Pont'],['学校','がっこう','École'],['公園','こうえん','Parc'],['図書館','としょかん','Bibliothèque'],
      ['病院','びょういん','Hôpital'],['店','みせ','Magasin'],['銀行','ぎんこう','Banque'],['地図','ちず','Carte géographique']
    ]],
    ['À table',[
      ['水','みず','Eau'],['お茶','おちゃ','Thé'],['牛乳','ぎゅうにゅう','Lait'],['ご飯','ごはん','Riz cuit'],
      ['肉','にく','Viande'],['魚','さかな','Poisson'],['卵','たまご','Œuf'],['野菜','やさい','Légumes'],
      ['果物','くだもの','Fruits'],['塩','しお','Sel'],['砂糖','さとう','Sucre'],['朝ご飯','あさごはん','Petit déjeuner']
    ]],
    ['Nature et météo',[
      ['空','そら','Ciel'],['山','やま','Montagne'],['森','もり','Forêt'],['海','うみ','Mer'],
      ['川','かわ','Rivière'],['花','はな','Fleur'],['星','ほし','Étoile'],['月','つき','Lune'],
      ['雨','あめ','Pluie'],['雪','ゆき','Neige'],['風','かぜ','Vent'],['雲','くも','Nuage']
    ]],
    ['Se repérer',[
      ['右','みぎ','Droite'],['左','ひだり','Gauche'],['上','うえ','Haut'],['下','した','Bas'],
      ['前','まえ','Devant'],['後ろ','うしろ','Derrière'],['中','なか','Intérieur'],['外','そと','Extérieur'],
      ['東','ひがし','Est'],['西','にし','Ouest'],['北','きた','Nord'],['南','みなみ','Sud']
    ]],
    ['Actions du quotidien',[
      ['読む','よむ','Lire'],['書く','かく','Écrire'],['話す','はなす','Parler'],['聞く','きく','Écouter'],
      ['見る','みる','Regarder'],['食べる','たべる','Manger'],['飲む','のむ','Boire'],['歩く','あるく','Marcher'],
      ['走る','はしる','Courir'],['眠る','ねむる','Dormir'],['学ぶ','まなぶ','Apprendre'],['作る','つくる','Fabriquer']
    ]],
    ['En expédition',[
      ['冒険','ぼうけん','Aventure'],['仲間','なかま','Compagnon'],['旅','たび','Voyage'],['村','むら','Village'],
      ['宿屋','やどや','Auberge'],['城','しろ','Château'],['洞窟','どうくつ','Grotte'],['宝箱','たからばこ','Coffre au trésor'],
      ['薬','くすり','Remède'],['道具','どうぐ','Outil'],['探す','さがす','Chercher'],['拾う','ひろう','Ramasser']
    ]],
    ['Au combat',[
      ['剣','けん','Épée'],['盾','たて','Bouclier'],['弓','ゆみ','Arc'],['矢','や','Flèche'],
      ['敵','てき','Ennemi'],['魔法','まほう','Magie'],['攻撃','こうげき','Attaque'],['防御','ぼうぎょ','Défense'],
      ['戦う','たたかう','Combattre'],['守る','まもる','Protéger'],['勝つ','かつ','Gagner'],['負ける','まける','Perdre']
    ]]
  ]
  const words=topics.flatMap(([,rows],topic)=>rows.map(([text,reading,meaning])=>({text,reading,meaning,topic})))
  const decks=topics.map(([name],i)=>({name,ids:words.map((_,id)=>id).filter(id=>words[id].topic===i)}))
  const intervals=[1,1,3,7,14,30]
  const mastered=state=>state?.level>=3
  const due=(state,day)=>!!state&&G.offset(state.last,intervals[state.level])<=day
  function review(p,answers,day){
    G.requireThat(Array.isArray(answers)&&answers.length>0&&answers.length<=6)
    const changes={}
    for(const answer of answers){
      const id=G.integer(answer.id,0,words.length-1)
      const choice=G.integer(answer.choice,0,words.length-1)
      G.requireThat(!changes[id]&&words[choice].topic===words[id].topic)
      const old=p.town.words[id]
      const level=id===choice?Math.min(intervals.length-1,(old?.level||0)+1):0
      // Les essais supplémentaires sont libres mais n'avancent pas l'échéance.
      changes[id]=!old||due(old,day)?{level,last:day}:old
    }
    Object.assign(p.town.words,changes)
  }
  function restore(data){
    const clean={}
    for(const [key,{level,last}] of Object.entries(data)){
      G.requireThat(String(+key)===key&&words[+key]&&typeof last==='string'&&G.offset(last,0)===last)
      clean[key]={level:G.integer(level,0,intervals.length-1),last}
    }
    return clean
  }
  return {words,decks,mastered,due,review,restore}
})(typeof module!=='undefined'?require('./core.js'):Game)
if(typeof module!=='undefined')module.exports=Lexicon
