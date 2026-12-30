const test=require('node:test')
const eq=require('node:assert/strict')
const A=require('../web/catalog')
const G=require('../web/core')
const T=require('../web/town')
const F=require('../web/fight')
const Motion=require('../web/motion')
const day='2026-12-30'
const create=()=>G.create('Nami',day)
const play=(p,a,d=day)=>F.apply(p,a,d)
const sell=(kind,id,qty,quote)=>({type:'sell',kind,id,qty,quote})
function rejected(p,a){
  const before=structuredClone(p)
  eq.throws(()=>play(p,a))
  eq.deepEqual(p,before)
}

test('Objets protégés, prix de reprise, retrait, dernier rachat et doublons',()=>{
  const p=create()
  p.bag.push(6,20)
  for(const id of [0,6,20,1,-1,'0'])rejected(p,sell('gear',id,1,1))
  rejected(p,{type:'buy',id:6})
  play(p,{type:'buy',id:1})
  play(p,{type:'equip',id:1})
  rejected(p,sell('gear',1,1,37))
  play(p,{type:'unequip',id:1})
  eq.deepEqual(p.worn,[0])
  rejected(p,{type:'unequip',id:0})
  for(const qty of [-1,0,1.1,'1',2])rejected(p,sell('gear',1,qty,37))
  rejected(p,sell('gear',1,1,999))
  play(p,sell('gear',1,1,37))
  eq.equal(p.gold,62)
  eq.deepEqual(p.bag,[0,6,20])
  p.bag.push(1)
  rejected(p,{type:'buyback'})
  p.bag.pop()
  play(p,{type:'buyback'})
  eq.equal(p.gold,25)
  eq.ok(p.bag.includes(1))
  rejected(p,{type:'buyback'})
  play(p,sell('gear',1,1,37))
  play(p,sell('potion',0,2,10))
  eq.equal(p.pots,1)
  play(p,{type:'buyback'})
  eq.equal(p.pots,3)
  eq.ok(!p.bag.includes(1))
  eq.equal(p.town.sold,1)
})

test('Un lot reste rachetable au même prix après la rotation à minuit',()=>{
  const p=create(),id=T.demand(day)
  p.town.stock[id]=12
  const {price}=T.article(p,'stock',id,day)
  eq.ok(price>A.materials[id][1])
  rejected(p,sell('stock',id,13,13*price))
  rejected(p,sell('stock',id,12,12*price-1))
  rejected(p,sell('unknown',id,12,12*price))
  play(p,sell('stock',id,12,price*12))
  eq.equal(p.gold,100+price*12)
  eq.equal(p.town.stock[id],0)
  const tomorrow=G.offset(day,1)
  eq.notEqual(T.demand(tomorrow),id)
  play(p,{type:'buyback'},tomorrow)
  eq.equal(p.gold,100)
  eq.equal(p.town.stock[id],12)
})

test('Les 90 rencontres fournissent les huit matériaux et les neuf plans sont réalisables',()=>{
  const seen=new Set(),recipes=A.gear.filter(g=>g[7])
  eq.equal(recipes.length,9)
  for(const {id} of A.enemies){
    for(const [i,n] of T.drops(id)){
      eq.ok(A.materials[i]&&Number.isInteger(n)&&n>0)
      seen.add(i)
    }
  }
  eq.equal(seen.size,A.materials.length)
  for(const [id,g] of A.gear.entries()){
    if(!g[6])continue
    const p=create(),isRecipe=!!g[7]
    p.gold=1e5
    const action={type:isRecipe?'forge':'buy',id}
    rejected(p,{type:isRecipe?'buy':'forge',id})
    if(isRecipe)rejected(p,action)
    p.town.stock.fill(50)
    if(g[6]>1)rejected(p,action)
    p.stage=g[6]-1
    play(p,action)
    eq.equal(p.gold,1e5-g[1])
    eq.ok(p.bag.includes(id))
    for(const [i,n] of g[7]||[])eq.equal(p.town.stock[i],50-n)
    rejected(p,action)
    play(p,{type:'equip',id})
    eq.equal(G.progress(p,day).values[g[3]],100+g[4])
    rejected(p,sell('gear',id,1,Math.floor(g[1]/2)))
  }
})

