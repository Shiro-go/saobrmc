'use strict'

// Règles communes au serveur et au jeu hors ligne. Les requêtes désignent
// un article ou un contrat, jamais un prix, un butin ou une progression.
const Town=((A,G,L)=>{
  const {gear,materials}=A
  const {integer,requireThat:check}=G
  const brews=[
    ['Potion de soin','Restaure 30 % des PV pendant un combat.',2,[[0,1],[1,1]]],
    ['Rosée de garde','Défense +20 %',6,[[0,2],[2,1]]],
    ['Feu du renard','Attaque +12 %',8,[[3,2],[0,1]]],
    ['Voile de lune','Puissance des techniques +15 %',12,[[5,1],[1,2]]]
  ]
  function prepare(u,tonic){
    if(!tonic)return
    u.tonic=tonic
    if(tonic===1)u.def=Math.round(u.def*1.2)
    if(tonic===2)u.attack=Math.round(u.attack*1.12)
    if(tonic===3)u.technique*=1.15
  }
  // Chaque proie fournit une ressource liée à son espèce puis une liée à sa zone.
  // Le butin commun du boss revient à tous, indépendamment du dernier coup.
  function drops(id){
    const {sprite,rank,floor,boss}=A.enemies[id]
    if(boss)return [[6,1],[7,1]]
    const type=[1,3,2,4,2,4,2,3,3,0,4,2,4,3,5,3,0,5,1,2,2,3,2,5,0,2,1,4,3,3,4,5][sprite-4]
    const extra=(floor+rank+2)%6
    const n=1+Math.floor(floor/6)
    return type===extra?[[type,n+1]]:[[type,n],[extra,1]]
  }
  function grant(p,goods){
    for(const [id,n] of goods)p.town.stock[id]+=n
  }
  function demand(day){
    return Math.floor(Date.parse(day)/86400000)%materials.length
  }
  function article(p,kind,id,today){
    switch(kind){
      case 'gear':{
        const [name,cost]=gear[integer(id,1,gear.length-1)]
        check(cost>0,'Objet protégé.')
        return {name,count:+(p.bag.includes(id)&&!p.worn.includes(id)),price:Math.floor(cost/2)}
      }
      case 'stock':{
        const [name,cost]=materials[integer(id,0,materials.length-1)]
        return {name,count:p.town.stock[id],price:cost+(demand(today)===id?Math.ceil(cost/2):0)}
      }
      case 'potion':
        check(id===0)
        return {name:brews[0][0],count:p.pots,price:5}
      default:throw Error('Article inconnu.')
    }
  }
  function sell(p,{kind,id,qty,quote},today){
    const {count,price}=article(p,kind,id,today)
    integer(qty,1,count)
    const total=price*qty
    check(quote===total,'Le prix a changé. Vérifie la vente.')
    if(kind==='gear')p.bag=p.bag.filter(j=>j!==id)
    else if(kind==='stock')p.town.stock[id]-=qty
    else p.pots-=qty
    p.gold+=total
    p.town.sold+=qty
    p.town.sale={kind,id,qty,total}
  }
  function buyback(p){
    const sale=p.town.sale
    check(sale&&p.gold>=sale.total,'Rachat impossible.')
    const {kind,id,qty,total}=sale
    if(kind==='gear'){
      check(!p.bag.includes(id),'Tu possèdes déjà cet objet.')
      p.bag.push(id)
    }else if(kind==='stock')p.town.stock[id]+=qty
    else p.pots+=qty
    p.gold-=total
    p.town.sold-=qty
    p.town.sale=null
  }
  const affordable=(p,cost,recipe)=>p.gold>=cost&&recipe.every(([id,n])=>p.town.stock[id]>=n)
  function pay(p,cost,recipe){
    check(affordable(p,cost,recipe),'Il manque des matériaux ou des pièces.')
    p.gold-=cost
    for(const [id,n] of recipe)p.town.stock[id]-=n
  }
  function forge(p,id){
    const [,cost,,,,,tier,recipe]=gear[integer(id,0,gear.length-1)]
    check(recipe&&p.stage+1>=tier&&!p.bag.includes(id),'Fabrication impossible.')
    pay(p,cost,recipe)
    p.bag.push(id)
    p.town.forged++
  }
  // Le savoir-faire reste lié au plan. Revendre et reforger ne change ni
  // le prix de reprise ni le rang appris. Seuls les neuf plans sont concernés.
  function improvement(p,id){
    const [,base,,,,,tier,plan]=gear[integer(id,1,gear.length-1)]
    check(plan&&p.bag.includes(id),'Forge cette pièce avant de l’améliorer.')
    const rank=(p.town.ranks[id]||0)+1
    if(rank>3)return null
    const floor=Math.min(A.areas.length,tier+rank*2-1)
    const cost=Math.ceil(base*rank/2)+20
    const recipe=[null,[[2,3],[5,1]],[[2,5],[6,2]],[[5,4],[6,3],[7,2]]][rank]
    return {rank,cost,recipe,floor,bonus:G.gearBonus(p,id,rank)}
  }
  function improve(p,a){
    const next=improvement(p,a.id)
    check(next&&next.rank===a.rank&&p.stage+1>=next.floor,'Amélioration indisponible.')
    pay(p,next.cost,next.recipe)
    p.town.ranks[a.id]=next.rank
  }
  function brew(p,id){
    const [,,cost,recipe]=brews[integer(id,0,brews.length-1)]
    check(!id||!p.town.tonic,'Un élixir est déjà actif.')
    pay(p,cost,recipe)
    if(id)p.town.tonic=id
    else p.pots++
    p.town.brewed++
  }
  const week=d=>G.offset(d,-G.weekday(d))
  const festival={goal:6,minPlayers:2,coins:75,goods:[[6,2],[7,1]]}
  function journal(p,day){
    const quests=new Map(p.quests.map(q=>[q.id,q]))
    const groups=new Set(),domains=new Set(),start=week(day)
    const completed=A.groups.map(()=>0)
    let active=0,complete=0,minutes=0,weekly=0,days=0,japanese=0
    for(const [date,entries] of Object.entries(p.log)){
      if(date>day)continue
      let done=false
      for(const [id,{amount}] of Object.entries(entries)){
        const q=quests.get(+id)
        if(!q||!amount)continue
        if(q.group===1&&q.unit==='min')japanese+=amount
        domains.add(q.group)
        if(date===day&&q.unit==='min')minutes+=amount
        if(amount<q.target)continue
        done=true;completed[q.group]++
        if(date===day){complete++;groups.add(q.group)}
        if(date>=start)weekly++
      }
      if(done){days++;if(date>=start)active++}
    }
    return {completed,days,complete,minutes,groups:groups.size,active,weekly,japanese,domains:domains.size}
  }
  function contracts(p,day){
    const j=journal(p,day),start=week(day)
    const hunts=p.history.filter(h=>h.d>=start&&h.d<=day&&h.win&&Number.isInteger(h.key)&&A.enemies[h.key])
    const daily=hunts.filter(h=>h.d===day)
    // L'index et la date de début sont la clé persistante de chaque prime.
    return [
      ['Premier pas','Terminer une activité',j.complete,1,12,[[0,2]],day],
      ['Double détour','Atteindre un objectif dans deux domaines',j.groups,2,16,[[1,2]],day],
      ['Du temps pour soi','Cumuler 30 minutes d’activités',j.minutes,30,18,[[2,2]],day],
      ['Au rendez-vous','Terminer une activité sur quatre jours distincts',j.active,4,85,[[6,2]],start],
      ['Carnet bien rempli','Terminer quinze activités',j.weekly,15,105,[[7,1]],start],
      ['Sur les traces','Vaincre deux espèces différentes',new Set(daily.map(h=>h.key)).size,2,16,[[4,2]],day],
      ['Pisteur du soir','Remporter trois chasses',daily.length,3,20,[[3,2]],day],
      ['Grand inventaire','Vaincre cinq espèces différentes',new Set(hunts.map(h=>h.key)).size,5,65,[[5,3]],start],
      ['Chasse royale','Vaincre un boss',hunts.filter(h=>A.enemies[h.key].boss).length,1,48,[[6,1]],start]
    ].map(([name,detail,value,max,coins,goods,since],id)=>({
      id,name,detail,value,max,coins,goods,since,weekly:[3,4,7,8].includes(id),hunt:id>=5,
      claimed:p.town.claims[id]===since
    }))
  }
  function claim(p,id,day){
    const list=contracts(p,day)
    const c=list[integer(id,0,list.length-1)]
    check(!c.claimed&&c.value>=c.max,'Ce contrat ne peut pas être encaissé.')
    p.town.claims[id]=c.since
    p.town.contracts++
    grant(p,c.goods)
    p.gold+=c.coins
  }
  const countBosses=p=>A.areas.filter(a=>p.wins[a.boss]).length
  function titles(p,day){
    const j=journal(p,day),s=p.town
    return [
      ['Sans titre','Masquer mon titre',1,1],
      ['En chemin','Jour avec un objectif atteint',j.days,1],
      ['Lève-lune','Jours avec un objectif atteint',j.days,7],
      ['Au fil des saisons','Jours avec un objectif atteint',j.days,30],
      ['Touche-à-tout','Domaines pratiqués',j.domains,5],
      ['Esprit universel','Domaines pratiqués',j.domains,A.groups.length],
      ['Plume de Kyoto','Minutes de japonais',j.japanese,100],
      ['Main de fer','Objets forgés',s.forged,3],
      ['Nez de renard','Préparations alchimiques',s.brewed,5],
      ['Voix du marché','Articles vendus',s.sold,20],
      ['Pilier du bourg','Contrats honorés',s.contracts,10],
      ['Chasseur de l’aube','Espèces vaincues',p.wins.filter(Boolean).length,5],
      ['Brise-rempart','Boss distincts vaincus',countBosses(p),3],
      ['Au-delà des nuages','Boss distincts vaincus',countBosses(p),10],
      ['Couronne astrale','Boss distincts vaincus',countBosses(p),A.areas.length],
      ['Mémoire du monde','Espèces vaincues',p.wins.filter(Boolean).length,A.enemies.length],
      ['Fine lame','Duels remportés',p.duels,3],
      ['Trésor vivant','Trophées de boss en poche',A.areas.filter(a=>p.bag.includes(a.drop)).length,5],
      ['Maître de la trempe','Plans au rang III',Object.values(s.ranks).filter(n=>n===3).length,3],
      ['Interprète d’Aster','Mots de japonais maîtrisés',Object.values(s.words).filter(L.mastered).length,24]
    ]
  }
  const pets=[
    ['Mochi',4,0,'Premier compagnon',()=>true],
    ['Bourgeon',20,0,'Terminer une activité',(p,j)=>j.days>=1],
    ['Myrtille',13,-60,'Valider un contrat',p=>p.town.contracts>=1],
    ['Yuki',14,0,'Trois jours avec un objectif atteint',(p,j)=>j.days>=3],
    ['Kuro',5,0,'Vaincre le Loup d’ombre',p=>p.wins[1]>0],
    ['Nox',7,32,'Vaincre la Noctule givrée',p=>p.wins[3]>0],
    ['Braise',11,0,'Vaincre le Drake pourpre',p=>p.wins[8]>0],
    ['Kitsune',25,0,'Vaincre la Renarde aux neuf queues',p=>p.wins[29]>0],
    ['Lueur',18,-35,'Forger trois objets',p=>p.town.forged>=3],
    ['Écume',22,28,'Terminer dix contrats',p=>p.town.contracts>=10],
    ['Saphir',32,65,'Vaincre dix boss différents',p=>countBosses(p)>=10],
    ['Aurore',31,0,'Vaincre le dernier boss',p=>p.wins[A.areas.at(-1).boss]>0]
  ]
  function companions(p,day){
    const j=journal(p,day)
    return pets.map(([name,sprite,hue,hint,unlock])=>({name,sprite,hue,hint,open:!!unlock(p,j)}))
  }
  // Chaque habitant offre deux lots puis un décor de profil. Les objectifs
  // s'appuient sur les mêmes données que le journal et les combats.
  const stories=[
    ['Le marché flottant',[3,4],[
      ['La première cargaison','Un navire m’attend au port. Aide-moi à libérer un peu de place sur l’étal.',p=>p.town.sold,'Vendre trois articles',3,[[0,2]]],
      ['Faire les comptes','Les chiffres et les bonnes habitudes, ça évite de perdre une caisse en route.',null,null,3,[[2,2]]],
      ['Toutes voiles dehors','Il reste à livrer mes clients. Hana et Kaël connaissent toute la ville.',p=>p.town.contracts,'Terminer cinq contrats',5]
    ]],
    ['Les braises d’Orso',[9,12],[
      ['Les mains à l’œuvre','Avant de toucher au métal, j’aimerais voir ce que tu sais fabriquer ou réparer.',null,null,1,[[2,2],[3,1]]],
      ['La première étincelle','Prends le marteau. Fais sonner l’enclume une première fois.',p=>p.town.forged,'Forger une pièce d’équipement',1,[[4,2]]],
      ['Le sceau de la forge','Personne n’apprend le métier en un jour. Reviens me montrer tes prochaines pièces.',p=>p.town.forged,'Forger trois pièces d’équipement',3]
    ]],
    ['La serre de verre',[5,14],[
      ['Herbier de poche','Observe le monde ou prends un peu de temps pour toi. Il faut les idées claires pour préparer un remède.',null,null,1,[[0,2],[1,1]]],
      ['Le bon dosage','Mes flacons sont prêts. Essaie une première recette à ma table.',p=>p.town.brewed,'Préparer une potion ou un élixir',1,[[5,1],[1,2]]],
      ['Floraison nocturne','Ma fleur de lune demande des soins réguliers. Moi aussi, j’ai dû apprendre la patience.',(_,j)=>j.days,'Atteindre un objectif sur cinq jours distincts',5]
    ]],
    ['Sous les cerisiers',[11,10],[
      ['Un couvert de plus','Ce soir, l’auberge ouvre ses portes aux nouveaux venus. Tu veux bien m’aider à les accueillir ?',p=>p.town.contracts,'Terminer un contrat',1,[[0,2]]],
      ['Lettres du canal','Les voyageurs ont laissé des adresses dans mon registre. Écris un mot ou prends des nouvelles de quelqu’un.',null,null,2,[[1,3]]],
      ['Une table pour tous','La cour sera bientôt pleine. Si tu as le temps, regarde aussi les commandes de Kaël.',p=>p.town.contracts,'Terminer dix contrats',10]
    ]],
    ['Le lac miroir',[2,13],[
      ['Empreintes fraîches','Je retrouve les traces de trois bêtes à la lisière du bois. Apprends à les distinguer.',p=>p.wins.filter(Boolean).length,'Vaincre trois espèces différentes',3,[[3,2]]],
      ['Prendre le sentier','Le col est encore loin. Prends le temps de bouger à ton rythme.',null,null,3,[[4,3]]],
      ['Passage boréal','Au-delà du deuxième gardien, le lac ressemble à un morceau de ciel étoilé.',countBosses,'Vaincre deux boss différents',2]
    ]],
    ['La voûte céleste',[0,1],[
      ['Une page retrouvée','Le vent a dispersé mes notes entre les rayons. Un peu de lecture nous aiderait à en retrouver le sens.',null,null,1,[[1,2]]],
      ['Les rayons oubliés','Les archives parlent de tout. Va explorer quelques domaines à ton tour.',(_,j)=>j.domains,'Pratiquer quatre domaines différents',4,[[5,2]]],
      ['Le registre des astres','Un dernier effort avant d’ouvrir la coupole. Ma collection de textes japonais est à ta disposition.',null,null,8]
    ]],
    ['La lune écarlate',[8,13],[
      ['Observer le rythme','Un duel se gagne aussi par la réflexion. Travaille un peu ta stratégie ou ta technique.',null,null,2,[[3,2]]],
      ['Réflexes de garde','Mon premier maître me faisait parer sous une cascade. Les monstres du val feront l’affaire.',p=>p.skills[3],'Utiliser Parade cinq fois en combat réel',5,[[6,1]]],
      ['La porte rouge','Le sanctuaire est tout en haut du chemin. Reviens après avoir affronté le premier gardien.',p=>+!!p.wins[A.areas[0].boss],'Vaincre le Colosse de mousse',1]
    ]],
    ['La prairie des vents',[6,7],[
      ['De petites pattes','Les familiers se montrent quand tu prends soin de tes propres habitudes.',(_,j)=>j.days,'Atteindre un objectif sur deux jours distincts',2,[[4,2]]],
      ['La mélodie du moulin','Ils adorent la musique et les couleurs. Montre-moi ce que tu aimes créer.',null,null,2,[[0,3]]],
      ['Le grand pré','Il faut un peu de temps pour gagner leur confiance. Passe au camp régulièrement.',(_,j)=>j.days,'Atteindre un objectif sur sept jours distincts',7]
    ]]
  ]
  function story(p,id,day){
    const [banner,domains,steps]=stories[integer(id,0,stories.length-1)]
    const stage=p.town.chapters[id]
    if(stage===steps.length)return {banner,stage,done:true}
    const [name,line,measure,goal,max,goods]=steps[stage]
    const j=journal(p,day)
    const value=measure?measure(p,j):domains.reduce((sum,g)=>sum+j.completed[g],0)
    const detail=goal||'Objectifs atteints en '+domains.map(g=>A.groups[g][0]).join(' ou ')
    return {banner,stage,name,line,detail,max,goods,value,domains:goal?[]:domains}
  }
  function advance(p,a,day){
    const step=story(p,a.id,day)
    check(!step.done&&step.stage===a.stage&&step.value>=step.max,'Cette étape est indisponible.')
    if(step.goods)grant(p,step.goods)
    p.town.chapters[a.id]++
  }
  // Les ensembles mémorisent des identifiants. Une vente ou un duel peut
  // avoir retiré un objet et une correction du journal peut modifier le niveau.
  function setStatus(p,set,level){
    if(set.worn.some(id=>!p.bag.includes(id)))return 'Objet manquant'
    if(level<A.classes[set.job][1]||(level<3&&set.slots.includes(8)))return 'Niveau insuffisant'
    return ''
  }
  function outfit(p,a,day){
    const id=integer(a.id,0,p.town.sets.length-1)
    if(a.type==='saveSet'){
      p.town.sets[id]={worn:[...p.worn],slots:[...p.slots],job:p.job}
      return
    }
    const set=p.town.sets[id]
    check(set)
    const error=setStatus(p,set,G.progress(p,day).lv)
    check(!error,error)
    p.worn=[...set.worn];p.slots=[...set.slots];p.job=set.job
  }
  function trips(p,day){
    const {complete,minutes,groups}=journal(p,day)
    return [
      ['Sous-bois','Terminer une activité',complete,1,[[0,2],[1,1]],0],
      ['Galeries de fer','Cumuler 30 minutes d’activités',minutes,30,[[2,2],[3,1]],2],
      ['Col des brumes','Atteindre un objectif dans deux domaines',groups,2,[[4,2],[5,1]],1],
      ['Ruines dorées','Terminer trois activités',complete,3,[[6,1]],5]
    ]
  }
  function forage(p,a,day){
    check(a.day===day&&p.town.trip?.day!==day,'Une seule sortie par jour.')
    const list=trips(p,day)
    const [,,value,max,goods]=list[integer(a.id,0,list.length-1)]
    check(value>=max,'Objectif de la sortie incomplet.')
    grant(p,goods)
    p.town.trip={day,route:a.id,pet:p.town.pet}
  }
  const handles=key=>['reviewWords','improve','saveSet','useSet','forage','advance','banner','sell','buyback','forge','brew','claim','title','pet'].includes(key)
  function apply(p,a,day){
    check(!p.fight,'Termine ton combat avant cette action.')
    switch(a.type){
      case 'saveSet':case 'useSet':return outfit(p,a,day)
      case 'reviewWords':return L.review(p,a.answers,day)
      case 'forage':return forage(p,a,day)
      case 'advance':return advance(p,a,day)
      case 'banner':
        integer(a.id,0,stories.length)
        check(!a.id||p.town.chapters[a.id-1]===3,'Bannière verrouillée.')
        p.town.banner=a.id
        break
      case 'sell':return sell(p,a,day)
      case 'buyback':return buyback(p)
      case 'forge':return forge(p,a.id)
      case 'improve':return improve(p,a)
      case 'brew':return brew(p,a.id)
      case 'claim':return claim(p,a.id,day)
      case 'title':{
        const list=titles(p,day)
        const [,,value,max]=list[integer(a.id,0,list.length-1)]
        check(value>=max)
        p.town.title=a.id
        break
      }
      case 'pet':
        check(companions(p,day)[integer(a.id,0,pets.length-1)].open)
        p.town.pet=a.id
        break
      default:throw Error('Service inconnu.')
    }
  }
  // Le fichier importé est externe. Ne conserver que les champs attendus.
  function restore(p,data,day){
    if(data===undefined)return
    const t=p.town
    check(Array.isArray(data.stock)&&data.stock.length===materials.length)
    t.stock=data.stock.map(n=>integer(n,0,1e8))
    for(const k of ['sold','forged','brewed','contracts'])t[k]=integer(data[k],0,1e8)
    for(const [id,n] of Object.entries(data.ranks)){
      check(String(+id)===id&&gear[+id]?.[7])
      t.ranks[id]=integer(n,1,3)
    }
    t.words=L.restore(data.words)
    t.tonic=integer(data.tonic,0,brews.length-1)
    t.pet=integer(data.pet,0,pets.length-1)
    t.title=integer(data.title,0,titles(p,day).length-1)
    check(Array.isArray(data.chapters)&&data.chapters.length===stories.length)
    t.chapters=data.chapters.map(n=>integer(n,0,3))
    t.banner=integer(data.banner,0,stories.length)
    check(!t.banner||t.chapters[t.banner-1]===3)
    check(Array.isArray(data.sets)&&data.sets.length===t.sets.length)
    t.sets=data.sets.map(set=>{
      if(!set)return null
      const {job,worn,slots}=set
      check(Array.isArray(worn)&&Array.isArray(slots)&&slots.length===6&&new Set(slots).size===6)
      const equipped=new Set(worn.map(i=>gear[integer(i,0,gear.length-1)][5]))
      check(equipped.size===worn.length&&equipped.has('Arme'))
      return {job:integer(job,0,A.classes.length-1),worn,slots:slots.map(i=>integer(i,0,8))}
    })
    if(data.trip){
      const {day:d,route,pet}=data.trip
      check(typeof d==='string'&&G.offset(d,0)===d)
      t.trip={day:d,route:integer(route,0,trips(p,day).length-1),pet:integer(pet,0,pets.length-1)}
    }
    for(const {id} of contracts(p,day)){
      const d=data.claims[id]
      if(d!==undefined){check(typeof d==='string'&&G.offset(d,0)===d);t.claims[id]=d}
    }
    if(data.sale){
      const {kind,id,qty,total}=data.sale
      article(p,kind,id,day)
      integer(qty,1,kind==='gear'?1:1e8);integer(total,1,1e8)
      check(t.sold>=qty)
      t.sale={kind,id,qty,total}
    }
  }
  return {improvement,setStatus,trips,stories,story,brews,prepare,drops,grant,demand,article,affordable,week,festival,journal,contracts,titles,pets,companions,handles,apply,restore}
})(...(typeof module!=='undefined'?[require('./catalog.js'),require('./core.js'),require('./lexicon.js')]:[Atlas,Game,Lexicon]))
if(typeof module!=='undefined')module.exports=Town
