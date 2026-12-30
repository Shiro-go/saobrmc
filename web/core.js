const Game = (A => {
  const {gear,classes,stats,groups}=A
  const days=['lun.','mar.','mer.','jeu.','ven.','sam.','dim.']
  const difficulties=['Triviale','Facile','Normale','Difficile','Très difficile']
  const outcomes=['Tentative','Partiel','Atteint','Dépassé']
  const units=['min','fois','pages','exercices','mots','étapes','L']
  // Même ordre que le catalogue. Le volume passé ne peut réduire le facteur de plus de 18 %.
  const weights=[1,1.12,1.06,.9,1.15,1.12,1.1,1.1,.95,1.12,1.1,1.25,1.08,1.12,1]
  function effort(q,amount){
    return q.unit==='min'?amount:Math.min(1,amount/q.target)*(q.unit==='fois'?12:25)
  }
  function coefficient(g,volume){
    return weights[g]*(1-.18*volume**2/(volume**2+1200**2))
  }
  function activityRate(p,g,d){
    const since=offset(d,-28),byId=new Map(p.quests.filter(q=>q.group===g).map(q=>[q.id,q]))
    let volume=0
    for(const [day,entries] of Object.entries(p.log)){
      if(day<since||day>=d)continue
      for(const [id,entry] of Object.entries(entries)){
        const q=byId.get(+id)
        if(q)volume+=effort(q,entry.amount)
      }
    }
    return coefficient(g,volume)
  }
  const day=(now=Date.now())=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(now)
  const offset=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10)
  const weekday=d=>(new Date(d).getUTCDay()+6)%7
  const due=(q,d)=>d>=q.start&&(!q.until||d<q.until)&&(
    (q.repeat==='once'&&q.start===d)||q.repeat==='daily'||(q.repeat==='weekly'&&weekday(d)===weekday(q.start))||
    (q.repeat==='monthly'&&d.slice(-2)===q.start.slice(-2))||
    (q.repeat==='weekdays'&&weekday(d)<5))
  const requireThat=(valid,msg='Action indisponible')=>{if(!valid)throw Error(msg)}
  const integer=(value,a,b)=>{requireThat(Number.isInteger(value)&&value>=a&&value<=b,'Valeur incorrecte');return value}
  function label(value,max=60){
    requireThat(typeof value==='string' && value.trim().length>0 && value.length<=max,'Nom invalide')
    return value.trim()
  }
  function picture(value){
    if(value===null)return null
    requireThat(typeof value==='string'&&value.length<=100000&&/^data:image\/png;base64,[a-zA-Z0-9+/]+=*$/.test(value),'Portrait invalide.')
    const raw=atob(value.slice(22))
    requireThat(raw.startsWith('\x89PNG\r\n\x1a\n\0\0\0\rIHDR\0\0\0\x80\0\0\0\x80')&&
      raw.slice(-12)==='\0\0\0\0IEND\xaeB\x60\x82'&&raw.includes('IDAT'),'PNG 128 × 128 attendu.')
    return value
  }
  function quest(o,start,id){
    const group=integer(o.group,0,groups.length-1)
    requireThat(units.includes(o.unit)&&['once','daily','weekdays','weekly','monthly'].includes(o.repeat))
    return {id,start,name:label(o.name),group,icon:integer(o.icon,0,15),repeat:o.repeat,
      target:integer(o.target,1,o.unit==='min'?1440:9999),unit:o.unit,
      stat:integer(o.stat??groups[group][2][0],0,6)}
  }
  function townState(){
    return {stock:A.materials.map(()=>0),tonic:0,pet:0,title:0,chapters:Array(8).fill(0),banner:0,
      sets:[null,null,null],trip:null,sale:null,claims:{},ranks:{},words:{},forged:0,sold:0,brewed:0,contracts:0}
  }
  function upgrade(p){
    // L'ancien monde comptait neuf rencontres. Ne pas verrouiller un boss
    // accessible avant la mise à jour ni exiger une seconde victoire finale.
    if(p.wins.length===9){
      p.legacyBosses=A.areas.slice(0,3).filter(a=>p.wins[a.prey[0]]&&p.wins[a.prey[1]]).map(a=>a.boss)
      if(p.wins[8])p.stage=Math.max(p.stage,3)
    }
    while(p.wins.length<A.enemies.length)p.wins.push(0)
    p.town??=townState()
    return p
  }
  function create(name='Aventurier',date=day()){
    const initial=[
      ['Lire un livre',0,'min',30,0],['Étudier le japonais',1,'min',20,2],
      ['Faire une promenade',2,'min',30,3],['Se brosser les dents',3,'fois',2,4],
      ['Ranger son bureau',3,'fois',1,5]
    ]
    return {format:1,name:label(name,18),start:date,avatar:0,job:0,origin:null,
      quests:initial.map(([name,group,unit,target,icon],id)=>quest({name,group,unit,target,icon,repeat:'daily'},date,id+1)),
      next:6,log:{},rest:[],points:Array(8).fill(0),battleXP:0,gold:100,bag:[0],worn:[0],town:townState(),
      slots:[0,1,2,3,4,5],skills:Array(9).fill(0),wins:Array(A.enemies.length).fill(0),duels:0,
      losses:0,classes:Array(11).fill(0),stage:0,injury:0,fatigue:0,pots:3,history:[],fight:null,revision:0}
  }
  function gearBonus(p,id,rank=p.town?.ranks?.[id]||0){
    return Math.round(gear[id][4]*(1+.05*rank))
  }
  function level(xp){
    let lv=1,cost=100
    while(xp>=cost){xp-=cost;cost=Math.round(100+25*(lv++)**1.2)}
    return {lv,cost,xp}
  }
  // Aggregate per domain, not per quest. Splitting a session gives no extra XP.
  function progress(p,today=day()){
    const times=groups.map(()=>[]), training=groups.map(()=>0), practice=stats.map(()=>0)
    const awards={},active=[],quests=new Map(p.quests.map(q=>[q.id,q]))
    const recent=groups.map(()=>[])
    let total=0
    for(const d of Object.keys(p.log).sort()){
      if(d>today)continue
      const batches=new Map()
      for(const [id,entry] of Object.entries(p.log[d])){
        const q=quests.get(+id)
        if(!q||!entry.amount)continue
        const weight=effort(q,entry.amount)
        const factor=[.65,.85,1,1.25,1.5][entry.diff]*[.9,.95,1,1.1][entry.quality]
        if(!batches.has(q.group))batches.set(q.group,[])
        batches.get(q.group).push({q,weight,factor,version:entry.xpVersion})
      }
      if(batches.size)active.push(d)
      for(const [g,list] of batches){
        const since=offset(d,-14)
        const n=times[g].slice(-14).filter(x=>x>=since).length
        const duration=list.reduce((s,a)=>s+a.weight,0)
        const from=offset(d,-28)
        recent[g]=recent[g].filter(x=>x.d>=from)
        const rate=coefficient(g,recent[g].reduce((sum,x)=>sum+x.duration,0))
        recent[g].push({d,duration})
        const base=20*(duration/30)**.7*(1+.6*(1-Math.exp(-n/5)))
        times[g].push(d)
        for(const {q,weight,factor,version} of list){
          const value=base*weight/duration*factor*(version===2?rate:1)
          awards[d+'-'+q.id]=value
          training[g]+=value
          total+=value
          practice[q.stat]+=value*.7
          practice[groups[g][2][1]]+=value*.3
        }
      }
    }
    const realXP=Math.round(total), general=level(realXP+p.battleXP)
    const condition=groups.map((_,g)=>{
      let missed=0,streak=0
      const planned=p.quests.filter(q=>q.group===g)
      if(!planned.length)return 1
      for(let i=30;i>=0;i--){
        const d=offset(today,-i)
        if(!planned.some(q=>due(q,d))||p.rest.includes(d))continue
        if(times[g].includes(d)){missed=Math.max(0,missed-3);streak++}
        else if(i){missed++;streak=0}
      }
      return 1-.1*(1-Math.exp(-missed/5))+Math.min(.05,streak*.01)
    })
    let budget=(general.lv-1)*2
    const allocated=p.points.map(v=>{const a=Math.min(v,budget);budget-=a;return a})
    const values=practice.map((gain,i)=>{
      const bonus=p.worn.reduce((s,j)=>s+(gear[j][3]===i?gearBonus(p,j):0),0)
      const affinity=classes[p.job].slice(2).includes(i)&&p.job?20+Math.floor(Math.sqrt(p.classes[p.job]))*4:0
      let weight=0,effect=0
      training.forEach((v,g)=>{if(groups[g][2].includes(i)){weight+=v;effect+=v*condition[g]}})
      const form=weight?effect/weight:1
      return Math.round((100+gain**.78+(p.origin===i?8:0))*form)+bonus+allocated[i]*6+affinity
    })
    return {...general,realXP,values,training,active,condition,awards,budget,allocated}
  }
  const preview=(p,q,d,today)=>{
    const prev=p.log[d]?.[q.id]
    const copy={...p,log:{...p.log,[d]:{...p.log[d],[q.id]:{amount:q.target,diff:2,quality:2,xpVersion:prev?(prev.xpVersion||1):2}}}}
    return Math.max(0,progress(copy,today).realXP-progress(p,today).realXP)
  }
  function hero(p,today=day()){
    const {lv,values}=progress(p,today)
    const [str,dex,agi,vit,end,per,int,luck]=values.map(v=>100*Math.log1p(v/200))
    const max=Math.round(380+vit*5+lv*18),energy=80+Math.round(end/2)
    return {lv,max,energy,name:p.name,sprite:p.avatar,hp:max,sp:energy,pots:Math.min(2,p.pots),agi,
      attack:Math.round(52+str*1.35+dex*.6+lv*4),def:Math.round(60+end*1.4+vit*.6),
      technique:1+int/400,precision:1+per/150,luck,slots:[...p.slots],skills:[...p.skills]}
  }
  function doAction(p,a,today=day()){
    const d=a.date||today
    requireThat(typeof d==='string'&&d<=(['create','archive','rest'].includes(a.type)?offset(today,365):today)&&d>=offset(today,-6)&&offset(d,0)===d,'Cette date ne peut pas être modifiée')
    const q=p.quests.find(q=>q.id===a.id)
    requireThat(!p.fight,'Termine ton combat avant cette action.')
    switch(a.type){
      case 'create':{
        requireThat(p.quests.length<1500,'Journal complet')
        const added=quest(a,d,p.next)
        if(a.complete===true)requireThat(d<=today&&due(added,d),'Cette quête ne peut pas être validée à cette date.')
        p.quests.push(added);p.next++
        // Une seule transaction. Les règles et les gains sont ceux d'une validation ordinaire.
        if(a.complete===true)return doAction(p,{type:'record',id:added.id,amount:added.target,date:d},today)
        break
      }
      case 'archive':
        requireThat(q&&due(q,d))
        if(p.log[d]?.[q.id])delete p.log[d][q.id]
        q.until=d
        for(const k of Object.keys(p.log))if(k>=d)delete p.log[k][q.id]
        break
      case 'record':{
        requireThat(q&&due(q,d))
        const amount=integer(a.amount,0,q.target)
        p.log[d]??={}
        if(!amount)delete p.log[d][q.id]
        else p.log[d][q.id]={amount,diff:integer(a.diff??2,0,4),quality:integer(a.quality??(amount<q.target?1:2),0,3),
          xpVersion:p.log[d][q.id]?(p.log[d][q.id].xpVersion||1):2}
        break
      }
      case 'rest':p.rest=p.rest.includes(d)?p.rest.filter(x=>x!==d):[...p.rest,d];break
      case 'profile':
        if(a.picture!==undefined){
          p.picture=picture(a.picture)
          p.pictureRev=p.revision+1
        }
        p.name=label(a.name,18);p.avatar=integer(a.avatar,0,3)
        if(p.origin===null && a.origin!=null)p.origin=integer(a.origin,0,6)
        break
      case 'job':
        requireThat(classes[integer(a.id,0,10)][1]<=progress(p,today).lv)
        p.job=a.id;break
      case 'point':
        requireThat(progress(p,today).budget>0);p.points[integer(a.id,0,7)]++;break
      case 'respec':
        requireThat(p.gold>=20&&p.points.some(Boolean))
        p.gold-=20;p.points.fill(0);break
      case 'slots':
        requireThat(Array.isArray(a.slots)&&a.slots.length===6&&new Set(a.slots).size===6)
        p.slots=a.slots.map(i=>integer(i,0,progress(p,today).lv>=3?8:7));break
      case 'buy':{
        const id=integer(a.id,1,gear.length-1),[,price,,,,,floor=1,recipe]=gear[id]
        requireThat(price>0&&!recipe&&p.stage+1>=floor&&!p.bag.includes(id)&&p.gold>=price,'Achat impossible')
        p.gold-=price;p.bag.push(id);break
      }
      case 'potion':requireThat(p.gold>=12);p.gold-=12;p.pots++;break
      case 'unequip':
        requireThat(a.id!==0&&p.worn.includes(a.id))
        p.worn=p.worn.filter(j=>j!==a.id)
        if(gear[a.id][5]==='Arme')p.worn.push(0)
        break
      case 'equip':
        requireThat(p.bag.includes(a.id))
        p.worn=p.worn.filter(j=>gear[j][5]!==gear[a.id][5]).concat(a.id);break
      default:throw Error('Action inconnue')
    }
    const pr=progress(p,today)
    p.points=pr.allocated
    if(pr.lv<classes[p.job][1])p.job=0
    if(pr.lv<3&&p.slots.includes(8))p.slots=[0,1,2,3,4,5]
  }
  return {upgrade,gearBonus,day,offset,weekday,days,difficulties,outcomes,units,due,quest,create,level,progress,preview,activityRate,hero,doAction,requireThat,integer,label,picture}
})(typeof module!=='undefined'?require('./catalog.js'):Atlas)
if(typeof module!=='undefined')module.exports=Game