test('Alchimie · les élixirs sont réservés au prochain PvE, même après un rechargement',()=>{
  for(const id of [1,2,3]){
    const p=create()
    rejected(p,{type:'brew',id})
    p.town.stock.fill(10)
    play(p,{type:'brew',id})
    rejected(p,{type:'brew',id})
    play(p,{type:'brew',id:0})
    eq.equal(p.pots,4)
    const duel=F.encounter([p,create()],-1)
    eq.equal(duel.units[0].tonic,undefined)
    F.reward(p,duel,0,day)
    eq.equal(p.town.tonic,id)
    play(p,{type:'fight',zone:0})
    const attr=['','def','attack','technique'][id]
    eq.ok(p.fight.units[0][attr]>duel.units[0][attr])
    rejected(p,{type:'brew',id:0})
    rejected(p,sell('potion',0,1,5))
    const reloaded=G.upgrade(JSON.parse(JSON.stringify(p)))
    play(reloaded,{type:'leave'})
    eq.equal(reloaded.town.tonic,0)
    eq.equal(reloaded.town.stock[7],10)
  }
})
test('Les primes du journal sont limitées par jour et par semaine, même après correction',()=>{
  const p=create()
  p.start='2026-12-28'
  p.quests.forEach(q=>q.start=p.start)
  rejected(p,{type:'claim',id:0,date:'2027-01-01'})
  play(p,{type:'record',id:1,amount:20})
  rejected(p,{type:'claim',id:0})
  play(p,{type:'record',id:1,amount:30})
  const xp=G.progress(p,day).realXP
  play(p,{type:'claim',id:0})
  play(p,{type:'claim',id:2})
  eq.equal(G.progress(p,day).realXP,xp)
  eq.equal(p.battleXP,0)
  play(p,{type:'record',id:1,amount:0})
  play(p,{type:'record',id:1,amount:30})
  rejected(p,{type:'claim',id:0})
  rejected(p,{type:'claim',id:1})
  const last='2026-12-31'
  for(let i=0;i<4;i++)for(const q of p.quests)play(p,{type:'record',id:q.id,amount:q.target,date:G.offset(p.start,i)},last)
  for(const id of [0,1,3,4])play(p,{type:'claim',id},last)
  eq.equal(p.town.contracts,6)
  eq.throws(()=>play(p,{type:'claim',id:3},'2027-01-01'))
  eq.equal(T.contracts(p,'2027-01-04')[3].value,0)
  eq.equal(T.contracts(p,'2027-01-04')[3].claimed,false)
})
test('Primes de Kaël · les défaites, doublons et duels ne sont pas des espèces supplémentaires',()=>{
  const p=create()
  p.history=[0,0,'duel'].map(key=>({key,d:day,win:true,xp:2}))
  p.history.push({key:1,d:day,win:false,xp:0})
  rejected(p,{type:'claim',id:5})
  rejected(p,{type:'claim',id:6})
  for(const key of [1,2,9,10])p.history.push({key,d:day,win:true,xp:4})
  for(const id of [5,6,7,8]){
    play(p,{type:'claim',id})
    rejected(p,{type:'claim',id})
  }
})
test('Familiers et titres · prérequis, sauvegardes anciennes et import filtré',()=>{
  const p=create()
  delete p.town
  G.upgrade(p)
  eq.deepEqual(p.town,create().town)
  for(const type of ['title','pet']){
    rejected(p,{type,id:1})
    rejected(p,{type,id:-1})
    rejected(p,{type,id:999})
  }
  play(p,{type:'record',id:1,amount:30})
  play(p,{type:'claim',id:0})
  play(p,{type:'title',id:1})
  play(p,{type:'pet',id:2})
  play(p,sell('potion',0,1,5))
  const copy=create()
  T.restore(copy,{...p.town,x:'ignored'},day)
  eq.deepEqual(copy.town,p.town)
  eq.throws(()=>T.restore(create(),{...p.town,stock:[]},day))
  eq.throws(()=>T.restore(create(),{...p.town,pet:88},day))
  for(const [,id] of T.pets)eq.ok(Motion.files.includes(Motion.frame(id,'idle_1')))
})
test('Les cinq leçons du dojo se jouent pendant le repos et ne touchent jamais au personnage',()=>{
  const p=create()
  p.injury=90;p.fatigue=12;p.restUntil=Date.now()+600000;p.town.tonic=3
  const before=structuredClone(p)
  for(const [i,[name]] of F.lessons.entries()){
    const b=F.training(p,i)
    eq.equal(b.units[0].hp,b.units[0].max)
    eq.equal(b.units[1].name,name)
    eq.equal(b.units[0].tonic,undefined)
    for(const pose of ['idle_1','idle_2','block','strike'])eq.ok(Motion.files.includes(Motion.frame(b.units[1].sprite,pose)))
    while(!b.end){
      const intent=F.intent(b)
      eq.ok(F.available(b.units[1],intent))
      F.resolve(b,[F.available(b.units[0],0)?0:5,intent])
    }
    eq.throws(()=>F.reward(p,b,0))
    eq.deepEqual(p,before)
  }
})

