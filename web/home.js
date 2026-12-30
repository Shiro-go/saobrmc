'use strict'

function taskIcon(q,size){
  const tile=q.group===3&&/\bdents?\b/i.test(q.name)?15:q.group
  return art(tile,size,'activities')
}

function add(){
  modal('Catalogue',`<div class="row search">${ico('Search')}<input id="filter" maxlength="60" placeholder="Rechercher une activité…" aria-label="Rechercher"></div>
    <div class="row bot catalogFilters"><select id="group" aria-label="Domaine"><option value="">Tous les domaines</option>${choices(groups.map(g=>g[0]),-1)}</select>
    ${button('custom',ico('Plus')+' Créer mon activité','primary')}</div>
    <div class="list" id="results"></div>`)
  const filter=()=>{
    const g=$('#group').value,t=taskKey($('#filter').value)
    $('#results').innerHTML=catalog.map((q,id)=>(g===''||q.group==g)&&taskKey(q.name+' '+groups[q.group][0]).includes(t)?
      button('choose',taskIcon(q,32)+`<span>${q.name}</span><small class="push">${groups[q.group][0]}</small>`,'item row',id):'').join('')||'<p>Aucun résultat. Crée ton activité avec le nom recherché.</p>'
  }
  $('#group').onchange=filter;$('#filter').oninput=filter;filter()
}

let draft=null

function home(){
  const {name:region,place}=areas[player.stage]
  return `<div class="camp">
    <section class="vista" aria-label="Campement">
      <div class="scenery" aria-hidden="true">
        ${Motion.traveler(player.avatar)}${petAtCamp()}
        <div class="embers"></div><div class="lantern"></div>
      </div>
      <button class="heroCard row" data-act="profile" aria-label="Fiche de ${esc(player.name)} · Niveau ${pr.lv}">
        <span class="portrait ${portraitSrc(player)?'personal':''}">${portraitSrc(player)?face(player,86):'<i class="look'+player.avatar+'"></i>'}</span>
        <span class="expand">
          <span class="row"><strong>${esc(player.name)}</strong><span class="push">Niv. ${pr.lv}</span></span>
          <span class="job">${player.town.title?Town.titles(player,today)[player.town.title][0]:classes[player.job][0]}</span>
          ${bar('','PV',Math.max(1,unit.max-player.injury),unit.max,'#ff6487')}
          ${bar('','END',Math.max(0,unit.energy-player.fatigue),unit.energy,'#50dfbb','stamina')}
          ${bar('','XP',pr.xp,pr.cost,'#ab7aff')}
        </span>
      </button>
      <div class="destination">
        ${recovering()?campAction():''}
        <div class="kicker">${ico('MapPin',17)} PALIER ${player.stage+1} · ${region.toUpperCase()}</div>
        ${button('world',ico('MapPin',17)+esc(place),'place')}
        ${button('world',ico('Compass',20)+' Explorer','glass exploreBtn')}
        ${online?button('join',ico('Users',20)+' Rejoindre un groupe','glass joinGroup'):''}
      </div>
    </section>
    <section id="questSide" class="questSide">${draft?questEditor():journal()}</section>
  </div>`
}
function questRow(q){
  const qty=player.log[selected]?.[q.id]?.amount||0,done=qty>=q.target
  const possible=selected>=G.offset(today,-6)&&selected<=today
  const xp=qty?Math.round(pr.awards[selected+'-'+q.id]||0):possible?G.preview(player,q,selected,today):0
  const unitText=q.unit==='fois'&&q.target===1?groups[q.group][0]:(qty&&!done?qty+' / ':'')+q.target+' '+q.unit
  return `<div class="quest row ${done?'checked':''}">
    <button class="qcontent row" data-act="entry" data-id="${q.id}">
      ${taskIcon(q,50)}
      <span class="qtext"><b>${esc(q.name)}</b><small>${esc(unitText)}${timer?.id===q.id&&timer.date===selected?' · Chrono en cours':''}</small></span>
    </button>
    <span class="award">${selected>today?'Prévu':'+'+xp+' XP'}</span>
    ${button('check',ico('Check',18),'check',q.id,`aria-label="${done?'Annuler':'Valider'} ${esc(q.name)}" aria-pressed="${done}" ${possible?'':'disabled'}`)}
  </div>`
}
function journal(){
  const qs=player.quests.filter(q=>G.due(q,selected))
  const complete=q=>(player.log[selected]?.[q.id]?.amount||0)>=q.target
  const n=qs.filter(complete).length,editable=selected>=G.offset(today,-6),isNow=selected===today
  return `<div class="journal">
    <div class="row journalTitle">
      <h1>${isNow?'Quêtes du jour':'Quêtes du '+dateText(selected)}</h1>
      <div class="completion push">${n} / ${qs.length}<div class="track"><i style="width:${n*100/(qs.length||1)}%"></i></div></div>
      ${iconButton('calendar','CalendarDays','Calendrier')}
    </div>
    ${editable?`<div class="row quickActions">${button('custom',ico('Plus',22)+' Créer mon activité','primary')}
      ${button('add',ico('BookOpen',20)+' Catalogue','secondary')}</div>`:''}
    ${player.rest.includes(selected)?'<div class="notice">Jour de repos · aucune pénalité</div>':''}
    <div class="questList">${qs.length?qs.sort((a,b)=>complete(a)-complete(b)).map(questRow).join(''):'<p class="empty">Aucune quête prévue pour ce jour.</p>'}</div>
    <div class="row foot">${button('calendar','Voir le journal '+ico('ArrowRight'),'subtle')}
    ${button(isNow?'rest':'today',isNow?ico('Leaf',16)+(player.rest.includes(today)?' Reprendre':' Jour de repos'):'Aujourd’hui','subtle push')}</div>
  </div>`
}

