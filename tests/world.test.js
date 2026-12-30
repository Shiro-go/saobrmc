const test=require('node:test')
const eq=require('node:assert/strict')
const World=require('../web/world')
const A=require('../web/catalog')
const F=require('../web/fight')
const G=require('../web/core')
const Motion=require('../web/motion')

test('Quinze paliers cohérents, 90 ennemis, 15 trophées et poses animées',()=>{
  eq.equal(A.areas.length,15)
  eq.equal(A.enemies.length,90)
  eq.equal(new Set(A.enemies.map(m=>m.name)).size,90)
  eq.equal(new Set(A.areas.map(a=>a.drop)).size,15)
  const ids=new Set()
  for(const [floor,area] of A.areas.entries()){
    eq.equal(area.prey.length,5)
    eq.ok(A.gear[area.drop]&&A.gear[area.drop][1]===0)
    const sprites=new Set()
    for(const id of [...area.prey,area.boss]){
      const enemy=F.monster(id)
      eq.equal(F.floorOf(id),floor)
      eq.equal(F.isBoss(id),id===area.boss)
      eq.ok(enemy.max>0&&enemy.attack>0&&enemy.def>0)
      for(const move of World.patterns[enemy.pattern]){
        eq.ok(F.available(enemy,move))
        eq.ok(F.moves[move])
      }
      for(const pose of ['idle_1','idle_2','block','strike','dodge'])
        eq.ok(Motion.files.includes(Motion.frame(enemy.sprite,pose)),enemy.name+' '+pose)
      sprites.add(enemy.sprite)
      ids.add(id)
    }
    eq.equal(sprites.size,6)
    if(floor)eq.ok(F.monster(area.boss).max>F.monster(A.areas[floor-1].boss).max)
  }
  eq.equal(ids.size,90)
})
test('Les anciens identifiants, accès, objets et combats restent valides',()=>{
  const p=G.create('Retour')
  p.stage=2;p.wins=[6,4,1,1,1,1,2,1,0];p.bag=[0,6,7]
  p.history=[{key:4,d:G.day(),win:true,xp:4}]
  const old=structuredClone(p)
  G.upgrade(p)
  eq.deepEqual(p.wins.slice(0,9),old.wins)
  eq.ok(p.wins.slice(9).every(n=>n===0))
  eq.deepEqual(p.history,old.history)
  eq.deepEqual(p.bag,old.bag)
  eq.equal(p.stage,2)
  eq.equal(F.unlocked(p,8),true)
  eq.equal(F.unlocked(p,18),false)
  eq.equal(F.monster(4).name,'Garde oublié')
  eq.equal(A.gear[7][0],'Griffe boréale')
  const after=structuredClone(p)
  eq.deepEqual(G.upgrade(p),after)
  const b=F.encounter([p],7)
  const mob=b.units.at(-1)
  delete mob.pattern
  mob.slots=[0,1,2,3,4,5]
  eq.equal(F.intent(b),0)
  F.resolve(b,[3])
  eq.equal(F.intent(b),1)
  const beaten={...old,wins:old.wins.slice()}
  beaten.wins[8]=1
  eq.equal(G.upgrade(beaten).stage,3)
  eq.ok(F.unlocked(beaten,18))
  const fresh=G.create('Nouvelle')
  fresh.wins[0]=fresh.wins[1]=1
  eq.equal(F.unlocked(fresh,2),false)
})
test('Tous les paliers utilisent les cinq espèces et protègent l’accès au boss en coop',()=>{
  const a=G.create('Aube'),b=G.create('Soir')
  for(const [i,area] of A.areas.entries()){
    a.stage=b.stage=i
    const id=F.destination(a,{zone:i})
    eq.equal(F.areaOf(id),area)
    eq.throws(()=>F.destination(a,{zone:i+1}))
    for(const [j,key] of area.prey.entries()){
      eq.equal(F.hunt([a,b],id,0,()=>j).id,key)
    }
    for(const key of area.prey)a.wins[key]++
    eq.ok(F.unlocked(a,area.boss))
    eq.throws(()=>F.hunt([a,b],area.boss))
    for(const key of area.prey.slice(1))b.wins[key]++
    eq.equal(F.hunt([a,b],id).id,area.prey[0])
    b.wins[area.prey[0]]++
    const boss=F.hunt([a,b],area.boss)
    eq.equal(boss.id,area.boss)
    eq.ok(boss.units[2].max>F.monster(area.boss).max)
  }
})
test('Ascension solo des 15 paliers avec repos, équipement et journal de 60 jours',()=>{
  const day=G.day(),start=G.offset(day,-59),p=G.create('Yuki',start)
  for(const group of [0,2,13,9,6])G.doAction(p,{type:'create',group,name:'Activité '+group,icon:0,unit:'min',target:30,repeat:'daily'},start)
  for(let i=0;i<60;i++)for(let id=6;id<=10;id++)G.doAction(p,{type:'record',id,amount:30},G.offset(start,i))
  G.doAction(p,{type:'job',id:1})
  let now=Date.now()
  const act=a=>F.apply(p,a,day,now,n=>n-1)
  for(const [zone,area] of A.areas.entries()){
    eq.equal(p.stage,zone)
    for(let i=0;i<=area.prey.length;i++){
      const boss=i===area.prey.length
      eq.equal(F.unlocked(p,area.boss),boss)
      if(p.injury||p.fatigue){act({type:'camp'});now+=F.restMs}
      while(p.pots<2)act({type:'potion'})
      act({type:'fight',zone,boss})
      const {id}=p.fight
      eq.equal(p.wins[id],0)
      eq.equal(F.floorOf(id),zone)
      while(!p.fight.end){
        const b=p.fight,[u,m]=b.units,intent=F.intent(b)
        let move=1
        if([2,4,8].includes(intent)&&F.available(u,3))move=3
        else if(u.hp<u.max*.54&&F.available(u,9))move=9
        else if(intent===6||intent===3||u.sp<18)move=5
        else if(m.open>=b.round&&F.available(u,2))move=2
        else if(intent===1&&u.sp<37)move=3
        act({type:'move',id:move})
      }
      eq.ok(p.fight.result.win,A.enemies[id].name)
      eq.equal(p.fight.result.item,boss?area.drop:null)
      eq.equal(p.fight.result.nextFloor,boss&&zone<14?zone+1:undefined)
      act({type:'close'})
      if(boss)act({type:'equip',id:area.drop})
    }
  }
  eq.equal(p.stage,14)
  eq.ok(p.wins.every(n=>n===1))
  eq.equal(p.battleXP,40)
  eq.equal(p.bag.length,16)
  eq.ok(p.worn.includes(A.areas.at(-1).drop))
  eq.throws(()=>act({type:'fight',zone:15}))
})
