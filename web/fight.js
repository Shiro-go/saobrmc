const Fight = ((A,G)=>{
  // Nom, coût, priorité, puissance, description, pictogramme
  const moves=[
    ['Entaille',12,2,1,'Frappe rapide','Sword'],
    ['Brise-garde',18,1,.84,'Expose pendant 2 tours','ShieldOff'],
    ['Estoc',22,0,1.1,'Critique sur cible exposée','Crosshair'],
    ['Parade',8,6,0,'Bloque 80 % et riposte','Shield'],
    ['Coup lourd',36,-1,1.75,'Lent et puissant','Hammer'],
    ['Second souffle',0,4,0,'Récupère 36 END','Wind'],
    ['Esquive',25,5,0,'Évite le coup et se protège','Footprints'],
    ['Feinte',14,3,.8,'Ignore la parade','Swords'],
    ['Percée astrale',42,1,1.65,'Ignore la moitié de la défense','Sparkles'],
    ['Potion',0,7,0,'Soigne 30 % des PV','FlaskRound']
  ]
  function monster(id,size=1){
    const floor=Math.floor(id/3), rank=id%3
    const max=Math.round([460,650,840,800,990,1110,1130,1290,1490][id]*(1+(size-1)*.84))
    return {name:A.areas[floor][rank+2],sprite:[4,5,6,7,8,9,8,10,11][id],
      max,hp:max,sp:100,energy:100,lv:1+id*2,agi:34+rank*5+floor*3,slots:[0,1,2,3,4,5],
      attack:Math.round((77+id*10+rank*6)*(rank===2?1.03:1.12)),def:90+id*15,technique:1,precision:1.2,skills:Array(9).fill(0),pots:0}
  }
  const restMs=10*60*1000
  const resting=(p,now=Date.now())=>Math.max(0,(p.restUntil||0)-now)
  function rest(p,now){
    G.requireThat(!resting(p,now),'Repos déjà en cours.')
    p.restUntil=now+restMs
    p.injury=0;p.fatigue=0
  }
  function unlocked(p,id){
    return Number.isInteger(id)&&id>=0&&id<9&&Math.floor(id/3)<=p.stage&&
      (id%3!==2||p.wins[id]>0||(p.wins[id-1]>0&&p.wins[id-2]>0))
  }
  const canEnter=(p,id,now=Date.now())=>!resting(p,now)&&unlocked(p,id)
  function destination(p,a,now=Date.now()){
    const zone=G.integer(a.zone,0,2)
    const id=zone*3+(a.boss===true?2:0)
    G.requireThat(!resting(p,now),'Repos en cours. Tu peux toujours faire tes activités ou un duel.')
    G.requireThat(unlocked(p,id),'Ce palier ou ce boss est verrouillé.')
    return id
  }
  // Le serveur ne tire la rencontre qu'au départ du groupe, jamais à la création du salon.
  function hunt(players,id,now=Date.now(),roll=()=>Math.floor(Math.random()*2)){
    if(id!==-1&&id%3!==2){
      const base=3*Math.floor(id/3)
      const missing=[0,1].map(rank=>players.filter(p=>!p.wins[base+rank]).length)
      id=base+(missing[0]===missing[1]?roll():Number(missing[1]>missing[0]))
    }
    return encounter(players,id,now)
  }
  function encounter(players,id,now=Date.now()){
    G.requireThat(id===-1?players.length===2:players.every(p=>canEnter(p,id,now)),'Repos en cours ou zone verrouillée.')
    const units=players.map(p=>{
      const u=G.hero(p)
      if(id!==-1){u.hp=Math.max(1,u.max-p.injury);u.sp=Math.max(0,u.energy-p.fatigue)}
      return u
    })
    if(id!==-1)units.push(monster(id,players.length))
    return {id,units,round:1,log:[],end:false,victor:null,finisher:null}
  }
  function intent(b){
    const foe=b.units.at(-1),cycle=b.id%3===2?[1,2,4,5,0,3,4]:[0,1,2,0,4,5]
    const m=cycle[(b.round-1)%cycle.length]
    return foe.sp<moves[m][1]?5:m
  }
  function available(u,m){
    return u.hp>0 && (m===9?u.pots>0:(u.slots.includes(m)||m===5)) && u.sp>=moves[m][1]
  }
  function resolve(b,actions){
    G.requireThat(!b.end)
    const us=b.units,ai=b.id!==-1,last=us.length-1
    const picks=ai?[...actions,intent(b)]:actions
    const queue=[]
    for(const [i,u] of us.entries()){
      if(!u.hp)continue
      const m=picks[i]
      G.requireThat(available(u,m),'Action impossible pour ce tour.')
      queue.push({i,u,m,priority:moves[m][2]})
      u.guard=0
    }
    queue.sort((a,c)=>c.priority-a.priority||c.u.agi-a.u.agi||((a.i+b.round)%us.length)-((c.i+b.round)%us.length))
    // Seules les actions réellement résolues sont publiées, dans l'ordre d'initiative.
    const events=[],playback={round:b.round,start:us.map(({hp,sp,open})=>({hp,sp,open})),actions:[]}
    const hit=(src,dest,value)=>{
      const v=us[dest]
      v.hp=Math.max(0,v.hp-value)
      if(!v.hp)b.finisher=src
    }
    for(const {i,u,m} of queue){
      if(!u.hp)continue
      const targets=us.map((v,j)=>j).filter(j=>us[j].hp>0 && (ai?i===last?j!==last:j===last:i!==j))
      if(!targets.length)break
      const [name,cost,,power]=moves[m]
      u.sp-=cost
      u.used??=[]
      if(m!==9)u.used.push(m)
      let msg=u.name+' · '+name
      if(m===9){u.pots--;u.hp=Math.min(u.max,u.hp+Math.round(.3*u.max))}
      if(m===3||m===6)u.guard=m
      if(m===5)u.sp=Math.min(u.energy,u.sp+36)
      const action={actor:i,move:m,hp:u.hp,sp:u.sp,hits:[]}
      playback.actions.push(action)
      if(power){
        for(const j of targets){
          const v=us[j]
          if(v.guard===6){action.hits.push({target:j,dodge:true});msg+=' · esquivé';continue}
          const crit=m===2&&v.open>=b.round, parry=v.guard===3&&m!==7
          const factor=(crit?1.5*u.precision:1)*(parry?.2:1)*(1+Math.min(.18,Math.sqrt(u.skills[m]||0)/50))
          const dmg=Math.round(u.attack*power*u.technique*300/(300+v.def*(m===8?.5:1))*factor)
          hit(i,j,dmg)
          const impact={target:j,damage:dmg,hp:v.hp,crit,parry}
          action.hits.push(impact)
          msg+=' · '+(crit?'critique ':'')+'−'+dmg+' PV'+(targets.length>1?' ('+v.name+')':'')
          if(m===1&&!parry)v.open=b.round+2
          if(crit)v.open=0
          if(parry&&v.hp){
            const ret=Math.round(v.attack*.47)
            hit(j,i,ret)
            impact.counter={damage:ret,hp:u.hp}
            msg+=' · riposte −'+ret
          }
          if(!u.hp)break
        }
      }
      events.push(msg)
    }
    for(const u of us)u.sp=Math.min(u.energy,u.sp+7)
    b.playback=playback
    b.log=[...events,...b.log].slice(0,8)
    if(!us[last].hp||us.slice(0,-1).every(u=>!u.hp)){
      b.end=true;b.victor=us[last].hp?last:ai?'team':0
    }else if(b.round>=50)b.end=true
    else b.round++
  }
  function reward(p,b,i,date=G.day(),now=Date.now()){
    const win=b.victor==='team'||b.victor===i,duel=b.id===-1,unit=b.units[i]
    const r={win,xp:0,coins:0,item:null}
    if(!duel){
      p.injury=unit.max-unit.hp
      p.fatigue=unit.energy-unit.sp
      if(!unit.hp||(!win&&b.victor!==null))rest(p,now)
    }
    p.pots-=Math.min(2,p.pots)-unit.pots
    for(const m of unit.used||[])p.skills[m]++
    p.classes[p.job]+=(unit.used||[]).length
    if(win){
      const key=duel?'duel':b.id
      const times=p.history.filter(h=>h.d===date&&h.key===key&&h.win).length
      const earned=p.history.filter(h=>h.d===date).reduce((sum,h)=>sum+h.xp,0)
      r.xp=Math.max(0,Math.min(40-earned,Math.floor((duel?6:[4,9,30][b.id%3])/(1+times))))
      p.battleXP+=r.xp
      if(duel)p.duels++
      else{
        const floor=Math.floor(b.id/3)
        p.wins[b.id]++
        r.coins=Math.round([9,17,40][b.id%3]*(1+floor/2)*(1+Math.max(0,unit.luck-40)/200)/Math.sqrt(1+times))
        if(b.id%3===2){
          p.stage=Math.min(2,Math.max(p.stage,floor+1))
          if(b.finisher===i&&!p.bag.includes(6+floor)){
            r.item=6+floor;p.bag.push(r.item)
          }
        }
      }
    }else if(b.victor!==null){
      p.losses++
      if(!duel)r.coins=-Math.min(4,p.gold)
    }
    p.gold+=r.coins
    p.history.unshift({...r,key:duel?'duel':b.id,d:date})
    return r
  }
  function apply(p,a,today=G.day(),now=Date.now(),roll){
    if(a.type==='fight'){
      G.requireThat(!p.fight)
      p.fight=hunt([p],destination(p,a,now),now,roll)
    }else if(a.type==='continue'){
      const b=p.fight
      G.requireThat(b?.end&&b.result?.win&&b.id>=0)
      p.fight=hunt([p],3*Math.floor(b.id/3),now,roll)
    }else if(a.type==='camp'){
      G.requireThat(!p.fight||p.fight.end)
      G.requireThat(p.injury||p.fatigue,'Tes réserves sont déjà pleines.')
      rest(p,now);p.fight=null
    }else if(a.type==='move'||a.type==='leave'){
      const b=p.fight
      G.requireThat(b&&!b.end)
      if(a.type==='leave'){b.end=true;b.victor=1}
      else resolve(b,[a.id])
      if(b.end)b.result=reward(p,b,0,today,now)
    }else if(a.type==='close'){
      G.requireThat(p.fight?.end);p.fight=null
    }else G.doAction(p,a,today)
    p.revision++
    return p
  }
  return {moves,monster,canEnter,unlocked,resting,restMs,destination,hunt,encounter,intent,available,resolve,reward,apply}
})(...(typeof module!=='undefined'?[require('./catalog.js'),require('./core.js')]:[Atlas,Game]))
if(typeof module!=='undefined')module.exports=Fight
