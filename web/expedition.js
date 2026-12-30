'use strict'

let serverOffset=0,waitingForCamp=false
const gameNow=()=>Date.now()+serverOffset
const recovering=()=>F.resting(player,gameNow())
function restClock(){
  const seconds=Math.ceil(recovering()/1000)
  return [Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
}
function refreshCamp(){
  if(!waitingForCamp)return
  if(recovering()){
    for(const node of document.querySelectorAll('[data-rest-clock]'))node.textContent=restClock()
  }else if(!dlg.open&&!busy){
    waitingForCamp=false
    if(view==='world'||view==='home'&&!draft||player.fight?.end||room?.fight?.end)render()
    else document.querySelector('.destination .recovery')?.remove()
    toast('Repos terminé · tu peux repartir en chasse.')
  }
}
function campAction(){
  if(recovering())return '<span class="recovery">'+ico('Clock3')+' Repos · <b data-rest-clock>'+restClock()+'</b></span>'
  return player.injury||player.fatigue?button('camp',ico('Tent')+' Se reposer · 10 min','secondary'):''
}
function energyLine(){
  const hp=Math.max(1,unit.max-player.injury),sp=Math.max(0,unit.energy-player.fatigue)
  return '<span class="reserves">'+ico('Heart',17)+' '+hp+' / '+unit.max+' PV '+ico('Zap',17)+' '+sp+' / '+unit.energy+' END</span>'
}
function locationName(id){
  if(id===-1)return 'Duel'
  const floor=F.floorOf(id)
  return 'Palier '+(floor+1)+' · '+(F.isBoss(id)?F.monster(id).name:areas[floor].place)
}
function huntActions(boss){
  const disabled=recovering()?'disabled':''
  return '<div class="huntActions">'+
    button(boss?'boss':'fight',ico('Swords')+(boss?'Défier le boss':'Chasser en solo'),'primary',zone,disabled)+
    (online?button(boss?'bossGroup':'cooperate',ico('Users')+' En groupe','secondary',zone,disabled):'')+'</div>'
}
function floorPicker(){
  modal('Les paliers',`<div class="floorMap">${areas.map(({name,boss,prey},i)=>{
    const locked=i>player.stage,cleared=player.wins[boss]>0
    const status=locked?'Verrouillé':cleared?'Boss vaincu':F.unlocked(player,boss)?'Boss accessible':F.countWins(player,i)+' / '+prey.length+' vaincus'
    return `<button data-act="zone" data-id="${i}" aria-pressed="${zone===i}" class="landscape area land${i} ${zone===i?'current':''}" ${locked?'disabled':''}>
      <span class="kicker">${ico(locked?'Lock':cleared?'Trophy':'MapPin',14)} PALIER ${i+1}</span><b>${name}</b><span>${status}</span></button>`
  }).join('')}</div>`,true)
  $('.floorMap .current')?.scrollIntoView?.({block:'nearest'})
}
function foeInfo(id){
  const m=F.monster(id),entry=Atlas.enemies[id],cycle=Atlas.patterns[entry.pattern]
  modal(m.name,`<div class="foeCard landscape land${entry.floor}">${sprite(m.sprite,148,m.hue)}</div>
    <p>Niv. ${m.lv} · ${m.max} PV en solo · ${player.wins[id]} victoire${player.wins[id]>1?'s':''}</p>
    <h2>Butin garanti</h2><div class="foeLoot">${ingredients(Town.drops(id))}</div>
    ${view==='village'?button('bestiary',ico('ArrowLeft')+' Bestiaire','subtle'):''}
    ${F.unlocked(player,id)?button('simulate',ico('Swords')+' Simuler au dojo','secondary full',id):''}
    <h2>Ses techniques</h2>
    ${[...new Set(cycle)].map(move=>{
      const [name,,,,detail,icon]=F.moves[move]
      return '<div class="foeMove row">'+ico(icon,19)+'<div><b>'+name+'</b><small>'+detail+'</small></div></div>'
    }).join('')}`)
}
function preyRow(id){
  const m=F.monster(id)
  return button('foeInfo',`${sprite(m.sprite,58,m.hue)}<span class="expand"><b>${m.name}</b>
    <small>Niv. ${m.lv} · ${m.max} PV</small></span>
    ${player.wins[id]?'<span class="cleared">'+ico('CircleCheck',16)+' Vaincu</span>':'<small>À vaincre</small>'}${ico('ChevronRight',16)}`,'preyRow row',id)
}
function world(){
  const area=areas[zone],boss=F.monster(area.boss),open=F.unlocked(player,area.boss)
  const count=F.countWins(player,zone),total=area.prey.length,cleared=player.wins[area.boss]>0
  const [item,,tile,attr,bonus,slot]=gear[area.drop]
  return `<div class="pageTitle row"><h1>Monde</h1><div class="row worldActions">
    ${online?button('join',ico('Users')+' Rejoindre un groupe','secondary'):''}</div></div>
    <section class="atlasBanner landscape land${zone}">
      <div>
        <span class="kicker">${ico('MapPin',16)} PALIER ${zone+1} / ${areas.length}</span>
        <h2>${area.name}</h2><span>${area.place}</span>
      </div>
      <div class="mapActions row">
        ${button('zone',ico('ChevronLeft'),'glass',zone-1,'aria-label="Palier précédent" '+(!zone?'disabled':''))}
        ${button('floors',ico('Map')+' Tous les paliers','glass')}
        ${button('zone',ico('ChevronRight'),'glass',zone+1,'aria-label="Palier suivant" '+(zone>=player.stage?'disabled':''))}
      </div>
    </section>
    <section class="trail row">${energyLine()}${tonicTag()}${campAction()}</section>
    ${recovering()?'<p class="notice">Ton personnage récupère. Les duels et les activités restent disponibles.</p>':''}
    <div class="expeditions">
      <section class="panel pad hunt"><div class="row"><h2>Chasse</h2><span class="pill push">${count} / ${total} vaincus</span></div>
        <p>Tirage au départ, avec priorité aux espèces encore à vaincre.</p>
        <div class="prey">${area.prey.map(preyRow).join('')}</div>
        ${huntActions(false)}
      </section>
      <section class="panel pad hunt boss">
        <div class="row"><h2>Boss de palier</h2><span class="pill push">${open?(cleared?'Vaincu':'Accessible'):ico('Lock',15)+' Verrouillé'}</span></div>
        ${button('foeInfo',sprite(boss.sprite,163,boss.hue),'bossArt landscape land'+zone,area.boss,'aria-label="Techniques du boss"')}
        <div class="row"><div class="expand"><h2>${boss.name}</h2><small>Niv. ${boss.lv} · ${boss.max} PV</small></div>
          ${iconButton('foeInfo','Info','Techniques du boss',area.boss)}</div>
        <div class="bossDrop row">${art(tile,36)}<div><b>${item}</b><small>${slot} · +${bonus} ${stats[attr][0]} · ${player.bag.includes(area.drop)?'Obtenu':'Dernier coup'}</small></div></div>
        ${open?huntActions(true):'<p>Encore '+(total-count)+(total-count>1?' espèces':' espèce')+' à vaincre pour défier le boss.</p>'}
      </section>
    </div>
    <div class="row bot">${button('bag',ico('Backpack')+' Inventaire','secondary')}${button('battles',ico('History')+' Historique','secondary')}${button('techniques','Préparer mes techniques','secondary')}${button('bossInfo',ico('Info')+' Règles des paliers','subtle')}</div>`
}
function afterBattle(b,result){
  if(b.simulation)return '<p>Simulation terminée · Tes réserves et ta progression restent intactes.</p><div class="dojoEnd">'+
    button('simulate',ico('Repeat2')+' Rejouer','secondary',b.id)+button('close','Quitter le dojo','primary')+'</div>'
  if(b.lesson!==undefined)return '<div class="dojoEnd">'+
    button('lesson',ico('Repeat2')+' Rejouer','secondary',b.lesson)+
    (b.lesson<F.lessons.length-1?button('lesson','Leçon suivante '+ico('ArrowRight'),'primary',b.lesson+1):'')+
    button('close','Quitter le dojo','subtle')+'</div>'
  if(b.id===-1)return button('close','Retour à l’arène','primary')
  const ready=room?.ready
  const victory=result?.nextFloor?'Palier '+(result.nextFloor+1)+' débloqué · '+areas[result.nextFloor].name:
    result?.win&&b.id===areas.at(-1).boss?'Les 15 paliers sont conquis !':''
  const next=room?(ready?button('ready',ready[room.me]?'Annuler mon vote':'Continuer en groupe','primary'):''):
    button('continue',ico('Swords')+' Continuer la chasse','primary')
  return `<div class="afterBattle">${result?.loot?ingredients(result.loot):''}${victory?'<p class="conquest">'+ico('Trophy')+' '+victory+'</p>':''}${recovering()?
    '<p>Ton personnage récupère au camp. La chasse sera disponible à la fin du repos.</p>':
    energyLine()+(result?.win?'<small>Repars avec tes réserves actuelles. Un K.O. impose 10 min de repos.</small>':'')}
    ${ready?'<small>Départ quand tout le groupe est prêt · '+ready.filter(Boolean).length+' / '+ready.length+'</small>':
      room&&result?.win&&!recovering()?'<small>Un allié est parti ou se repose. Quitte le groupe pour repartir en chasse.</small>':''}
    <div class="huntActions">${result?.win&&!recovering()?next:''}${campAction()}</div>
    ${button('close',room?'Quitter le groupe':'Retour au monde','subtle')}</div>`
}
function activityMultiplier(group,date){
  return '×'+G.activityRate(player,group,date).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})
}
function adventureHelp(){
  modal('Les paliers','<p>Choisis un palier puis pars en chasse. En groupe, le tirage tient compte des espèces qui manquent à chacun. Bats les cinq espèces pour défier le boss. Touche un monstre pour découvrir ses techniques.</p><p>Tu gardes tes PV et ton endurance entre les combats. Le repos restaure les deux et suspend la chasse pendant 10 minutes. Un K.O. impose ce repos. La défaite coûte au plus 4 pièces.</p><p>Chaque boss jusqu’au quatorzième ouvre le palier suivant à tout le groupe. Seul le dernier coup donne son objet unique, une fois par personnage.</p>')
}

