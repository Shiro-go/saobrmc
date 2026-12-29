'use strict'
const $=s=>document.querySelector(s)
const {stats,groups,gear,classes,areas,catalog}=Atlas
const G=Game, F=Fight, main=$('#main'), dlg=$('#modal'), topbar=$('#top')
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const ico=(name,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||icons.Star}</svg>`
const art=(n,size=36,sheet='items')=>`<i class="pixel ${sheet}" style="width:${size}px;--x:${n%4*100/3}%;--y:${Math.floor(n/4)*100/3}%"></i>`
const sprite=(n,size=145)=>art(n,size,'heroes')
const money=n=>`<span class="money">${art(12,21)} ${n}</span>`
const button=(key,title,css='',id='',attr='')=>`<button type="button" class="${css}" data-act="${key}" data-id="${id}" ${attr}>${title}</button>`
const iconButton=(key,icon,alt,id='',css='')=>button(key,ico(icon,20),'icon '+css,id,`title="${alt}" aria-label="${alt}"`)
const heading=(icon,title,after='')=>`<div class="row heading">${ico(icon,22)}<h2>${title}</h2><span class="push"></span>${after}</div>`
const option=(v,text,selected)=>`<option value="${v}" ${v==selected?'selected':''}>${esc(text)}</option>`
const choices=(arr,v)=>arr.map((t,i)=>option(i,t,v)).join('')
const field=(name,title,content)=>`<label>${title}<select name="${name}">${content}</select></label>`
const dateText=(d,style='long')=>new Date(d+'T12:00Z').toLocaleDateString('fr-FR',{day:'numeric',month:style,timeZone:'UTC'})
const compact=n=>n.toLocaleString('fr-FR')
const nav=[['home','House','Accueil'],['profile','UserRound','Personnage'],['bag','Backpack','Inventaire'],['world','Map','Monde'],['arena','Swords','Arène']]
const logo=`<svg aria-hidden="true" viewBox="0 0 44 44" width="39" height="39"><path fill="#996bff" d="M22 0 27 9 23 23 19 23 17 9ZM1 9 14 15 21 29 10 23ZM43 9 30 15 23 29 34 23ZM6 24 19 31 22 44 12 32ZM38 24 25 31 22 44 32 32Z"/><path fill="#e1ceff" d="M22 3 24 11 22 30 20 11ZM5 11 15 16 19 24ZM39 11 29 16 25 24Z"/></svg>`
const storeKey='brmc-v1', get=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
let saving=true
function save(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{saving=false}}
const online=document.body.hasAttribute('data-online')
const clockKey=online?'brmc-online-clock':'brmc-clock'
let player=null,pref=get('prefs',{}),timer=null
let view='home',today=G.day(),selected=today,zone=0,pr,unit,flash,room=null,busy=false
let tab='gear',selectedSlots=[],audioCtx
const toasts=$('#toast')
function toast(text){
  toasts.textContent=text;toasts.classList.add('up');clearTimeout(flash)
  flash=setTimeout(()=>toasts.classList.remove('up'),3000)
}
function tick(up=true){
  if(!pref.sound)return
  try{
    audioCtx??=new AudioContext()
    const o=audioCtx.createOscillator(),v=audioCtx.createGain(),t=audioCtx.currentTime
    o.type='triangle';o.frequency.value=up?480:170
    o.frequency.exponentialRampToValueAtTime(up?980:70,t+.105)
    v.gain.setValueAtTime(.085,t);v.gain.exponentialRampToValueAtTime(.001,t+.16)
    o.connect(v);v.connect(audioCtx.destination);o.start();o.stop(t+.17)
  }catch{}
}
function modal(title,body,wide=false){
  dlg.className=wide?'wide':''
  dlg.innerHTML=`<div class="row modalHead"><h2>${title}</h2>${iconButton('dismiss','X','Fermer','','push')}</div>`+body
  if(!dlg.open)dlg.showModal()
  dlg.scrollTop=0
}
function hide(){dlg.close();dlg.innerHTML=''}
function bar(icon,name,amount,max,color,cls=''){
  return `<div class="bar ${cls}" style="--bar:${color}">${icon}<b>${name}</b><div class="track"><i style="width:${Math.min(100,amount/max*100)}%"></i></div><strong>${compact(amount)} <span>/ ${compact(max)}</span></strong></div>`
}
function banner(){
  return `<section class="banner">
    <div class="identity">
      <div class="row heroName"><h1>${esc(player.name)}</h1><span class="level">Niv. ${pr.lv}</span></div>
      <button class="heroClass row" data-act="profile">${ico('Swords',17)} ${classes[player.job][0]} ${ico('ChevronRight',15)}</button>
      <div class="bars">
        ${bar(art(14,21),'PV',unit.max-player.injury,unit.max,'#ff577d')}
        ${bar(ico('Zap',19),'END',unit.energy-player.fatigue,unit.energy,'#45dfbc')}
        ${bar(art(15,21),'XP',pr.xp,pr.cost,'#aa7dff')}
      </div>
    </div>
    <button class="location row" data-act="world">${ico('MapPin',16)} Palier ${player.stage+1}<span>·</span>${areas[player.stage][0]}</button>
  </section>`
}
function attributes(short=false){
  return `<section class="panel attrs">${heading('Sparkles','Caractéristiques',short?iconButton('profile','ChevronRight','Fiche détaillée'): '<span class="pill">'+pr.budget+' pts libres</span>')}
    <div class="statGrid">${stats.map(([name,icon,color,help],i)=>`<button class="stat row" data-act="stat" data-id="${i}" title="${help}"><span style="color:${color}">${ico(icon,18)}</span>${name}<strong class="push">${pr.values[i]}</strong></button>`).join('')}</div>
  </section>`
}
function questRow(q){
  const entry=player.log[selected]?.[q.id],qty=entry?.amount||0,done=qty>=q.target
  const xp=Math.round(pr.awards[selected+'-'+q.id]||0)
  const possible=selected>=G.offset(today,-6)&&selected<=today
  const award=done||qty?xp:possible?G.preview(player,q,selected,today):0
  const unitText=q.unit==='fois'&&q.target===1?'':(qty?qty+' / ':'')+q.target+' '+q.unit
  return `<div class="quest row ${done?'checked':''}">
    <button class="qcontent row" data-act="entry" data-id="${q.id}">
      <span class="tile c${q.icon%6}">${art(q.icon,35)}</span>
      <span class="qtext"><b>${esc(q.name)}</b><small>${groups[q.group][0]}${unitText?' <em>·</em> '+unitText:''}${timer?.id===q.id&&timer.date===selected?' · ⏱':''}</small></span>
    </button>
    <span class="award">${selected>today?'Prévu':'+'+award+' XP'}</span>
    ${button('check',ico('Check',16),'check',q.id,`aria-label="${done?'Annuler':'Valider'} ${esc(q.name)}" aria-pressed="${done}" ${possible?'':'disabled'}`)}
  </div>`
}
function journal(){
  const qs=player.quests.filter(q=>G.due(q,selected)),n=qs.filter(q=>player.log[selected]?.[q.id]?.amount>=q.target).length
  const editable=selected>=G.offset(today,-6)
  const isNow=selected===today
  return `<section class="panel journal">
    ${heading('ScrollText',isNow?'Quêtes du jour':'Quêtes du '+dateText(selected),' <span class="count">'+n+' / '+qs.length+'</span>'+iconButton('calendar','CalendarDays','Calendrier')+(editable?button('add',ico('Plus',17)+' Ajouter','primary') : ''))}
    ${player.rest.includes(selected)?'<div class="notice">Jour de repos · aucune pénalité</div>':''}
    ${qs.length?qs.sort((a,b)=>Number((player.log[selected]?.[a.id]?.amount||0)>=a.target)-Number((player.log[selected]?.[b.id]?.amount||0)>=b.target)).map(questRow).join(''):'<p class="empty">Aucune quête prévue pour ce jour.</p>'}
    <div class="row foot">${button('calendar',ico('History',16)+' Journal','subtle')}${button(isNow?'rest':'today',isNow?ico('Leaf',16)+(player.rest.includes(today)?' Reprendre':' Repos'):'Revenir à aujourd’hui','subtle push')}</div>
  </section>`
}
function explore(){
  const s=player.stage
  return `<section class="explore landscape land${s}">
    <div class="zoneInfo"><div class="kicker">${ico('Compass',16)} PALIER ${s+1}</div>
    <h2>${areas[s][1]}</h2>${button('world','Explorer '+ico('ArrowRight',17),'glass')}</div>
  </section>`
}
function home(){
  return banner()+`<div class="layout">${journal()}<aside>${explore()}${attributes(true)}</aside></div>`
}
function profile(){
  return `<div class="layout profile"><aside>
    <section class="panel character">${heading('UserRound','Personnage',iconButton('edit','Pencil','Modifier le profil'))}
      <div class="center">${sprite(player.avatar,175)}<h2>${esc(player.name)}</h2>
      <p>${classes[player.job][0]} · Niv. ${pr.lv}</p></div>
      ${bar(art(15,21),'XP',pr.xp,pr.cost,'#b482ff')}
      <div class="row bot">${button('jobs','Classes','primary')}${button('techniques','Techniques','secondary')}${button('edit',ico('Pencil'),'secondary','','aria-label="Personnaliser"')}</div>
    </section>
    ${attributes()}
    <section class="panel pad">${heading('Trophy','État du personnage')}
      <p>${pr.realXP} XP d’activités · ${player.battleXP} XP de combat</p>
      <p>Attaque ${unit.attack} · Défense ${unit.def} · ${unit.max} PV</p>
      <p>${player.wins.reduce((a,b)=>a+b)} victoires PvE · ${player.duels} duels gagnés</p>
      ${player.points.some(Boolean)?button('respec','Redistribuer · 20 pièces','secondary'):''}
    </section></aside>
    <section class="panel master">${heading('BookOpen','Maîtrises',button('kana','Réviser les kana','secondary'))}
    ${groups.map(([name,icon],i)=>`<div class="entry row">${art(icon,33)}<div class="expand"><b>${name}</b><small>${Math.round(pr.training[i])} XP · Condition ${Math.round(pr.condition[i]*100)} %</small></div><span class="pill">Niv. ${G.level(Math.round(pr.training[i])).lv}</span></div>`).join('')}</section>
  </div>`
}
function inventory(){
  return `<div class="pageTitle row"><h1>Inventaire</h1>${money(player.gold)}</div>
  <div class="layout"><section class="panel">
  <div class="tabs row">${button('gear','Sac','secondary '+(tab==='gear'?'active':''))}${button('shop',ico('Store')+' Marchand','secondary '+(tab==='shop'?'active':''))}</div>
  ${gear.map(([name,cost,icon,attr,bonus,slot],id)=>{
    const equipped=player.worn.includes(id)
    if(tab==='gear'?!player.bag.includes(id):(!cost||player.bag.includes(id)))return ''
    return `<div class="entry row">${art(icon,42)}<div class="expand"><b>${name}</b><small>${slot} · +${bonus} ${stats[attr][0]}</small></div>
    ${tab==='shop'?button('buy',money(cost),'secondary',id,player.gold<cost?'disabled':''):equipped?'<span class="pill">Équipé</span>':button('equip','Équiper','secondary',id)}</div>`
  }).join('')}
  <div class="entry row">${art(9,42)}<div class="expand"><b>Potion de soin × ${player.pots}</b><small>Restaure 30 % des PV pendant le combat</small></div>
  ${tab==='shop'?button('potion',money(12),'secondary','',player.gold<12?'disabled':''):''}</div></section>
  <aside><section class="panel character center">${sprite(player.avatar,165)}<h2>${esc(player.name)}</h2><p>${player.worn.map(i=>gear[i][0]).join(' · ')}</p></section>${attributes(true)}</aside></div>`
}
function world(){
  return `<div class="pageTitle row"><h1>Monde</h1>${button('camp',ico('Tent')+' Se reposer','secondary')}</div>
    <div class="floors">${areas.map(([name,place],i)=>`<button data-act="zone" data-id="${i}" class="landscape area land${i} ${zone===i?'current':''}" ${i>player.stage?'disabled':''}>
      <span class="kicker">${ico(player.stage>=i?'MapPin':'Lock',15)} PALIER ${i+1}</span><b>${name}</b></button>`).join('')}</div>
    <div class="row sectionTitle"><h2>${areas[zone][1]}</h2><span class="hint push">${unit.max-player.injury} / ${unit.max} PV</span></div>
    <div class="floors">${[0,1,2].map(rank=>{
      const id=zone*3+rank,e=F.monster(id),ok=F.canEnter(player,id)
      return `<section class="panel monster center ${ok?'':'locked'}">
        <span class="pill">${['Commun','Élite','Boss'][rank]} · Niv. ${e.lv}</span>
        ${sprite(e.sprite,152)}
        <h2>${e.name}</h2>
        <p>${e.max} PV · ${player.wins[id]} victoire(s)</p>
        ${ok?button('fight',ico('Swords')+' Combattre','primary',id):'<span class="hint">Bats '+areas[zone][rank+1]+' pour débloquer</span>'}
        ${ok&&online?button('cooperate','En groupe','secondary',id):''}
      </section>`
    }).join('')}</div>
    <div class="row bot">${button('bag',ico('Backpack')+' Inventaire','secondary')}${button('techniques','Préparer mes techniques','secondary')}${button('bossInfo',ico('Info')+' Règles des paliers','subtle')}</div>`
}
let hot=null,seat=0,hiddenMove=null,curtain=false
function wager(){
  if(room.id!==-1||room.names.length<2)return ''
  if(!room.pool.every(a=>a.length))return '<p>Duel amical. Pour jouer avec enjeu, chacun doit avoir un objet du marchand non équipé que l’autre ne possède pas.</p>'
  return `<div class="stake"><b>Enjeu facultatif</b><p>Le perdant cède au gagnant un objet tiré au sort dans sa liste, y compris en cas d’abandon ou de dépassement du délai.</p>
    ${room.pool.map((list,i)=>'<p>'+esc(room.names[i])+' · '+list.map(j=>gear[j][0]).join(', ')+(room.agree[i]?' ✓':'')+'</p>').join('')}
    ${button('consent',room.agree[room.me]?'Retirer mon accord':'Accepter cet enjeu','secondary')}</div>`
}
function arena(){
  if(room&&!room.fight)return `<section class="panel center lobby"><h2>${room.id<0?'Duel entre amis':'Groupe · '+F.monster(room.id).name}</h2>
    <p>Code à partager</p><h1>${room.code}</h1>
    <p>${room.names.map(esc).join(' · ')}</p>
    ${wager()}
    ${room.me===0&&room.names.length>1?button('launch',room.agree.every(Boolean)?'Jouer avec enjeu':'Commencer','primary','',room.agree.some(Boolean)&&!room.agree.every(Boolean)?'disabled':''):'<p>En attente des autres joueurs…</p>'}
    ${button('exit','Quitter le salon','secondary')}</section>`
  return `<div class="pageTitle row"><h1>Arène</h1></div>
    <div class="versus landscape land1"><div>${sprite(player.avatar,175)}${sprite(10,175)}</div></div>
    <div class="floors duels"><section class="panel pad">${heading('Swords','Duel local')}
      <p>Deux joueurs sur cet appareil. Chacun choisit sa technique en secret à tour de rôle. Les deux combattants ont tes stats.</p>
      ${button('localduel','Défier un ami','primary')}</section>
      <section class="panel pad">${heading('Users','Jeu en ligne')}
      ${online?`<p>Duels amicaux et groupes de deux à quatre joueurs. Pour la coopération, ouvre le Monde et sélectionne « En groupe ».</p>
        <div class="row bot">${button('duel','Créer un duel','primary')}${button('join','Rejoindre','secondary')}</div>`:
      `<p>Le mode en ligne nécessite le serveur inclus dans les sources. Ouvre l’adresse de ton hôte pour rejoindre une partie. Ta sauvegarde solo reste ici.</p>${button('onlineHelp','Comment jouer en ligne ?','secondary')}`}
      </section></div>`
}
function combat(b){
  const me=hot?seat:(room?.me??0),foe=b.id===-1?1-me:b.units.length-1
  const u=b.units[me],enemy=b.units[foe], r=room?room.result:b.result
  const name=v=>esc(v.name)
  const hud=v=>`<div class="hud"><b>${name(v)}</b><small>Niv. ${v.lv}${v.open>=b.round?' · Garde brisée':''}</small>
    ${bar(art(14,17),'PV',v.hp,v.max,'#ff577d')}${bar(ico('Zap',16),'END',v.sp,v.energy,'#45dfbc')}</div>`
  if(curtain)return `<section class="panel center lobby">${sprite(u.sprite)}<h2>À toi, ${name(u)}</h2><p>Passez l’appareil au prochain joueur.</p>${button('reveal','Choisir mon action','primary')}</section>`
  const waiting=room?.picked||u.hp===0
  const result=b.victor===null?'Égalité':hot?name(b.units[b.victor])+' gagne !':r?.win?'Victoire !':'Défaite'
  const ally=b.units.slice(0,-1).filter((_,j)=>j!==me)
  return `<section class="battle">
    <div class="row pageTitle"><h2>Tour ${b.round} <span class="hint">· ${b.id===-1?room?.agree.every(Boolean)?'Duel avec enjeu':'Duel amical':areas[Math.floor(b.id/3)][1]}</span></h2>
    ${room&&!b.end?'<b id="deadline"></b>':''}${b.end?'':button('retreat','Abandonner','secondary')}</div>
    <div class="duelScene landscape land${b.id===-1?1:Math.floor(b.id/3)}">
      <div class="row fighter">${hud(u)}${hud(enemy)}</div>
      <div class="fighters row ${b.id===-1?'duel':''}">${sprite(u.sprite,160)}${sprite(enemy.sprite,160)}</div>
    </div>
    ${ally.length&&b.id!==-1?'<p>Alliés · '+ally.map(a=>name(a)+' '+a.hp+' PV').join(' · ')+'</p>':''}
    ${b.end?`<section class="panel end center"><h1>${result}</h1>${r?`<p>+${r.xp} XP · ${r.coins} pièces ${r.item!=null?' · Objet obtenu : '+gear[r.item][0]:r.lost!=null?' · Objet perdu : '+gear[r.lost][0]:''}</p>`:''}
      ${button('close',b.id===-1?'Retour à l’arène':'Retour au monde','primary')}</section>`:
      `<div class="row sectionTitle"><h2>${waiting?'En attente…':'Ton action'}</h2>
      ${b.id>=0?'<span class="pill">Intention · '+F.moves[F.intent(b)][0]+'</span>':''}</div>
      <div class="moves">${[...new Set([...u.slots,5,9])].map(id=>{
        const [title,cost,,,desc,icon]=F.moves[id]
        return button('move',ico(icon,22)+`<span><b>${title}</b><small>${desc}</small></span><strong class="push">${id===9?'×'+u.pots:cost+' END'}</strong>`,
          'move',id,waiting||!F.available(u,id)?'disabled':'')
      }).join('')}</div>`}
    <div class="history">${b.log.map(s=>'<div>'+esc(s)+'</div>').join('')}</div>
  </section>`
}
function render(){
  if(!player)return
  document.body.classList.toggle('light',!!pref.light)
  const fight=hot||room?.fight||player.fight
  pr=G.progress(player,today);unit=G.hero(player)
  topbar.innerHTML=`<div class="shell row">
    <button class="brand row" data-act="home">${logo}<span>SAO <i>/</i> <b>BRMC</b></span></button>
    <nav>${nav.map(([key,icon,title])=>button(key,ico(icon,19)+title,view===key?'current':'')).join('')}</nav>
    <div class="tools row">${button('bag',money(player.gold),'balance','','aria-label="Inventaire et monnaie"')}
    ${iconButton('sound',pref.sound?'Volume2':'VolumeX',pref.sound?'Couper le son':'Activer le son')}${iconButton('settings','Settings','Paramètres')}</div>
    </div>`
  main.innerHTML=(!saving?'<div class="notice">Stockage indisponible. Exporte ta sauvegarde avant de quitter.</div>':'')+
    (fight?combat(fight):room?arena():({home,profile,bag:inventory,world,arena})[view]())
  refreshTime()
}
function navigate(key){
  if(player.fight||room||hot){toast('Termine ou quitte la rencontre en cours.');return}
  view=key;if(key==='world')zone=player.stage
  if(key==='home')selected=today
  hide();render();window.scrollTo(0,0)
}
function add(){
  modal('Ajouter une quête',`<div class="row search">${ico('Search')}<input id="filter" placeholder="Rechercher une activité…" aria-label="Rechercher"></div>
    <div class="row bot"><select id="group" aria-label="Domaine"><option value="">Tous les domaines</option>${choices(groups.map(g=>g[0]),-1)}</select>
    ${button('custom','Créer '+ico('Plus'),'primary')}</div>
    <div class="list" id="results"></div>`)
  const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('’',"'")
  const filter=()=>{
    const g=$('#group').value,t=normalize($('#filter').value)
    $('#results').innerHTML=catalog.map((q,id)=>(g===''||q.group==g)&&normalize(q.name+' '+groups[q.group][0]).includes(t)?
      button('choose',art(q.icon,29)+`<span>${q.name}</span><small class="push">${groups[q.group][0]}</small>`,'item row',id):'').join('')||'<p>Aucun résultat. Crée ta propre quête.</p>'
  }
  $('#group').onchange=filter;$('#filter').oninput=filter;filter()
}
function newQuest(q){
  const g=q?.group??Number($('#group').value)
  const name=q?.name||$('#filter').value
  modal('Nouvelle quête',`<form id="new"><label>Nom<input name="name" maxlength="60" required value="${esc(name)}" placeholder="Nom de l’activité"></label>
    ${field('group','Domaine',choices(groups.map(v=>v[0]),g))}
    <div class="fields"><label>Objectif<input name="target" type="number" min="1" max="9999" value="${q?.target||1}" required></label>
    ${field('unit','Unité',G.units.map(v=>option(v,v,q?.unit||'fois')).join(''))}</div>
    ${field('repeat','Fréquence',['Une seule fois','Tous les jours','Du lundi au vendredi','Chaque semaine','Chaque mois'].map((l,i)=>option(['once','daily','weekdays','weekly','monthly'][i],l,'once')).join(''))}
    ${field('stat','Caractéristique principale',choices(stats.slice(0,7).map(v=>v[0]),groups[g][2][0]))}
    <button class="primary">Ajouter au journal du ${dateText(selected)}</button></form>`)
  const f=$('#new').elements
  f.group.onchange=()=>{f.stat.value=groups[f.group.value][2][0]}
}
function record(q){
  if(selected>today)return modal(esc(q.name),'<p>Prévue le '+dateText(selected)+' · '+q.target+' '+q.unit+'</p>'+button('archive','Retirer cette quête','secondary',q.id))
  const done=player.log[selected]?.[q.id]
  if(selected<G.offset(today,-6))return modal(esc(q.name),`<p>${done?.amount||0} / ${q.target} ${q.unit} · Lecture seule</p>`)
  const elapsed=timer?.id===q.id&&timer.date===selected?timer:null
  const time=q.unit==='min'&&selected===today
  modal(esc(q.name),`<form id="record" data-id="${q.id}">
    <label>Progression sur ${q.target} ${q.unit}<input required type="number" min="0" max="${q.target}" name="amount" value="${done?.amount??q.target}"></label>
    ${time?button('timer',ico(elapsed?'Pause':'Timer')+(elapsed?'<span id="clock"></span> · Arrêter et reporter':'Démarrer le chrono'),'secondary',q.id):''}
    ${field('diff','Difficulté ressentie',choices(G.difficulties,done?.diff??2))}
    ${field('quality','Résultat',choices(G.outcomes,done?.quality??2))}
    ${q.group===1?button('kana',art(2,24)+' Réviser les kana','secondary'):''}
    <div class="row bot">${iconButton('archive','Trash2','Retirer la quête',q.id)}<button class="primary push">Enregistrer</button></div>
    </form>`)
  $('#record').elements.amount.oninput=e=>{$('#record').elements.quality.value=+e.target.value<q.target?1:2}
  refreshTime()
}
function calendar(){
  const dates=Array.from({length:28},(_,i)=>G.offset(today,i-27))
  modal('Journal d’activités',`<div class="row bot"><label>Consulter une date<input type="date" id="date" min="2000-01-01" max="${G.offset(today,365)}" value="${selected}"></label>${button('today','Aujourd’hui','secondary')}</div>
    <p>${dateText(dates[0])} — ${dateText(today)} · Activité des 28 derniers jours</p>
    <div class="dates">${dates.map(d=>button('date',G.days[G.weekday(d)]+`<b>${+d.slice(-2)}</b>`,'day '+(selected===d?'active ':'')+(pr.active.includes(d)?'logged':''),d)).join('')}</div>
    <p>Choisis une date future pour planifier une quête. Les points indiquent les jours actifs. Les sept derniers jours sont modifiables.</p>`)
  $('#date').onchange=e=>{if(e.target.value&&e.target.value<=G.offset(today,365))showDay(e.target.value)}
}
function showDay(d){selected=d;hide();view='home';render()}
function appearance(){
  modal('Personnalisation',`<form id="appearance"><label>Pseudo<input name="name" required maxlength="18" value="${esc(player.name)}"></label>
    <div class="avatars">${[0,1,2,3].map(i=>`<label><input type="radio" name="avatar" value="${i}" ${player.avatar===i?'checked':''}>${sprite(i,90)}</label>`).join('')}</div>
    ${player.origin==null?field('origin','Affinité de départ · +8 permanents','<option value="">Choisir plus tard</option>'+choices(stats.slice(0,7).map(s=>s[0]),-1)):''}
    <button class="primary">Enregistrer</button></form>`)
}
function techniques(){
  modal('Techniques · '+selectedSlots.length+' / 6',`<div class="list">${F.moves.slice(0,9).map(([name,cost,,,desc,icon],i)=>
    button('slot',ico(icon)+`<span>${name}<small>${desc} · ${cost} END · ${player.skills[i]} utilisations</small></span><b class="push">${i===8&&pr.lv<3?'Niv. 3':selectedSlots.includes(i)?ico('Check'):ico('Plus')}</b>`,
      'item row '+(selectedSlots.includes(i)?'picked':''),i,i===8&&pr.lv<3?'disabled':'')).join('')}</div>
    <p>Second souffle reste disponible même sans l’équiper.</p>
    ${button('saveSlots','Enregistrer','primary full','',selectedSlots.length===6?'':'disabled')}`)
}
function settings(){
  modal('Paramètres',`<div class="settings">
    ${button('theme',ico(pref.light?'Moon':'Sun')+(pref.light?'Thème sombre':'Thème clair'),'item')}
    ${button('edit',ico('UserRoundPen')+'Personnaliser mon personnage','item')}
    ${button('export',ico('Download')+'Exporter ma sauvegarde','item')}
    ${!online?'<label class="item">'+ico('Upload')+'Importer une sauvegarde locale<input type="file" id="import" accept=".json" hidden></label>':''}
    ${online?button('disconnect',ico('LogOut')+'Se déconnecter','item'):''}
    ${button('help',ico('CircleHelp')+'Guide de jeu','item')}
    <p>${online?'Compte en ligne · sauvegarde serveur':'Partie locale · sauvegardée sur ce navigateur'}<br>Journées en heure de Paris.</p></div>`)
  if($('#import'))$('#import').onchange=restore
}
function refreshTime(){
  if($('#clock')&&timer){
    const t=Math.floor((Date.now()-timer.since)/1000)
    $('#clock').textContent=Math.floor(t/60)+' min '+t%60+' s'
  }
  if($('#deadline')&&room)$('#deadline').textContent=Math.max(0,Math.ceil((room.until-Date.now())/1000))+' s'
}
// Série de révision volontaire. Le temps réellement étudié reste déclaré dans le journal.
const hira=[...'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん']
const syllables='a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa wo n'.split(' ')
let series
function shuffled(arr){
  const copy=arr.slice()
  for(let i=copy.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[copy[j],copy[i]]=[copy[i],copy[j]]
  }
  return copy
}
function kana(kata=false){
  series={kata,remaining:shuffled(hira.map((_,i)=>i)).slice(0,5),score:0,review:[]}
  nextKana()
}
function nextKana(){
  if(!series.remaining.length){
    return modal('Bilan · '+series.score+' / 5','<p>'+ (series.review.length?'À revoir · '+series.review.join(' · '):'Les cinq lectures sont correctes !')+'</p>'+
      '<div class="row bot">'+button('kana','Hiragana','secondary')+button('katakana','Katakana','primary')+'</div><p>Pense à noter ton temps de pratique dans le journal.</p>')
  }
  const i=series.remaining.at(-1)
  series.symbol=String.fromCodePoint(hira[i].codePointAt(0)+(series.kata?96:0))
  const options=shuffled([i,...shuffled(hira.map((_,k)=>k).filter(k=>k!==i)).slice(0,3)])
  modal((series.kata?'Katakana':'Hiragana')+' · '+(6-series.remaining.length)+' / 5',
    '<div class="center" lang="ja" style="font-size:72px">'+series.symbol+'</div><div class="fields">'+
    options.map(x=>button('syllable',syllables[x],'secondary',x)).join('')+'</div><p>'+esc(series.feedback||'Sélectionne la lecture du caractère.')+'</p>'+
    button(series.kata?'kana':'katakana',series.kata?'Passer aux hiragana':'Passer aux katakana','subtle'))
}
function answerKana(id){
  const right=series.remaining.pop()
  const correct=right===id
  if(correct)series.score++
  const pair=series.symbol+' → '+syllables[right]
  if(!correct)series.review.push(pair)
  series.feedback=(correct?'Correct · ':'Réponse précédente · ')+pair
  tick(correct);nextKana()
}
function download(){
  const url=URL.createObjectURL(new Blob([JSON.stringify(player)],{type:'application/json'}))
  const a=document.createElement('a');a.href=url;a.download='BRMC-'+today+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
async function restore(e){
  try{
    const file=e.target.files[0]
    if(!file)return
    if(file.size>5000000)throw Error()
    const p=JSON.parse(await file.text())
    G.requireThat(p.format===1&&p.fight===null&&Array.isArray(p.quests)&&Array.isArray(p.history))
    const clean=G.create(p.name)
    clean.quests=[]
    for(const k of ['start','next','log','rest','wins','duels','losses','history','points','origin','avatar','job','gold','bag','worn','slots','skills','classes','stage','injury','fatigue','pots','battleXP','revision'])clean[k]=p[k]
    const dateOk=d=>typeof d==='string'&&G.offset(d,0)===d
    G.requireThat(dateOk(p.start)&&[p.next,p.duels,p.losses,p.gold,p.injury,p.fatigue,p.pots,p.battleXP,p.revision].every(x=>Number.isSafeInteger(x)&&x>=0&&x<1e8))
    G.integer(p.avatar,0,3);G.integer(p.stage,0,2);G.integer(p.job,0,10)
    if(p.origin!=null)G.integer(p.origin,0,6)
    for(const [list,max,length] of [[p.bag,8],[p.worn,8],[p.slots,8,6],[p.points,1e6,8],[p.skills,1e6,9],[p.wins,1e6,9],[p.classes,1e7,11]])
      G.requireThat(Array.isArray(list)&&(!length||list.length===length)&&list.every(v=>Number.isInteger(v)&&v>=0&&v<=max))
    for(const q of p.quests){
      G.requireThat(dateOk(q.start)&&(!q.until||dateOk(q.until)))
      clean.quests.push(G.quest(q,q.start,q.id))
      Object.assign(clean.quests.at(-1),{id:G.integer(q.id,1,1e6),until:q.until})
    }
    clean.next=p.next;clean.points=p.points;clean.job=p.job;clean.slots=p.slots
    for(const [d,entries] of Object.entries(p.log)){
      G.requireThat(dateOk(d))
      for(const r of Object.values(entries)){G.integer(r.diff,0,4);G.integer(r.amount,1,9999);G.integer(r.quality,0,3)}
    }
    clean.history=p.history.filter(h=>dateOk(h.d)&&Number.isInteger(h.xp))
    G.progress(clean);G.hero(clean)
    if(confirm('Remplacer ta partie locale par celle de '+p.name+' ?')){
      player=clean;save(storeKey,player);hide();navigate('home');toast('Sauvegarde importée.')
    }
  }catch{alert('Sauvegarde incompatible. Termine le combat avant d’exporter une partie à réimporter.')}
}
async function api(url,body){
  const res=await fetch('./api/'+url,{cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})})
  const result=await res.json()
  if(!res.ok)throw Object.assign(Error(result.error||'Connexion impossible'),{status:res.status})
  return result
}
function sync(data){
  if(!player){
    zone=data.player.stage
    document.body.classList.toggle('auth',false)
  }
  player=data.player;room=data.room
  if(room)view='arena'
}
async function act(a,msg){
  if(busy)return false
  busy=true
  const old=pr.realXP,lv=pr.lv
  try{
    if(online)sync(await api('action',{...a,revision:player.revision,round:room?.fight?.round,roomCode:room?.code}))
    else{
      const latest=get(storeKey,null)
      if(latest&&latest.revision!==player.revision){player=latest;hide();render();throw Error('Partie actualisée. Réessaie cette action.')}
      const copy=structuredClone(player)
      F.apply(copy,a,today);player=copy;save(storeKey,player)
    }
    hide();render()
    if(a.type==='record'||a.type==='archive'){
      if(timer?.id===a.id&&timer.date===a.date){timer=null;save(clockKey,null);render()}
      const xp=pr.realXP-old
      msg=(xp>0?'+':'')+xp+' XP'+(pr.lv>lv?' · Niveau '+pr.lv+' !':' · Journal mis à jour')
      tick(xp>0)
    }else if(a.type==='move')tick(false)
    if(msg)toast(msg)
    return true
  }catch(e){
    if(e.status===401)login('Session expirée. Reconnecte-toi.')
    else if(dlg.open)alert(e.message)
    else toast(e.message)
    return false
  }
  finally{busy=false}
}
function login(message='',signup=false){
  hide()
  player=room=hot=pr=unit=timer=series=hiddenMove=null
  curtain=false;seat=0;selectedSlots=[]
  selected=today=G.day();view='home';tab='gear'
  topbar.innerHTML=''
  toasts.classList.remove('up');toasts.textContent=''
  document.body.classList.toggle('light',false)
  document.body.classList.toggle('auth',true)
  main.innerHTML=`<section class="panel access">
    <div class="brand landscape land1">${logo}<span>SAO <i>/</i> <b>BRMC</b></span></div>
    <form id="login" method="post">
      <h1>${signup?'Créer un compte':'Connexion'}</h1>
      <label>Pseudo<input name="name" maxlength="18" required autocomplete="username" autocapitalize="none" spellcheck="false"></label>
      <label>Mot de passe<input name="password" type="password" minlength="10" maxlength="128" required autocomplete="${signup?'new':'current'}-password" ${signup?'placeholder="10 caractères minimum"':''}></label>
      ${signup?'<label>Code d’invitation<input name="invite" required autocomplete="off" autocapitalize="none" spellcheck="false"></label>':''}
      <div id="authError" role="alert">${esc(message)}</div>
      <button class="primary">${signup?'Créer mon compte':'Se connecter'} ${ico('ArrowRight')}</button>
      ${signup?button('login','Déjà un compte ? Se connecter','subtle'):button('signup','Créer un compte sur invitation','subtle')}
    </form>
  </section>`
}
function requestJoin(){
  modal('Rejoindre un salon','<form id="join"><label>Code du salon<input name="code" required maxlength="8" autocomplete="off"></label><button class="primary">Rejoindre</button></form>')
}
function localMove(id){
  if(!seat){hiddenMove=id;seat=1;curtain=true}
  else{
    F.resolve(hot,[hiddenMove,id]);seat=0;curtain=!hot.end;hiddenMove=null
  }
  render()
}
document.addEventListener('submit',async e=>{
  e.preventDefault()
  if(busy)return
  const f=e.target,v=Object.fromEntries(new FormData(f))
  if(f.id==='login'){
    busy=true
    const submit=f.querySelector('.primary')
    submit.disabled=true
    $('#authError').textContent=''
    try{
      if(v.invite)v.invite=v.invite.trim()
      if('invite' in v&&!v.invite)throw Error('Saisis ton code d’invitation.')
      sync(await api('login',v))
      if(get(clockKey,null))save(clockKey,null)
      render()
    }catch(err){
      $('#authError').textContent=err instanceof TypeError||err instanceof SyntaxError?'Serveur indisponible. Réessaie dans un instant.':err.message
    }finally{busy=false;submit.disabled=false}
    return
  }
  if(!player)return
  if(f.id==='new')await act({type:'create',...v,group:+v.group,stat:+v.stat,icon:groups[v.group][1],target:+v.target,date:selected},'Quête ajoutée')
  if(f.id==='record')await act({type:'record',id:+f.dataset.id,amount:+v.amount,diff:+v.diff,quality:+v.quality,date:selected})
  if(f.id==='appearance')await act({type:'profile',name:v.name,avatar:+v.avatar,origin:v.origin?+v.origin:null},'Personnage enregistré')
  if(f.id==='join')await act({type:'join',code:v.code.trim().toUpperCase()})
})
dlg.addEventListener('click',e=>{if(e.target===dlg&&e.offsetX<0)hide()})
document.addEventListener('click',async e=>{
  const btn=e.target.closest('button[data-act]')
  if(!btn||busy)return
  const key=btn.dataset.act,id=+btn.dataset.id
  if(!player){
    if(key==='signup'||key==='login')login('',key==='signup')
    return
  }
  const q=player.quests.find(a=>a.id===id)
  if(nav.some(n=>n[0]===key))return navigate(key)
  if(key==='dismiss')return hide()
  if(key==='sound'){pref.sound=!pref.sound;save('prefs',pref);tick();render();toast(pref.sound?'Son activé':'Son coupé');return}
  if(key==='settings'&&(room||hot||player.fight))return toast('Paramètres disponibles après la rencontre.')
  switch(key){
    case 'add':return add()
    case 'choose':return newQuest(catalog[id])
    case 'custom':return newQuest()
    case 'entry':return record(q)
    case 'timer':
      if(timer&&timer.id===id&&timer.date===selected){
        $('#record').elements.amount.value=Math.min(q.target,Math.floor((Date.now()-timer.since)/60000));timer=null
        btn.textContent='Démarrer le chrono'
      }else{
        if(timer&&!confirm('Remplacer le chronomètre en cours ?'))return
        timer={id,date:selected,since:Date.now()};hide();toast('Chrono en cours · rouvre la quête pour l’arrêter')
      }
      save(clockKey,timer);return render()
    case 'check':{
      const val=player.log[selected]?.[id]
      return act({type:'record',id,date:selected,amount:val?.amount>=q.target?0:q.target})
    }
    case 'archive':
      if(confirm('Retirer cette quête à partir de ce jour, ainsi que ses validations à partir de cette date ?'))return act({type:'archive',id,date:selected})
      return
    case 'today':return showDay(today)
    case 'calendar':return calendar()
    case 'date':return showDay(btn.dataset.id)
    case 'rest':return act({type:'rest',date:selected})
    case 'settings':return settings()
    case 'theme':pref.light=!pref.light;save('prefs',pref);render();return settings()
    case 'export':return download()
    case 'help':return modal('Guide de jeu','<p>Coche une quête pour la valider ou touche son nom pour saisir une progression partielle et ajuster la difficulté. Le calendrier permet de corriger les sept derniers jours.</p><p>Chaque tâche entraîne ton personnage. Au niveau 2, choisis une classe. Dans le monde, surveille l’intention du monstre et combine Brise-garde et Estoc pour des critiques.</p><p>Les victoires ouvrent les rencontres suivantes. Le feu de camp restaure tes PV et ton endurance. Les gains généraux des combats sont limités à 40 XP par jour.</p>')
    case 'kana':return kana()
    case 'katakana':return kana(true)
    case 'syllable':return answerKana(id)
    case 'edit':return appearance()
    case 'stat':return modal(stats[id][0]+' · '+pr.values[id],'<p>'+stats[id][3]+'.</p><p>'+pr.budget+' point(s) libre(s) · 1 point ajoute 6 à cet attribut.</p>'+button('point','Investir un point','primary',id,!pr.budget?'disabled':''))
    case 'jobs':return modal('Changer de classe',classes.map(([name,lv,a,b],i)=>button('job',`<span>${name}<small>${i?stats[a][0]+' + '+stats[b][0]:'Aucune spécialisation'}</small></span><span class="push pill">${player.job===i?'Active':pr.lv>=lv?'Choisir':'Niv. '+lv}</span>`,'item row',i,pr.lv<lv?'disabled':'')).join(''))
    case 'techniques':selectedSlots=[...player.slots];return techniques()
    case 'slot':
      if(selectedSlots.includes(id))selectedSlots=selectedSlots.filter(j=>j!==id)
      else if(selectedSlots.length<6)selectedSlots.push(id)
      else return alert('Retire d’abord une technique.')
      return techniques()
    case 'saveSlots':return act({type:'slots',slots:selectedSlots},'Techniques enregistrées')
    case 'shop': case 'gear':tab=key;return render()
    case 'zone':zone=id;return render()
    case 'camp':return act({type:'camp'},'Repos terminé · PV et endurance restaurés')
    case 'bossInfo':return modal('Les paliers','<p>Vaincs les trois adversaires de chaque région dans l’ordre. Le boss ouvre le palier suivant à tout le groupe. Son objet revient au dernier coup, avec un exemplaire maximum par personnage.</p><p>Un échec te coûte jusqu’à 4 pièces. Après le combat, repose-toi au camp.</p>')
    case 'retreat':
      if(!confirm('Abandonner la rencontre ?'))return
      if(hot){hot=null;curtain=false;return render()}
      return act({type:room?'exit':'leave'})
    case 'close':
      if(hot){hot=null;return render()}
      if(room)return act({type:'exit'})
      zone=player.stage;view='world';return act({type:'close'})
    case 'localduel':{
      const guest=G.create('Invité');guest.avatar=(player.avatar+1)%4
      hot=F.encounter([player,guest],-1)
      hot.units[1]={...structuredClone(hot.units[0]),name:'Invité',sprite:guest.avatar}
      seat=0;curtain=false;return render()
    }
    case 'reveal':curtain=false;return render()
    case 'move':if(hot)return localMove(id);return act({type:'move',id})
    case 'disconnect':
      busy=true
      try{await api('logout',{});login()}
      catch(err){
        if(err.status===401)login()
        else alert('Déconnexion impossible. Vérifie ta connexion et réessaie.')
      }finally{busy=false}
      return
    case 'onlineHelp':return modal('Jouer entre amis','<p>La version autonome permet le duel sur un seul écran. Pour jouer à distance, l’hôte lance le serveur Node fourni avec le projet, puis communique son adresse et le code d’invitation en privé.</p><p>Ouvre son adresse et crée ton compte avec l’invitation. Dans Arène → Rejoindre, saisis le code du salon de ton ami.</p>')
    case 'join':return requestJoin()
    case 'launch':return act({type:'launch',staked:room.agree.every(Boolean)})
    case 'consent':{
      const accept=!room.agree[room.me]
      if(accept&&!confirm('En cas de défaite, tu perdras un objet de la liste affichée. Accepter ?'))return
      return act({type:'consent',accept,names:room.names,pool:room.pool})
    }
    case 'cooperate':case 'duel':return act({type:'host',id:key==='duel'?-1:id})
    case 'respec':if(!confirm('Dépenser 20 pièces pour récupérer les points investis ?'))return;break
  }
  await act({type:key,id})
})
setInterval(()=>{
  if(!player)return
  refreshTime()
  if(G.day()!==today&&!dlg.open){today=G.day();selected=today;render()}
},1000)
let polling=false
async function poll(){
  if(!player||busy||polling||document.hidden)return
  const before=player
  polling=true
  try{
    const data=await api('state')
    if(busy||player!==before)return
    if(!data.player)return login('Session expirée. Reconnecte-toi.')
    if(!hot&&!dlg.open&&(data.player.revision!==before.revision||JSON.stringify(room)!==JSON.stringify(data.room))){
      sync(data);render()
    }
  }catch{if(player===before)toast('Connexion au serveur interrompue')}
  finally{polling=false}
}
if(online){
  // Rien du jeu n’est monté avant la confirmation d’une session par le serveur.
  api('state').then(data=>{
    if(!data.player)return login()
    sync(data)
    timer=get(clockKey,null)
    render()
  }).catch(()=>login('Serveur indisponible. Réessaie dans un instant.'))
  setInterval(poll,1800)
}else{
  const local=get(storeKey,null)
  player=local||G.create()
  if(!local)save(storeKey,player)
  timer=get(clockKey,null)
  zone=player.stage
  render()
}
