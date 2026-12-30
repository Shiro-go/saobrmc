'use strict'

// Les indices correspondent aux avatars et aux monstres des sauvegardes.
const Motion=(()=>{
  const names=(typeof module!=='undefined'?require('./world.js'):World).sprites
  const camp=['camp_1','camp_2','camp_3','camp_4']
  const poses=['idle_1','idle_2','block','strike']
  const hero=[...poses,'idle_3','idle_4','hurt','dodge','windup','raise','finish']
  const path=(id,pose)=>'web/art/frames/'+names[id]+'_'+pose+'.png'
  const files=names.flatMap((_,i)=>(i<4?[...hero,...camp]:poses).map(p=>path(i,p)))
  const frame=(id,pose)=>{
    const file=path(id,id>=4&&pose==='dodge'?'block':pose)
    return typeof offlineFrames==='undefined'?file:offlineFrames[file]
  }
  const enabled=()=>typeof requestAnimationFrame==='function'&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const loaded=new Map()
  function preload(id,list){
    for(const pose of list){
      const src=frame(id,pose)
      if(!loaded.has(src)){
        const image=new Image()
        image.src=src
        loaded.set(src,image)
      }
    }
  }
  // Une seule horloge par écran. Au repos, aucune boucle à 60 images/s.
  let timer,raf,last
  function stop(){
    clearTimeout(timer)
    if(raf!=null)cancelAnimationFrame(raf)
    raf=null
  }
  function prepare(b,source){
    stop()
    // Un retour en cours de combat, un rafraîchissement ou un abandon ne rejoue pas le tour.
    const round=b?.playback?.round||0
    const play=b&&last?.source===source&&round>last.round&&enabled()
    last=b?{source,round}:null
    return !!play
  }
  function idle(){
    if(!enabled())return
    const actors=[...document.querySelectorAll('img[data-cycle]')]
    if(!actors.length)return
    const cycles=actors.map(el=>{
      const id=+el.dataset.sprite,atCamp=el.dataset.cycle==='camp'
      preload(id,atCamp?camp:id<4?hero:poses)
      const frames=atCamp?[1,1,1,1,2,2,3,4,4,2,2,4,4,1]:id<4?[1,1,2,2,3,3,2,1,4,4]:[1,1,1,1,2,2]
      return {id,el,poses:frames.map(n=>(atCamp?'camp_':'idle_')+n)}
    })
    let step=0
    function next(){
      for(const {id,el,poses} of cycles){
        const src=frame(id,poses[step%poses.length])
        if(el.getAttribute('src')!==src)el.src=src
      }
      step++
      timer=setTimeout(next,145)
    }
    next()
  }
  function traveler(id){
    return '<img class="wanderer" alt="" data-cycle="camp" data-sprite="'+id+'" src="'+frame(id,'camp_1')+'">'
  }
  function stage(b,me,foe,playing){
    const allies=b.units.map((_,i)=>i).filter(i=>i!==me&&i!==foe)
    const actors=b.units.map((u,i)=>{
      const ally=allies.indexOf(i),right=i===foe
      const hp=playing?b.playback.start[i].hp:u.hp
      const pos=right?78:i===me?(allies.length?34:22):[12,23,10][ally]
      const pose=hp?'idle_1':u.sprite<4?'hurt':'block'
      const classes=['combatant',right?'right':'',right&&u.sprite<4?'mirror':'',ally>=0?'support':'',hp?'':'down']
      return '<div class="'+classes.join(' ')+'" style="--pos:'+pos+'%;--lane:'+(ally<0?0:ally+1)+'" data-actor="'+i+'">'+
        '<img alt="" draggable="false" style="--hue:'+(u.hue||0)+'deg" data-sprite="'+u.sprite+'" '+(hp?'data-cycle="fight"':'')+' src="'+frame(u.sprite,pose)+'">'+
        (u.sprite===2?'<i class="bolt" hidden></i>':'')+
        (playing?'<canvas width="192" height="192"></canvas><b class="hitText"></b>':'')+'</div>'
    })
    return '<div class="fighters" aria-hidden="true">'+actors.join('')+'</div>'
  }
  // Découpage d'un tour déjà calculé. Aucun événement graphique ne modifie les règles.
  function timeline(playback){
    const steps=[]
    for(const action of playback.actions){
      const {actor,move,hits}=action
      const duration=move===4?930:move===8?800:hits.length?625:move===3||move===6?360:550
      steps.push({...action,duration})
      for(const h of hits)if(h.counter){
        steps.push({actor:h.target,move:0,counter:true,hits:[{target:actor,...h.counter}],duration:480})
      }
    }
    const speed=Math.min(1,3700/steps.reduce((n,a)=>n+a.duration,0))
    let ms=0
    for(const step of steps){
      step.start=ms
      step.duration*=speed
      ms+=step.duration
    }
    return steps
  }
  function play(b,caption,update,done){
    const steps=timeline(b.playback)
    const states=b.playback.start.map(s=>({...s,pose:'idle_1'}))
    const units=b.units.map(({sprite},i)=>{
      const el=document.querySelector('[data-actor="'+i+'"]')
      preload(sprite,sprite<4?hero:poses)
      const img=el.querySelector('img')
      const ctx=el.querySelector('canvas').getContext('2d')
      return {el,ctx,sprite,bolt:el.querySelector('.bolt'),label:el.querySelector('b'),dir:el.classList.contains('right')?-1:1,
        pose(name){
          const src=frame(sprite,name)
          if(img.getAttribute('src')!==src)img.src=src
        }}
    })
    const reset=()=>{
      units.forEach(({el,pose,ctx,label,bolt},i)=>{
        if(bolt)bolt.hidden=true
        el.style.translate=''
        el.classList.remove('acting','impact')
        el.classList.toggle('down',!states[i].hp)
        pose(states[i].pose)
        ctx.clearRect(0,0,192,192)
        label.textContent=''
      })
    }
    function begin(s){
      reset()
      const a=units[s.actor],state=states[s.actor]
      a.el.classList.add('acting')
      caption(s)
      if(!s.counter){
        state.sp=s.sp
        if(s.move===3||s.move===6)state.pose=s.move===3?'block':'dodge'
        update(s.actor,state)
      }
      const targets=s.hits.map(h=>units[h.target])
      const target=targets.find(v=>!v.el.classList.contains('support'))||targets[0]
      if(!target)return
      const distance=Math.abs(a.el.offsetLeft-target.el.offsetLeft)
      const reach=a.el.offsetWidth*.38+target.el.offsetWidth*(target.sprite===4?.12:.22)
      s.travel=Math.max(0,distance-reach)
      const center=el=>el.offsetTop+el.offsetHeight*.57
      s.drop=center(target.el)-center(a.el)
    }
    function impact(s){
      if(s.move===9||s.move===5){
        const state=states[s.actor],a=units[s.actor]
        a.label.textContent=s.move===9?'+'+(s.hp-state.hp)+' PV':'Souffle'
        a.label.className='hitText restore'
        state.hp=s.hp;update(s.actor,state)
      }
      for(const h of s.hits){
        const v=units[h.target],state=states[h.target]
        if(!h.dodge){
          state.hp=h.hp
          update(h.target,state)
          if(!h.parry){
            v.pose(v.sprite<4?'hurt':'block')
            v.el.classList.add('impact')
          }
          if(!state.hp)state.pose=v.sprite<4?'hurt':'block'
        }
        v.label.textContent=h.dodge?'Esquive':(h.parry?'Parade ':h.crit?'Critique ':'')+'−'+h.damage
        v.label.className='hitText '+(h.parry||h.dodge?'guarded':h.crit?'critical':'')
      }
    }
    function animate(s,p){
      const a=units[s.actor],m=s.move,heavy=m===4||m===8
      const hitAt=heavy?.51:.41
      const t=(p-hitAt)/(1-hitAt)
      if(t>=0&&!s.impacted){impact(s);s.impacted=true}
      if(!s.hits.length){
        a.pose(m===3?'block':m===6?'dodge':'idle_2')
        if(m===3||m===6)a.el.style.translate=(-a.dir*(m===6?14:3)*Math.min(p*4,1))+'% 0'
        effect(a.ctx,m,p,a.dir,false)
        return
      }
      const ready=p/hitAt
      const reach=t<0?Math.max(0,(ready-.44)/.56)**2:1-ease((t-.4)/.6)
      const lean=t<0?-Math.sin(ready*Math.PI)*a.el.offsetWidth*.085:0
      if(a.bolt){
        const flight=(ready-.53)/.47
        a.bolt.hidden=flight<0||flight>1
        a.bolt.style.translate=Math.round(s.travel*flight*a.dir)+'px '+Math.round(s.drop*flight)+'px'
      }else{
        a.el.style.translate=Math.round((s.travel*reach+lean)*a.dir)+'px '+Math.round(s.drop*reach)+'px'
      }
      const lift=heavy||a.bolt
      const windup=lift&&ready>.25?'raise':'windup'
      const pose=t<0?(a.bolt&&ready>.53?'strike':windup):t<.29?'strike':t<.82?'finish':'idle_1'
      a.pose(a.sprite<4?pose:t<0?'block':t<.55?'strike':'idle_1')
      for(const h of s.hits){
        const v=units[h.target]
        if(t>=0){
          const push=h.dodge?14:h.parry?3:heavy?12:7
          v.el.style.translate=(-v.dir*push*Math.sin(Math.PI*Math.sqrt(t)))+'% 0'
          v.el.classList.toggle('down',!states[h.target].hp&&t>.68)
          v.el.classList.toggle('impact',!h.dodge&&!h.parry&&t<.28)
        }
        effect(v.ctx,m,(t+.12)/1.12,a.dir,h.parry,h.dodge)
      }
    }
    const start=performance.now()
    let index=0
    begin(steps[0])
    function run(now){
      const elapsed=now-start
      while(elapsed>=steps[index].start+steps[index].duration){
        const s=steps[index]
        if(!s.impacted)impact(s)
        if(++index===steps.length){done();return}
        begin(steps[index])
      }
      const s=steps[index]
      animate(s,Math.max(0,(elapsed-s.start)/s.duration))
      raf=requestAnimationFrame(run)
    }
    raf=requestAnimationFrame(run)
  }
  const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
  // Traînées en basse résolution, dans le sens du coup et centrées sur la cible.
  function effect(ctx,m,p,dir,parry,dodge){
    ctx.clearRect(0,0,192,192)
    if(p<0||p>=1)return
    ctx.save()
    ctx.translate(96,96)
    ctx.scale(dir,1)
    const defend=m===3||parry,heal=m===5||m===9,heavy=m===4
    const hue=defend?'#68eaff':heal?'#65ffc1':m===8?'#d582ff':heavy?'#ff9b37':m===1?'#ff6384':'#70d6ff'
    ctx.globalAlpha=Math.min(1,(1-p)*2.1)
    const line=(x,y,x2,y2,c,w)=>{
      ctx.beginPath();ctx.strokeStyle=c;ctx.lineWidth=w;ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke()
    }
    if(defend){
      const x=parry?-32:32
      ctx.beginPath()
      for(const [dx,y] of [[0,-37],[20,-26],[17,10],[0,33],[-17,10],[-20,-26]])ctx.lineTo(x+dx,y)
      ctx.closePath();ctx.fillStyle='#31dfff52';ctx.fill()
      ctx.strokeStyle=hue;ctx.lineWidth=3;ctx.stroke()
    }else if(heal){
      for(let i=0;i<7;i++){
        const x=(i*47)%74-37,y=46-((p*110+37*i)%86)
        line(x-4,y,x+4,y,hue,3);line(x,y-4,x,y+4,hue,3)
      }
    }else if(m===6||dodge||m===2){
      for(let i=-1;i<=1;i++){
        const x=-85+p*95,y=i*12
        line(x,y+5,x+77,y-6,hue,i===0?6:2)
        line(x+22,y+2,x+76,y-6,'white',2)
      }
    }else{
      const n=m===8||m===7?2:1
      for(let k=0;k<n;k++){
        ctx.save()
        ctx.rotate(k?1.64:heavy?-.13:-.38)
        const r=heavy?84:60,tail=ease((p-.32)/.59),tip=ease(p/.38)
        for(const [c,thickness] of [[hue,heavy?24:12],['#fff6d8',heavy?14:7],['#ffffff',5]]){
          ctx.beginPath()
          for(let j=0;j<=96;j++){
            const t=tail+(tip-tail)*j/96
            const width=thickness*Math.sin(Math.PI*j/96)
            const x=r*(-.92+t*.95+Math.sin(t*Math.PI)*.74)
            const y=r*(-.8+1.56*t)
            ctx.moveTo(x-width,y);ctx.lineTo(x+1,y)
          }
          ctx.lineWidth=2;ctx.strokeStyle=c;ctx.stroke()
        }
        ctx.restore()
      }
    }
    if(!heal&&!dodge&&m!==6){
      for(let i=0;i<(heavy?20:11);i++){
        const angle=i*2.4,r=(18+i%4*12)*Math.sqrt(p),x=Math.cos(angle),y=Math.sin(angle)
        const offset=parry?-32:m===3?32:0
        line(offset+x*r,y*r,offset+x*(r+15*(1-p)),y*(r+15*(1-p)),i%2?hue:'white',i%3+1)
      }
    }
    ctx.restore()
  }
  return {files,frame,traveler,stage,idle,prepare,play,timeline,stop}
})()
if(typeof module!=='undefined')module.exports=Motion