function battleBook(page){
  const perPage=8,items=player.history,earned=F.earnedToday(player,today)
  const pages=Math.max(1,Math.ceil(items.length/perPage))
  page=Math.max(0,Math.min(pages-1,page))
  const rows=items.slice(page*perPage,(page+1)*perPage).map(h=>{
    const m=Number.isInteger(h.key)?Atlas.enemies[h.key]:null
    const pic=m?sprite(m.sprite,55,m.hue):ico('Swords',31)
    const result=h.win?'Victoire':h.neutral?'Sans vainqueur':h.neutral===false?'Défaite':'Sans victoire'
    const details=[dateText(h.d,'short'),h.group?'Coop':null,Number.isInteger(h.rounds)?h.rounds+' tour'+(h.rounds>1?'s':''):null]
    const loot=Array.isArray(h.loot)?h.loot.filter(row=>Array.isArray(row)&&Number.isInteger(row[0])&&Atlas.materials[row[0]]&&Number.isInteger(row[1])):[]
    const goods=loot.map(([id,n])=>Atlas.materials[id][0]+' × '+n)
    if(Number.isInteger(h.item)&&gear[h.item])goods.push('Objet obtenu · '+gear[h.item][0])
    if(Number.isInteger(h.lost)&&gear[h.lost])goods.push('Objet perdu · '+gear[h.lost][0])
    return `<div class="row report"><span class="reportPic">${pic}</span>
      <div class="expand"><b>${m?m.name:'Duel'} · ${result}</b>
      <small>${details.filter(Boolean).join(' · ')} · ${h.xp} XP${Number.isInteger(h.coins)?' · '+h.coins+' pièces':''}</small>
      ${goods.length?'<small>'+goods.join(' · ')+'</small>':''}</div></div>`
  }).join('')
  modal('Historique des combats',`<b>XP de combat aujourd’hui</b>${meter(earned,F.xpLimit)}
    ${earned>=F.xpLimit?'<p>Plafond atteint. Tu peux toujours gagner de l’XP avec ton journal.</p>':''}
    <div class="list">${rows||'<p>Tes chasses et tes duels en ligne apparaîtront ici.</p>'}</div>
    ${pages>1?`<div class="row bot">${button('battles',ico('ChevronLeft'),'secondary',page-1,'aria-label="Plus récents" '+off(!page))}
      <span class="expand center">Page ${page+1} / ${pages}</span>
      ${button('battles',ico('ChevronRight'),'secondary',page+1,'aria-label="Plus anciens" '+off(page+1===pages))}</div>`:''}`,true)
}
