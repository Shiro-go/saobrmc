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
  eq.ok(Math.abs(G.progress(steady,G.offset(start,3)).realXP-242)<2)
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
test('Reprise d’un combat et progression du palier 1',()=>{
  let s=p()
  eq.throws(()=>F.apply(s,{type:'fight',id:2}))
  for(let id=0;id<3;id++){
    F.apply(s,{type:'camp'});F.apply(s,{type:'fight',id})
    while(!s.fight.end){
      s=JSON.parse(JSON.stringify(s))
      F.apply(s,{type:'move',id:takeTurn(s.fight)})
    }
    eq.ok(s.fight.result.win)
    eq.throws(()=>F.apply(s,{type:'move',id:1}))
    F.apply(s,{type:'close'})
  }
  eq.equal(s.battleXP,40);eq.ok(s.bag.includes(6));eq.equal(s.stage,1)
  eq.ok(F.canEnter(s,3))
})
test('Boss coop à quatre, un seul objet pour le dernier coup',()=>{
  const all=Array.from({length:4},p)
  all.forEach(s=>s.wins[1]++)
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
test('Les trois paliers sont franchissables, le dernier reste accessible',()=>{
  const s=p()
  for(let i=0;i<20;i++)log(s,1,30,G.offset(start,i))
  F.apply(s,{type:'buy',id:2})
  F.apply(s,{type:'equip',id:2})
  F.apply(s,{type:'job',id:1})
  for(let id=0;id<9;id++){
    F.apply(s,{type:'camp'});F.apply(s,{type:'fight',id})
    while(!s.fight.end){
      const u=s.fight.units[0]
      F.apply(s,{type:'move',id:u.hp<250&&u.pots?9:takeTurn(s.fight)})
    }
    eq.ok(s.fight.result.win,'Échec sur '+id)
    F.apply(s,{type:'close'})
    if(s.gold>=12)F.apply(s,{type:'potion'})
  }
  eq.equal(s.stage,2)
  eq.ok([6,7,8].every(id=>s.bag.includes(id)))
})
