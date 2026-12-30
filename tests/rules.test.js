const test=require('node:test')
const eq=require('node:assert/strict')
const A=require('../web/catalog')
const G=require('../web/core')
const F=require('../web/fight')
const start='2026-02-20'
const p=()=>G.create('Testeuse',start)
const log=(s,id,amount,d=start)=>F.apply(s,{type:'record',id,amount,date:d},d)
test('Catalogue et modèles valides',()=>{
  eq.equal(A.catalog.length,240)
  const s=p()
  for(const q of A.catalog)G.doAction(s,{type:'create',...q,repeat:'once'},start)
  eq.equal(s.quests.length,245)
})
test('Ajouter, corriger, retirer des validations et recalculer la régularité',()=>{
  const s=p()
  log(s,1,30);log(s,1,30)
  eq.equal(G.progress(s,start).realXP,20)
  log(s,1,15);eq.ok(G.progress(s,start).realXP<20)
  log(s,1,30,G.offset(start,1))
  eq.ok(G.progress(s,G.offset(start,1)).realXP>G.progress(s,start).realXP+20)
  log(s,1,0);eq.equal(G.progress(s,G.offset(start,1)).realXP,20)
  eq.throws(()=>F.apply(s,{type:'record',date:start,id:1,amount:30},G.offset(start,7)))
  eq.throws(()=>log(s,2,21))
})
test('Quatre jours réguliers et fractionnement sans doublon',()=>{
  function time(q,min){
    G.doAction(q,{type:'create',...A.catalog[0],target:min,repeat:'daily'},start)
    return q.next-1
  }
  const whole=p(), split=p(), steady=p()
  log(whole,time(whole,480),480)
  for(let i=0;i<4;i++)log(split,time(split,120),120)
  const id=time(steady,120)
  for(let i=0;i<4;i++)log(steady,id,120,G.offset(start,i))
  eq.equal(G.progress(whole,start).realXP,G.progress(split,start).realXP)
  eq.equal(G.progress(whole,start).realXP,139)
  eq.equal(G.progress(steady,G.offset(start,3)).realXP,240)
})
test('Repos et condition récupérable',()=>{
  const s=p()
  F.apply(s,{type:'rest',date:start},start)
  eq.equal(G.progress(s,G.offset(start,1)).condition[0],1)
  eq.ok(G.progress(s,G.offset(start,3)).condition[0]<1)
  log(s,1,30,G.offset(start,3));eq.ok(G.progress(s,G.offset(start,3)).condition[0]>=1)
})
test('Attributs, classes, équipements et achats',()=>{
  const s=p()
  eq.throws(()=>F.apply(s,{type:'job',id:1}))
  eq.throws(()=>F.apply(s,{type:'point',id:0}))
  for(let d=0;d<6;d++)log(s,1,30,G.offset(start,d))
  const day=G.offset(start,5)
  F.apply(s,{type:'point',id:0},day);F.apply(s,{type:'job',id:1},day)
  eq.equal(G.progress(s,day).budget,1)
  const u=G.hero(s,day)
  F.apply(s,{type:'buy',id:2},day);F.apply(s,{type:'equip',id:2},day)
  eq.ok(G.hero(s,day).max>u.max);eq.equal(s.gold,40)
  eq.throws(()=>F.apply(s,{type:'buy',id:1},day))
  eq.throws(()=>F.apply(s,{type:'slots',slots:[1,1,1,1,1,1]}))
})
function takeTurn(b,index=0){
  const u=b.units[index],enemy=b.units.at(-1)
  const m=[2,4].includes(F.intent(b))?3:enemy.open>=b.round?2:1
  return F.available(u,m)?m:5
}
function startHunt(s,id){
  const now=Math.max(Date.now(),s.restUntil||0)
  if(s.injury||s.fatigue)F.apply(s,{type:'camp'},G.day(),now)
  F.apply(s,{type:'fight',zone:F.floorOf(id),boss:F.isBoss(id)},G.day(),now+F.restMs,()=>0)
  eq.equal(s.fight.id,id)
}
test('Reprise d’un combat et progression du palier 1',()=>{
  let s=p()
  eq.throws(()=>F.apply(s,{type:'fight',zone:0,boss:true}))
  for(const id of [...A.areas[0].prey,A.areas[0].boss]){
    startHunt(s,id)
    while(!s.fight.end){
      s=JSON.parse(JSON.stringify(s))
      F.apply(s,{type:'move',id:takeTurn(s.fight)})
    }
    eq.ok(s.fight.result.win)
    eq.throws(()=>F.apply(s,{type:'move',id:1}))
    F.apply(s,{type:'close'})
  }
  eq.equal(s.battleXP,40);eq.ok(s.bag.includes(6));eq.equal(s.stage,1)
  eq.ok(F.canEnter(s,3,s.restUntil))
})
test('Boss coop à quatre, un seul objet pour le dernier coup',()=>{
  const all=Array.from({length:4},p)
  for(const s of all)for(const id of A.areas[0].prey)s.wins[id]++
  const b=F.encounter(all,2)
  while(!b.end)F.resolve(b,all.map((_,i)=>takeTurn(b,i)))
  eq.equal(b.victor,'team')
  all.forEach((s,i)=>F.reward(s,b,i))
  eq.equal(all.filter(s=>s.bag.includes(6)).length,1)
  eq.ok(all[b.finisher].bag.includes(6))
  eq.ok(all.every(s=>s.stage===1))
})
test('Duel, parade et protection contre les actions invalides',()=>{
  const b=F.encounter([p(),p()],-1)
  eq.throws(()=>F.resolve(b,[8,0]))
  F.resolve(b,[3,4]);eq.ok(b.units[0].hp>b.units[1].hp)
  while(!b.end)F.resolve(b,b.units.map(u=>u.sp>=12?0:5))
  eq.ok([0,1].includes(b.victor));eq.throws(()=>F.resolve(b,[5,5]))
})
test('Une quête future peut être prévue mais pas validée en avance',()=>{
  const s=p(),d=G.offset(start,5)
  F.apply(s,{...A.catalog[20],type:'create',date:d,repeat:'once'},start)
  eq.ok(!G.due(s.quests.at(-1),start))
  eq.ok(G.due(s.quests.at(-1),d))
  eq.throws(()=>F.apply(s,{type:'record',date:d,id:6,amount:20},start))
  log(s,6,20,d)
  eq.ok(G.progress(s,d).realXP>0)
})
test('Les trois premiers paliers sont franchissables et débloquent la Côte d’Opale',()=>{
  const s=p()
  for(let i=0;i<20;i++)log(s,1,30,G.offset(start,i))
  F.apply(s,{type:'buy',id:2})
  F.apply(s,{type:'equip',id:2})
  F.apply(s,{type:'job',id:1})
  for(const area of A.areas.slice(0,3))for(const id of [...area.prey,area.boss]){
    startHunt(s,id)
    while(!s.fight.end){
      const u=s.fight.units[0]
      F.apply(s,{type:'move',id:u.hp<250&&u.pots?9:takeTurn(s.fight)})
    }
    eq.ok(s.fight.result.win,'Échec sur '+id)
    F.apply(s,{type:'close'})
    if(s.gold>=12)F.apply(s,{type:'potion'})
  }
  eq.equal(s.stage,3)
  eq.ok([6,7,8].every(id=>s.bag.includes(id)))
})
test('Les gains dépendent du domaine, du volume des 28 derniers jours et de la régularité',()=>{
  const s=p()
  G.doAction(s,{type:'create',name:'Aider un voisin',group:11,icon:3,target:30,unit:'min',repeat:'daily'},start)
  eq.equal(G.preview(s,s.quests[0],start,start),20)
  eq.equal(G.preview(s,s.quests.at(-1),start,start),25)
  log(s,6,30)
  eq.equal(G.progress(s,start).realXP,25)
  eq.equal(G.activityRate(s,11,start),1.25)
  eq.equal(G.activityRate(s,0,G.offset(start,1)),1)
  for(let i=1;i<28;i++)log(s,6,30,G.offset(start,i))
  const day=G.offset(start,28),prev=G.progress(s,day).realXP
  const factor=G.activityRate(s,11,day),estimate=G.preview(s,s.quests.at(-1),day,day)
  eq.ok(factor>1.25*.82&&factor<1.25)
  eq.ok(estimate>25)
  log(s,6,30,day)
  eq.equal(G.progress(s,day).realXP-prev,estimate)
  eq.equal(G.activityRate(s,11,G.offset(day,29)),1.25)
})
test('Les anciennes validations conservent leur calcul même après modification',()=>{
  const s=p()
  for(let i=0;i<4;i++){
    const d=G.offset(start,i)
    s.quests[0].target=120
    s.log[d]={1:{amount:120,diff:2,quality:2}}
  }
  const last=G.offset(start,3)
  eq.equal(G.progress(s,last).realXP,242)
  log(s,1,120,last)
  eq.equal(G.progress(s,last).realXP,242)
  eq.equal(s.log[last][1].xpVersion,1)
  log(s,1,120,G.offset(last,1))
  eq.equal(s.log[G.offset(last,1)][1].xpVersion,2)
})
test('Choix du palier, tirage et priorité aux espèces encore à vaincre',()=>{
  const s=p(),a=p()
  eq.throws(()=>F.apply(s,{type:'fight',id:1}))
  for(const zone of [-1,1,2,3,0.5])eq.throws(()=>F.apply(s,{type:'fight',zone}))
  for(const [index,id] of A.areas[0].prey.entries()){
    const hero=p()
    F.apply(hero,{type:'fight',zone:0,id:1-id},start,100,count=>{eq.equal(count,5);return index})
    eq.equal(hero.fight.id,id)
  }
  s.wins[0]=1
  eq.equal(F.hunt([a,s],0,100,()=>0).id,1)
  eq.throws(()=>F.apply(s,{type:'fight',zone:0,boss:true}))
  s.wins[1]=1
  eq.throws(()=>F.apply(s,{type:'fight',zone:0,boss:true}))
  for(const id of A.areas[0].prey)s.wins[id]=1
  eq.equal(F.hunt([s],0,100,()=>0).id,0)
  eq.throws(()=>F.hunt([s,a],2,100))
  F.apply(s,{type:'fight',zone:0,boss:true})
  eq.equal(s.fight.id,2)
})
test('Enchaîner conserve les réserves, le repos bloque le PvE précisément dix minutes',()=>{
  const s=p(),now=123000
  F.apply(s,{type:'fight',zone:0},start,now,()=>0)
  eq.throws(()=>F.apply(s,{type:'continue'},start,now))
  while(!s.fight.end)F.apply(s,{type:'move',id:0},start,now)
  const {hp,sp}=s.fight.units[0]
  eq.ok(s.injury>0&&s.fatigue>0)
  const save=structuredClone(s)
  F.apply(s,{type:'continue'},start,now,()=>0)
  eq.equal(s.fight.id,1)
  eq.equal(s.fight.units[0].hp,hp)
  eq.equal(s.fight.units[0].sp,sp)
  eq.throws(()=>F.apply(s,{type:'camp'},start,now))
  F.apply(save,{type:'camp'},start,now)
  eq.equal(save.restUntil,now+600000)
  eq.equal(save.fight,null)
  eq.equal(save.fatigue+save.injury,0)
  eq.throws(()=>F.apply(save,{type:'camp'},start,now))
  eq.throws(()=>F.apply(save,{type:'fight',zone:0},start,now+599999))
  eq.throws(()=>F.encounter([p(),save],0,now))
  eq.equal(F.encounter([p(),save],-1,now).id,-1)
  log(save,1,30)
  F.apply(save,{type:'fight',zone:0},start,now+600000)
  eq.equal(save.fight.units[0].hp,save.fight.units[0].max)
})
test('Le K.O. impose le repos et ne prend jamais plus de quatre pièces',()=>{
  const s=p(),now=32000
  s.gold=2;s.injury=G.hero(s).max-1
  // La quatrième proie commence par parer. Choisir une attaque pour tester le K.O.
  F.apply(s,{type:'fight',zone:0},start,now,()=>0)
  F.apply(s,{type:'move',id:5},start,now)
  eq.equal(s.fight.result.win,false)
  eq.equal(s.gold,0)
  eq.throws(()=>F.apply(s,{type:'continue'},start,now))
  F.apply(s,{type:'close'},start,now)
  eq.equal(F.resting(s,now),600000)
  eq.throws(()=>F.apply(s,{type:'fight',zone:0},start,now))
})
