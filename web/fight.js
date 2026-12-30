const Fight = ((A,G,T)=>{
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
  const floorOf=id=>A.enemies[id].floor
  const areaOf=id=>A.areas[floorOf(id)]
  const isBoss=id=>!!A.enemies[id]?.boss
  const countWins=(p,floor)=>A.areas[floor].prey.filter(id=>p.wins[id]>0).length
  function monster(id,size=1){
    const {name,sprite,floor,rank,pattern,hue,boss}=A.enemies[id]
    // Les deux premières espèces et les boss d'origine gardent leurs réserves.
    const extra=Math.max(0,floor-2)
    const common=[460,800,1130][floor]??1130+extra*128
    const elite=[650,990,1290][floor]??1290+extra*136
    const guardian=[840,1110,1490][floor]??1490+extra*178
    const tier=[0,1,.45,.65,.85,2][rank]
    const hp=boss?guardian:Math.round(common+(elite-common)*tier)
    const max=Math.round(hp*(1+(size-1)*.84))
    const lv=1+Math.min(floor,2)*6+extra*2+Math.round(tier*2)
    const agi=Math.round(34+tier*5+Math.min(floor,2)*3+extra*1.6)
    const attack=Math.round((77+Math.min(floor,2)*30+extra*12+tier*16)*(boss?1.03:1.12))
    const def=Math.round(90+Math.min(floor,2)*45+extra*12+tier*15)
    return {name,sprite,hue,pattern,max,hp:max,sp:100,energy:100,lv,agi,attack,def,
      slots:[...new Set([...A.patterns[pattern],5])],technique:1,precision:1.2,skills:Array(9).fill(0),pots:0}
  }
  const restMs=10*60*1000
  const resting=(p,now=Date.now())=>Math.max(0,(p.restUntil||0)-now)
  function rest(p,now){
    G.requireThat(!resting(p,now),'Repos déjà en cours.')
    p.restUntil=now+restMs
    p.injury=0;p.fatigue=0
  }
  function unlocked(p,id){
    if(!Number.isInteger(id)||!A.enemies[id]||floorOf(id)>p.stage)return false
    return !isBoss(id)||p.wins[id]>0||!!p.legacyBosses?.includes(id)||areaOf(id).prey.every(key=>p.wins[key]>0)
  }
  const canEnter=(p,id,now=Date.now())=>!resting(p,now)&&unlocked(p,id)
  function destination(p,a,now=Date.now()){
    const area=A.areas[G.integer(a.zone,0,A.areas.length-1)]
    const id=a.boss===true?area.boss:area.prey[0]
    G.requireThat(!resting(p,now),'Repos en cours. Tu peux toujours faire tes activités ou un duel.')
    G.requireThat(unlocked(p,id),'Ce palier ou ce boss est verrouillé.')
    return id
  }
  // Favorise l'espèce manquante pour le plus de joueurs, puis tire parmi les ex æquo.
  function hunt(players,id,now=Date.now(),roll=n=>Math.floor(Math.random()*n)){
    if(id!==-1&&!isBoss(id)){
      const {prey}=areaOf(id)
      const missing=prey.map(key=>players.filter(p=>!p.wins[key]).length)
      const most=Math.max(...missing)
      const pool=prey.filter((_,i)=>missing[i]===most)
      id=pool.length===1?pool[0]:pool[roll(pool.length)]
    }
    return encounter(players,id,now)
  }
  function encounter(players,id,now=Date.now()){
    G.requireThat(id===-1?players.length===2:players.every(p=>canEnter(p,id,now)),'Repos en cours ou zone verrouillée.')
    const units=players.map(p=>{
      const u=G.hero(p)
      if(id!==-1){
        u.hp=Math.max(1,u.max-p.injury);u.sp=Math.max(0,u.energy-p.fatigue)
        T.prepare(u,p.town.tonic)
      }
      return u
    })
    if(id!==-1)units.push(monster(id,players.length))
    return {id,units,round:1,log:[],end:false,victor:null,finisher:null}
  }
  // Le dojo crée un duel en mémoire. Aucun passage par reward ou par les salons.
  const lessons=[
    ['Orso','Lire une charge','charge','Pare le coup lourd pour riposter.',36,.78],
    ['Kaël','Déjouer une feinte','ruse','Esquive la feinte. Elle traverse la parade.',37,.92],
    ['Lys','Briser un rempart','sentinelle','Utilise Feinte contre la parade ou prépare un Estoc.',38,1],
    ['Rin','Danse des lames','mirage','Garde de l’endurance pour ses ouvertures.',39,1.1],
    ['Rin','Épreuve du crépuscule','eclipse','Surveille ta garde et anticipe ses critiques.',39,1.22]
  ]
  function training(p,id){
    const [name,,pattern,patternTip,sprite,factor]=lessons[G.integer(id,0,lessons.length-1)]
    const b=encounter([p,p],-1)
    b.lesson=id
    const rival=b.units[1]
    Object.assign(rival,{name,sprite,pattern,pots:0,attack:Math.round(rival.attack*factor),
      slots:[...new Set([...A.patterns[pattern],5])]})
    b.units[0].pots=0
    b.log.push(patternTip)
    return b
  }
  function simulation(p,id){
    G.requireThat(unlocked(p,id),'Rencontre verrouillée.')
    const copy={...p,injury:0,fatigue:0,pots:0,restUntil:0,town:{...p.town,tonic:0}}
    return {...encounter([copy],id),simulation:true}
  }
  function intent(b){
    // Les anciens combats gardent leur cycle. Les clients en coop ne reçoivent
    // pas la liste des techniques équipées des autres unités.
    const foe=b.units.at(-1),cycle=A.patterns[foe.pattern]||A.patterns[isBoss(b.id)?'colosse':'traque']
    const m=cycle[(b.round-1)%cycle.length]
    return foe.sp>=moves[m][1]?m:5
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
  const xpLimit=40
  const earnedToday=(p,date)=>p.history.reduce((sum,h)=>sum+(h.d===date?h.xp:0),0)
  function reward(p,b,i,date=G.day(),now=Date.now()){
    G.requireThat(b.lesson===undefined&&!b.simulation)
    const win=b.victor==='team'||b.victor===i,duel=b.id===-1,unit=b.units[i]
    const r={win,xp:0,coins:0,item:null}
    if(!duel){
      if(unit.tonic)p.town.tonic=0
      p.injury=unit.max-unit.hp
      p.fatigue=unit.energy-unit.sp
      if(!unit.hp||(!win&&b.victor!==null))rest(p,now)
    }
    p.pots-=Math.min(2,p.pots)-unit.pots
    for(const m of unit.used||[])p.skills[m]++
    p.classes[p.job]+=(unit.used||[]).length
    if(win){
      const key=duel?'duel':b.id
      const rank=duel?0:A.enemies[b.id].rank
      const times=p.history.filter(h=>h.d===date&&h.key===key&&h.win).length
      const earned=earnedToday(p,date)
      r.xp=Math.max(0,Math.min(xpLimit-earned,Math.floor((duel?6:[4,9,6,7,8,30][rank])/(1+times))))
      p.battleXP+=r.xp
      if(duel)p.duels++
      else{
        const floor=floorOf(b.id),area=A.areas[floor]
        p.wins[b.id]++
        r.loot=T.drops(b.id)
        T.grant(p,r.loot)
        r.coins=Math.round([9,17,12,14,16,40][rank]*(1+floor/2)*(1+Math.max(0,unit.luck-40)/200)/Math.sqrt(1+times))
        if(isBoss(b.id)){
          if(p.stage===floor&&floor<A.areas.length-1)r.nextFloor=++p.stage
          if(b.finisher===i&&!p.bag.includes(area.drop)){
            r.item=area.drop;p.bag.push(r.item)
          }
        }
      }
    }else if(b.victor!==null){
      p.losses++
      if(!duel)r.coins=-Math.min(4,p.gold)
    }
    p.gold+=r.coins
    p.history.unshift({...r,key:duel?'duel':b.id,d:date,rounds:b.round,group:!duel&&b.units.length>2,neutral:b.victor===null})
    return r
  }
  function apply(p,a,today=G.day(),now=Date.now(),roll){
    if(a.type==='fight'){
      G.requireThat(!p.fight)
      p.fight=hunt([p],destination(p,a,now),now,roll)
    }else if(a.type==='continue'){
      const b=p.fight
      G.requireThat(b?.end&&b.result?.win&&b.id>=0)
      p.fight=hunt([p],areaOf(b.id).prey[0],now,roll)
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
    }else if(T.handles(a.type))T.apply(p,a,today)
    else G.doAction(p,a,today)
    p.revision++
    return p
  }
  return {xpLimit,earnedToday,moves,monster,floorOf,areaOf,isBoss,countWins,canEnter,unlocked,resting,restMs,destination,hunt,encounter,lessons,training,simulation,intent,available,resolve,reward,apply}
})(...(typeof module!=='undefined'?[require('./catalog.js'),require('./core.js'),require('./town.js')]:[Atlas,Game,Town]))
if(typeof module!=='undefined')module.exports=Fight