test('Les huit habitants proposent 24 étapes distinctes, sans double récompense ni déblocage anticipé',()=>{
  const p=create()
  for(let id=0;id<8;id++){
    rejected(p,{type:'advance',id,stage:0})
    rejected(p,{type:'banner',id:id+1})
  }
  p.town.contracts=10;p.town.forged=3;p.town.brewed=1;p.town.sold=3
  p.wins.fill(1);p.skills[3]=5
  p.quests=A.groups.map((g,i)=>G.quest({name:g[0],unit:'fois',target:1,group:i,icon:g[1],repeat:'daily'},G.offset(day,-7),i+1))
  for(let i=0;i<8;i++){
    p.log[G.offset(day,-i)]=Object.fromEntries(p.quests.map(q=>[q.id,{amount:1,diff:2,quality:2}]))
  }
  const names=new Set()
  for(let id=0;id<8;id++){
    for(let stage=0;stage<3;stage++){
      const step=T.story(p,id,day)
      names.add(step.name)
      eq.equal(step.stage,stage)
      eq.ok(step.value>=step.max)
      rejected(p,{type:'banner',id:id+1})
      const command={type:'advance',id,stage}
      play(p,command)
      rejected(p,command)
    }
    eq.ok(T.story(p,id,day).done)
    play(p,{type:'banner',id:id+1})
    eq.equal(p.town.banner,id+1)
  }
  eq.equal(names.size,24)
  rejected(p,{type:'banner',id:9})
  play(p,{type:'banner',id:0})
})
test('Les sorties partagent une limite quotidienne entre tous les familiers et toutes les destinations',()=>{
  for(let id=0;id<4;id++){
    const p=create(),a={type:'forage',id,day}
    rejected(p,a)
    for(const q of p.quests.slice(0,3))play(p,{type:'record',id:q.id,amount:q.target})
    rejected(p,{...a,day:G.offset(day,1)})
    play(p,a)
    for(const [i,n] of T.trips(p,day)[id][4])eq.equal(p.town.stock[i],n)
    play(p,{type:'pet',id:1})
    rejected(p,{...a,id:0})
    const next=G.offset(day,1)
    eq.throws(()=>play(p,{...a,day:next},next))
    play(p,{type:'record',id:1,amount:30},next)
    play(p,{type:'forage',day:next,id:0},next)
    eq.deepEqual(p.town.trip,{day:next,route:0,pet:1})
  }
})
test('Les ensembles ne recréent ni les objets vendus ni les techniques ou classes devenues inaccessibles',()=>{
  const p=create()
  p.battleXP=1000
  play(p,{type:'buy',id:1})
  play(p,{type:'equip',id:1})
  play(p,{type:'job',id:2})
  play(p,{type:'slots',slots:[1,2,3,4,5,8]})
  play(p,{type:'saveSet',id:0})
  play(p,{type:'unequip',id:1})
  play(p,{type:'job',id:0})
  play(p,sell('gear',1,1,37))
  rejected(p,{type:'useSet',id:0})
  play(p,{type:'buyback'})
  p.battleXP=0
  rejected(p,{type:'useSet',id:0})
  p.battleXP=1000
  play(p,{type:'useSet',id:0})
  eq.deepEqual(p.worn,[1])
  eq.equal(p.job,2)
  eq.ok(p.slots.includes(8))
  rejected(p,{type:'saveSet',id:3})
  rejected(p,{type:'useSet',id:2})
  const copy=create()
  T.restore(copy,p.town,day)
  eq.deepEqual(copy.town.sets,p.town.sets)
  p.town.sets[0].worn=[0,1]
  eq.throws(()=>T.restore(create(),p.town,day))
})
test('Simulateur · les 90 adversaires sont rejouables après déblocage sans affecter l’expédition',()=>{
  const p=create()
  eq.throws(()=>F.simulation(p,2))
  eq.throws(()=>F.simulation(p,3))
  p.stage=14;p.wins.fill(1)
  p.restUntil=Date.now()+600000;p.injury=240;p.fatigue=50;p.town.tonic=1
  const before=structuredClone(p)
  for(const enemy of A.enemies){
    const b=F.simulation(p,enemy.id)
    eq.ok(b.simulation)
    eq.equal(b.units[0].pots,0)
    eq.equal(b.units[0].hp,b.units[0].max)
    eq.equal(b.units[1].name,enemy.name)
    while(!b.end)F.resolve(b,[F.available(b.units[0],0)?0:5])
    eq.throws(()=>F.reward(p,b,0))
    eq.deepEqual(p,before)
  }
})

