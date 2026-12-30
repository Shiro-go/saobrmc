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
  const floor=Math.floor(id/3)
  return 'Palier '+(floor+1)+' · '+(id%3===2?F.monster(id).name:areas[floor][1])
}
function huntActions(boss){
  const disabled=recovering()?'disabled':''
  return '<div class="huntActions">'+
    button(boss?'boss':'fight',ico('Swords')+(boss?'Défier le boss':'Chasser en solo'),'primary',zone,disabled)+
    (online?button(boss?'bossGroup':'cooperate',ico('Users')+' En groupe','secondary',zone,disabled):'')+'</div>'
}
function world(){
  const base=zone*3,boss=F.monster(base+2),open=F.unlocked(player,base+2)
  const count=Number(player.wins[base]>0)+Number(player.wins[base+1]>0)
  return `<div class="pageTitle row"><h1>Monde</h1><div class="row worldActions">
    ${online?button('join',ico('Users')+' Rejoindre un groupe','secondary'):''}</div></div>
    <div class="floors floorSelect">${areas.map(([name],i)=>`<button data-act="zone" data-id="${i}" aria-pressed="${zone===i}" class="landscape area land${i} ${zone===i?'current':''}" ${i>player.stage?'disabled':''}>
      <span class="kicker">${ico(player.stage>=i?'MapPin':'Lock',15)} PALIER ${i+1}</span><b>${name}</b></button>`).join('')}</div>
    <section class="trail row"><div class="expand"><h2>${areas[zone][1]}</h2>${energyLine()}</div>${campAction()}</section>
    ${recovering()?'<p class="notice">Ton personnage récupère. Les duels et les activités restent disponibles.</p>':''}
    <div class="expeditions">
      <section class="panel pad hunt"><div class="row"><h2>Chasse</h2><span class="pill push">${count} / 2 vaincus</span></div>
        <p>Un adversaire est tiré au départ. Les espèces à vaincre pour le boss sont prioritaires.</p>
        <div class="prey">${[base,base+1].map(id=>{
          const m=F.monster(id)
          return `<div>${sprite(m.sprite,105)}<b>${m.name}</b><small>Niv. ${m.lv} · ${m.max} PV</small>${player.wins[id]?'<span class="cleared">'+ico('Check',14)+' Vaincu</span>':'<small>À vaincre</small>'}</div>`
        }).join('')}</div>
        ${huntActions(false)}
      </section>
      <section class="panel pad hunt boss">
        <div class="row"><h2>Boss de palier</h2><span class="pill push">${open?(player.wins[base+2]?'Vaincu':'Accessible'):ico('Lock',15)+' Verrouillé'}</span></div>
        <div class="bossArt landscape land${zone}">${sprite(boss.sprite,148)}</div>
        <h2>${boss.name}</h2><small>Niv. ${boss.lv} · ${boss.max} PV</small>
        ${open?huntActions(true):'<p>Remporte une victoire contre chaque espèce du palier pour défier le boss.</p>'}
      </section>
    </div>
    <div class="row bot">${button('bag',ico('Backpack')+' Inventaire','secondary')}${button('techniques','Préparer mes techniques','secondary')}${button('bossInfo',ico('Info')+' Règles des paliers','subtle')}</div>`
}
function afterBattle(b,result){
  if(b.id===-1)return button('close','Retour à l’arène','primary')
  const ready=room?.ready
  const next=room?(ready?button('ready',ready[room.me]?'Annuler mon vote':'Continuer en groupe','primary'):''):
    button('continue',ico('Swords')+' Continuer la chasse','primary')
  return `<div class="afterBattle">${recovering()?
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
  modal('Les paliers','<p>Choisis un palier puis pars en chasse. En groupe, le tirage tient compte des espèces qui manquent à chacun. Bats les deux espèces pour défier le boss.</p><p>Tu gardes tes PV et ton endurance entre les combats. Le repos restaure les deux et suspend la chasse pendant 10 minutes. Un K.O. impose ce repos. La défaite coûte au plus 4 pièces.</p><p>Le boss ouvre le palier suivant à tout le groupe. Seul le dernier coup donne son objet unique, une fois par personnage.</p>')
}