// Suggestions locales. Les choix explicites du joueur ont toujours priorité.
const taskKey=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9\u3040-\u9fff]+/g,' ').trim()
const taskIndex=new Map(Atlas.catalog.map(q=>[taskKey(q.name),q.group]))
const hints=[
  [1,'japonais|kana|kanji|hiragana|katakana|jlpt|nihongo|日本語'],
  [6,'dessin|pein(dre|ture)|croquis|pixel art|photo|sculpt'],
  [0,'lire|livre|lecture|roman|manga|bd'],
  [2,'promen|marcher|natation|courir|velo|jogging|yoga|sport|course a pied'],
  [4,'math|algebre|integrale|geometrie|probabilite'],
  [5,'scien|chimie|biologie|physique|astronomie'],
  [7,'piano|guitare|musique|chanter|solfege|violon'],
  [8,'jeux? video|gaming|esport'],
  [9,'coder|programmer|informatique|algorithme|developp|debug'],
  [10,'ecri|rediger|poeme'],[11,'aider|appeler|benevol|ami|proche'],
  [12,'cuisin|jardin|reparer|bricol'],[13,'muscu|pompes|gainage|entrainement|squats'],
  [14,'boire|hydrat|medit|respir|bien etre']
].map(([group,words])=>[group,new RegExp('(?:^| )('+words+')')])
function suggestGroup(name){
  const key=taskKey(name)
  return taskIndex.get(key)??hints.find(([,pattern])=>pattern.test(key))?.[0]??3
}
function newQuest(template){
  const fromList=dlg.open&&!!$('#filter')
  const name=template?.name??(fromList?$('#filter').value.slice(0,60):'')
  const category=fromList?$('#group').value:''
  const group=template?.group??(category===''?suggestGroup(name):Number(category))
  draft={name,group,stat:groups[group][2][0],unit:template?.unit||'fois',target:template?.target||1,
    repeat:'once',date:selected,manualGroup:!!template||category!=='',manualGoal:!!template}
  if(!template)suggestGoal()
  hide();render()
  $('#questSide').scrollIntoView?.({block:'nearest'})
  if(!name)$('#taskName').focus?.({preventScroll:true})
}
function suggestGoal(){
  if(draft.manualGoal)return
  const water=draft.group===14&&/boire|hydrat/.test(taskKey(draft.name))
  const timed=![3,11,14].includes(draft.group)
  draft.unit=water?'L':timed?'min':'fois'
  draft.target=water?2:timed?20:1
}
function closeEditor(){
  draft=null;render()
  $('.quickActions .primary')?.focus?.({preventScroll:true})
}
const extraRepeats=[['weekdays','Du lundi au vendredi'],['weekly','Chaque semaine'],['monthly','Chaque mois']]
function questEditor(){
  const d=draft
  return `<form id="new" class="editor">
    <div class="row editorHead">${iconButton('backJournal','ChevronLeft','Retour aux quêtes')}<h1>Nouvelle activité</h1></div>
    <label>Que veux-tu faire ?
      <span class="row nameField"><span id="taskIcon">${taskIcon(d,36)}</span>
      <input id="taskName" name="name" maxlength="60" required autocomplete="off" placeholder="Ex. Dessiner un personnage" value="${esc(d.name)}">${ico('Pencil')}</span>
    </label>
    <fieldset><legend>Objectif</legend>
      <div class="goalRow">
        <div class="row stepper">
          <button type="button" data-step="-1" aria-label="Diminuer">${ico('Minus')}</button>
          <input type="number" aria-label="Quantité" name="target" min="1" max="${d.unit==='min'?1440:9999}" inputmode="numeric" value="${d.target}" required>
          <button type="button" data-step="1" aria-label="Augmenter">${ico('Plus')}</button>
        </div>
        <select name="unit" aria-label="Unité">${G.units.map(v=>option(v,v==='min'?'minutes':v==='L'?'litres':v,d.unit)).join('')}</select>
      </div>
    </fieldset>
    <fieldset><legend>Fréquence</legend>
      <div class="repeatOptions">
        <button type="button" data-repeat="once">Une fois</button>
        <button type="button" data-repeat="daily">Tous les jours</button>
        <select name="other" aria-label="Autre fréquence">${option('','Autre','')}${extraRepeats.map(([v,t])=>option(v,t,d.repeat)).join('')}</select>
      </div>
      <small id="startHint"></small>
    </fieldset>
    <details ${d.expanded?'open':''}><summary>${ico('SlidersHorizontal')} Options avancées ${ico('ChevronDown')}</summary>
      <div class="fields">
        ${field('group','Domaine',choices(groups.map(g=>g[0]),d.group))}
        ${field('stat','Caractéristique',choices(stats.slice(0,7).map(s=>s[0]),d.stat))}
      </div>
    </details>
    <small id="rateHint"></small>
    <div class="reward row">
      ${ico('Sparkles',24)}<div><small>Gain estimé</small><output id="estimate" aria-live="polite"></output></div>
      <span class="row" id="statHint"></span>${iconButton('rewardInfo','Info','Comprendre le gain estimé')}
    </div>
    <button type="submit" class="primary">${ico('Plus',22)} Ajouter à mes quêtes</button>
    <button type="submit" class="subtle logNow" value="complete">Déjà fait ? Valider maintenant</button>
  </form>`
}
function firstDay(d){
  const weekday=G.weekday(d.date)
  return d.repeat==='weekdays'&&weekday>=5?G.offset(d.date,7-weekday):d.date
}
function questAction(d,complete){
  return {type:'create',name:d.name.trim(),target:d.target,unit:d.unit,repeat:d.repeat,group:d.group,
    stat:d.stat,icon:groups[d.group][1],date:d.date,complete}
}
function estimateQuest(d){
  const start=firstDay(d)
  const task=G.quest({...questAction(d,false),name:'Aperçu'},d.date,player.next)
  return G.preview({...player,quests:[...player.quests,task]},task,start,start>today?start:today)
}
function bindQuestForm(){
  const form=$('#new'),fields=form.elements
  let previewKey
  const repaint=()=>{
    const d=draft,start=firstDay(d)
    fields.target.max=d.unit==='min'?1440:9999
    fields.name.setCustomValidity(d.name&&!d.name.trim()?'Saisis le nom de ton activité.':'')
    fields.group.value=d.group;fields.stat.value=d.stat
    $('#taskIcon').innerHTML=taskIcon(d,36)
    $('#statHint').innerHTML=ico(stats[d.stat][1],20)+stats[d.stat][0]
    for(const b of form.querySelectorAll('[data-repeat]'))b.setAttribute('aria-pressed',String(b.dataset.repeat===d.repeat))
    fields.other.value=['once','daily'].includes(d.repeat)?'':d.repeat
    fields.other.classList.toggle('chosen',!!fields.other.value)
    $('#startHint').textContent=start===today?'':(start===d.date?'Le ':'À partir du ')+dateText(start)
    form.querySelector('.logNow').hidden=start!==d.date||start>today
    const key=[d.group,d.target,d.unit,start,fields.target.validity.valid].join('/')
    if(previewKey!==key){
      $('#rateHint').textContent=groups[d.group][0]+' · Coefficient personnel '+activityMultiplier(d.group,start)
      $('#estimate').textContent=fields.target.validity.valid?'+'+estimateQuest(d)+' XP':'—'
      previewKey=key
    }
  }
  form.querySelector('details').ontoggle=e=>{if(draft)draft.expanded=e.target.open}
  form.onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    if(b.dataset.step){
      if(+b.dataset.step>0)fields.target.stepUp()
      else fields.target.stepDown()
      draft.target=+fields.target.value;draft.manualGoal=true
    }else if(b.dataset.repeat)draft.repeat=b.dataset.repeat
    else return
    repaint()
  }
  form.oninput=e=>{
    const key=e.target.name,value=e.target.value
    if(key==='other')draft.repeat=value||'once'
    if(key==='name'||key==='group'){
      draft.name=fields.name.value
      if(key==='group'){draft.manualGroup=true;draft.group=+value}
      else if(!draft.manualGroup)draft.group=suggestGroup(draft.name)
      if(!draft.manualStat)draft.stat=groups[draft.group][2][0]
      if(!draft.manualGoal){
        suggestGoal()
        fields.target.value=draft.target;fields.unit.value=draft.unit
      }
    }
    if(key==='stat'){draft.stat=+value;draft.manualStat=true}
    if(key==='target'||key==='unit'){
      draft.manualGoal=true;draft.target=+fields.target.value;draft.unit=fields.unit.value
    }
    repaint()
  }
  repaint()
}
async function submitQuest(complete){
  const start=firstDay(draft)
  const ok=await act(questAction(draft,complete),'Quête ajoutée'+(start===today?'':' · '+dateText(start)))
  if(ok){
    if(start!==selected)showDay(start)
    const row=$('.qcontent[data-id="'+(player.next-1)+'"]')
    row?.scrollIntoView?.({block:'nearest'})
  }
}