test('Forge · neuf plans, trois rangs permanents, coût et paliers contrôlés',()=>{
  const p=create()
  p.gold=1e6
  p.town.stock.fill(500)
  rejected(p,{type:'improve',id:0,rank:1})
  rejected(p,{type:'improve',id:21,rank:1})
  for(const [id,g] of A.gear.entries()){
    if(!g[7])continue
    p.stage=g[6]-1
    play(p,{type:'forge',id})
    eq.equal(G.gearBonus(p,id),g[4])
    for(let rank=1;rank<=3;rank++){
      const cmd={type:'improve',id,rank}
      const step=T.improvement(p,id)
      eq.equal(step.rank,rank)
      p.stage=step.floor-2
      rejected(p,cmd)
      p.stage=step.floor-1
      rejected(p,{...cmd,rank:rank+1})
      const {gold}=p
      p.gold=0
      rejected(p,cmd)
      p.gold=gold
      const stock=[...p.town.stock]
      play(p,cmd)
      eq.equal(p.gold,gold-step.cost)
      eq.equal(G.gearBonus(p,id),step.bonus)
      for(const [item,n] of step.recipe)eq.equal(p.town.stock[item],stock[item]-n)
      rejected(p,cmd)
    }
    rejected(p,{type:'improve',id,rank:4})
    play(p,sell('gear',id,1,Math.floor(g[1]/2)))
    play(p,{type:'buyback'})
    eq.equal(G.gearBonus(p,id),Math.round(g[4]*1.15))
  }
  play(p,{type:'equip',id:21})
  eq.equal(G.progress(p,day).values[0],100+G.gearBonus(p,21))
  const copy=create()
  T.restore(copy,p.town,day)
  eq.deepEqual(p.town.ranks,copy.town.ranks)
  eq.throws(()=>T.restore(create(),{...p.town,ranks:{1:3}},day))
  eq.throws(()=>T.restore(create(),{...p.town,ranks:{21:4}},day))
})

test('Iris · 96 mots, réponses distinctes et révisions espacées, sans XP automatique',()=>{
  const L=require('../web/lexicon')
  const p=create()
  eq.equal(L.words.length,96)
  eq.equal(L.decks.length,8)
  for(const deck of L.decks){
    eq.equal(deck.ids.length,12)
    for(const field of ['text','meaning','reading'])eq.equal(new Set(deck.ids.map(i=>L.words[i][field])).size,12)
  }
  const action={type:'reviewWords',answers:[{id:0,choice:0},{id:1,choice:2}]}
  play(p,action)
  eq.deepEqual(p.town.words[0],{level:1,last:day})
  eq.deepEqual(p.town.words[1],{level:0,last:day})
  play(p,action)
  eq.equal(p.town.words[0].level,1)
  eq.ok(!L.due(p.town.words[0],day))
  eq.ok(L.due(p.town.words[0],G.offset(day,1)))
  for(const i of [1,2,3])play(p,action,G.offset(day,i))
  eq.equal(p.town.words[0].level,2)
  play(p,action,G.offset(day,4))
  eq.ok(L.mastered(p.town.words[0]))
  eq.equal(p.town.words[1].level,0)
  eq.equal(p.gold,100)
  eq.equal(G.progress(p,day).realXP+p.battleXP,0)
  const copy=create()
  T.restore(copy,p.town,day)
  eq.deepEqual(copy.town.words,p.town.words)
  for(const answers of [[],[{id:0,choice:22}],[{id:96,choice:1}],[{id:6,choice:-1}],Array(7).fill({id:3,choice:3}),[{id:4,choice:4},{id:4,choice:4}]]){
    rejected(p,{type:'reviewWords',answers})
  }
  eq.throws(()=>L.restore({97:{level:1,last:day}}))
  eq.throws(()=>L.restore({4:{level:80,last:day}}))
})
