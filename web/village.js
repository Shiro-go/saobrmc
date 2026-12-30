'use strict'

const residents=[
  ['Alba','Marchande','Acheter et vendre','ShoppingBag','#ffc57a','Je garde ta dernière vente de côté. Tu peux la reprendre au même prix tant que tu ne vends rien d’autre.'],
  ['Orso','Forgeron','Forger une pièce','Hammer','#ffa98c','Touche un ingrédient pour savoir où le trouver. Les plans les plus rares se débloquent à mesure que tu montes.'],
  ['Lys','Alchimiste','Préparer des élixirs','FlaskRound','#7df3c5','Mes élixirs agissent pendant ta prochaine chasse, même en groupe. Un seul à la fois. Les potions de soin, elles, vont dans ton sac.'],
  ['Hana','Aubergiste','Voir les contrats','ScrollText','#ffb3c9','Tes activités du journal comptent déjà. Passe me voir avant minuit pour tes primes du jour, et avant lundi pour celles de la semaine.'],
  ['Kaël','Pisteur','Primes et bestiaire','Target','#8fd5ff','J’ai des primes pour tes chasses en solo et en groupe. Mon carnet indique aussi où trouver chaque matériau.'],
  ['Iris','Archiviste','Choisir un titre','Medal','#d4c3ff','Chaque titre raconte un exploit. Celui que tu portes apparaît sur ta fiche, y compris pour tes amis.'],
  ['Rin','Maître d’armes','Entrer au dojo','Swords','#ff9aa7','Tu peux t’entraîner même au repos. Ici, pas de potions, de mise ni de récompense. Essaie une nouvelle technique sans risquer tes PV.'],
  ['Milo','Éleveur','Adopter un familier','Leaf','#c3ef8f','Ces petites bêtes veillent sur ton campement. Choisis qui te tiendra compagnie pendant tes activités.']
]
let residentId=null,festival=null
const portraitTile=id=>`<i aria-hidden="true" class="residentPic" style="--x:${id%4*100/3}%;--y:${id>=4?100:0}%"></i>`
const good=(id,size=34)=>`<i class="pixel good" style="width:${size}px;--x:${id%6*20}%;--y:${Math.floor(id/6)*100/3}%"></i>`
const gearPic=(id,size=42)=>gear[id][6]?good(gear[id][2],size):art(gear[id][2],size)
const tradePic=(kind,id,size)=>kind==='gear'?gearPic(id,size):good(kind==='stock'?id:8,size)
const readyCount=(contracts,hunt)=>contracts.filter(c=>c.hunt===hunt&&!c.claimed&&c.value>=c.max).length
const canCelebrate=()=>festival?.complete&&festival.mine&&!festival.paid
const off=disabled=>disabled?'disabled':''
function petAtCamp(){
  const [,id,hue]=Town.pets[player.town.pet]
  return '<div class="pet companion">'+sprite(id,96,hue)+'</div>'
}
function titleTag(id){
  if(!id)return ''
  return '<span class="honor">'+ico('Medal',16)+Town.titles(player,today)[id][0]+'</span>'
}
function visit(id){
  if(room||hot||player.fight)return
  residentId=id
  if(id===0)tab='sell'
  view='village'
  hide();render();window.scrollTo(0,0)
}
function village(){
  if(residentId!==null)return service(residentId)
  const jobs=Town.contracts(player,today),daily=readyCount(jobs,false)+Number(!!canCelebrate()),hunts=readyCount(jobs,true)
  const craftable=gear.filter((g,i)=>g[7]&&!player.bag.includes(i)&&g[6]<=player.stage+1&&Town.affordable(player,g[1],g[7])).length
  const badges={1:craftable,3:daily,4:hunts}
  const demand=Town.demand(today)
  return `<section class="townBanner">
    <span class="kicker">${ico('MapPin',16)} PLACE DU MARCHÉ</span>
    <h1>Bourg d’Aster</h1>
    ${button('visit',good(demand,29)+'<span>Recherché aujourd’hui<b>'+Atlas.materials[demand][0]+'</b></span>'+ico('ChevronRight'),'dayDeal row',0)}
  </section>
  <div class="residentsHead row"><h2>Habitants</h2><span class="push"></span>
    ${daily+hunts?button('visit',ico('ScrollText',16)+' '+(daily+hunts)+' prime'+(daily+hunts>1?'s':'')+' à retirer','pill',daily?3:4):money(player.gold)}</div>
  <section class="residents">${residents.map(([name,job,action,icon,color],i)=>
    button('visit',`<span class="sign">${portraitTile(i)}
      <span class="residentName"><span>${job}</span><b>${name}</b></span>
      ${badges[i]?'<span class="count">'+badges[i]+'</span>':''}</span>
      <span class="serviceLink row">${ico(icon,19)}${action}<span class="push">${ico('ChevronRight',16)}</span></span>`,'panel resident',i,'style="--tone:'+color+'"')).join('')}</section>`
}
function service(id){
  const [name,job,action,,color,quote]=residents[id]
  const pages=[tradePanel,forgePanel,brewPanel,()=>contractsPanel(false),()=>contractsPanel(true),titlesPanel,dojoPanel,petPanel]
  return `<div class="row shopHeader">${button('village',ico('ArrowLeft')+' Bourg d’Aster','secondary')}<span class="push"></span>${money(player.gold)}</div>
  <div class="workshop">
    <aside><section class="panel keeper" style="--tone:${color}">${portraitTile(id)}<div>
      <small>${job}</small><h2>${name}</h2><p>${quote}</p></div></section>
      ${errandButton(id)}
      ${[1,2].includes(id)?materialsPanel():''}
      ${id===3?button('home',ico('NotebookPen')+' Ouvrir le journal','secondary'):''}
      ${id===4?button('world',ico('Map')+' Partir en chasse','secondary')+button('battles',ico('History')+' Historique','secondary'):''}
      ${id===5?button('books',ico('BookMarked')+' Étudier le japonais','secondary'):''}
      ${id===6?button('techniques',ico('Sword')+' Mes techniques','secondary'):''}
    </aside>
    <div class="counter"><h1>${action}</h1>${pages[id]()}</div>
  </div>`
}
function ingredients(list,recipe=false){
  return '<span class="ingredients">'+list.map(([id,n])=>{
    const [name]=Atlas.materials[id],stock=player.town.stock[id]
    return button('source',good(id,25)+(recipe?stock+'/'+n:name+' × '+n),'component'+(recipe&&stock<n?' short':''),id,'title="'+name+' · Où en trouver ?" aria-label="'+name+' · '+stock+' en stock · '+n+' '+(recipe?'requis':'obtenus')+'"')
  }).join('')+'</span>'
}
function sources(id){
  const [name]=Atlas.materials[id]
  const groups=areas.map(({name,prey,boss},floor)=>{
    const matches=[...prey,boss].filter(key=>Town.drops(key).some(([i])=>i===id))
    if(!matches.length)return ''
    return `<div class="supply"><b>Palier ${floor+1} · ${name}</b>${floor>player.stage?' '+ico('Lock',15):''}
      <small>${matches.map(key=>Atlas.enemies[key].name).join(' · ')}</small></div>`
  })
  const jobs=Town.contracts(player,today).filter(c=>c.goods.some(([i])=>i===id))
  const trips=Town.trips(player,today).filter(row=>row[4].some(([i])=>i===id))
  modal(name,`<div class="row">${good(id,48)}<div>En stock · ${player.town.stock[id]}<small>Alba rachète l’unité pour ${Town.article(player,'stock',id,today).price} pièces</small></div></div>
    ${jobs.length?'<p>Contrats · '+jobs.map(c=>c.name).join(', ')+'</p>':''}${trips.length?'<p>Sortie du familier · '+trips.map(row=>row[0]).join(', ')+'</p>':''}<div class="list">${groups.join('')}</div>
    ${!player.fight&&!room?button('world',ico('Map')+' Ouvrir le monde','primary full'):''}`)
}
function materialsPanel(){
  return `<section class="panel stockPanel"><h2>Matériaux</h2><div class="stockGrid">${Atlas.materials.map(([name],id)=>
    button('source',good(id,30)+player.town.stock[id],'component',id,'title="'+name+'" aria-label="'+name+' · '+player.town.stock[id]+'"')).join('')}</div></section>`
}
function inventory(){
  return `<div class="pageTitle row"><h1>Inventaire</h1><span class="push"></span>${button('presets',ico('Shield')+' Ensembles','secondary')}${money(player.gold)}</div>
  <div class="layout marketLayout">${tradePanel()}
    <aside><section class="panel character center">${face(player,140)}<h2>${esc(player.name)}</h2>
      <p>${player.worn.map(i=>gear[i][0]+rankLabel(i)).join(' · ')}</p>${tonicTag()}</section>
      ${attributes(true)}${materialsPanel()}
      <div class="row">${button('visit',ico('Hammer')+' Forge','secondary full',1)}${button('visit',ico('FlaskRound')+' Alchimie','secondary full',2)}</div>
    </aside></div>`
}
function gearInfo(id){
  const [name,,,attr,,slot]=gear[id],bonus=G.gearBonus(player,id)
  return `<button class="expand gearInfo" data-act="compare" data-id="${id}" title="Comparer avec ton équipement"><b>${name}${rankLabel(id)} ${ico('Info',14)}</b><small>${slot} · +${bonus} ${stats[attr][0]}</small></button>`
}
function tradePanel(){
  const tabs=[['gear','Backpack','Sac'],['shop','ShoppingBag','Acheter'],['sell','Coins','Vendre']]
  return `<section class="panel market"><div class="tabs row">${tabs.map(([key,icon,label])=>
    button(key,ico(icon)+label,'secondary '+(key===tab?'active':''))).join('')}</div>
    ${tab==='sell'?sellList():equipmentList(tab==='shop')}</section>`
}
function equipmentList(shop){
  const goods=gear.map((g,id)=>{
    const [,price,,,,,tier=1,recipe]=g,equipped=player.worn.includes(id),owned=player.bag.includes(id)
    if(shop?(!price||owned||recipe):!owned)return ''
    const locked=player.stage+1<tier
    const action=shop?(locked?'<span class="pill">'+ico('Lock',14)+' P. '+tier+'</span>':
      button('buy',money(price),'secondary',id,off(player.gold<price))):
      equipped?(id?button('unequip','Retirer','secondary',id):'<span class="pill">Équipé</span>'):button('equip','Équiper','secondary',id)
    return `<div class="entry row">${gearPic(id)}${gearInfo(id)}${action}</div>`
  }).join('')
  return `<div class="entry row">${good(8,42)}<div class="expand"><b>Potion de soin × ${player.pots}</b><small>Restaure 30 % des PV</small></div>
    ${shop?button('potion',money(12),'secondary','',off(player.gold<12)):''}</div>${goods}
    ${!shop?'<div class="entry row">'+button('visit',ico('Hammer')+' Forge','secondary full',1)+button('visit',ico('FlaskRound')+' Alchimie','secondary full',2)+'</div>':''}`
}
function sellList(){
  const {sale}=player.town
  const row=(kind,id)=>{
    const {name,count,price}=Town.article(player,kind,id,today)
    if(!count)return ''
    const special=kind==='stock'&&id===Town.demand(today)
    const detail=special?'Prix majoré aujourd’hui':kind==='gear'?'Équipement':'Prix à l’unité'
    return `<div class="entry row">${tradePic(kind,id,40)}<div class="expand"><b>${name}${count>1?' × '+count:''}</b>
      <small class="${special?'bonusPrice':''}">${detail}</small></div>
      ${button('offer',money(price)+ico('ChevronRight',14),'secondary',kind+'-'+id,'aria-label="Vendre '+name+' · '+price+' pièces par unité"')}</div>`
  }
  const last=sale?Town.article(player,sale.kind,sale.id,today):null
  const blocked=sale?.kind==='gear'&&player.bag.includes(sale.id)
  const rows=player.bag.filter(id=>gear[id][1]).map(i=>row('gear',i)).join('')+
    Atlas.materials.map((_,i)=>row('stock',i)).join('')+row('potion',0)
  return `${last?`<div class="buyback row"><div class="expand"><b>${last.name} × ${sale.qty}</b>
    <small>${blocked?'Déjà dans le sac':'Disponible jusqu’à la prochaine vente'}</small></div>
    ${button('buyback','Racheter '+money(sale.total),'secondary','',off(blocked||player.gold<sale.total))}</div>`:''}
    <p class="marketHelp">La lame de départ, les trophées de boss et les objets équipés restent dans ton sac. Retire une pièce pour la vendre.</p>
    ${rows||'<p class="center">Rien à vendre pour le moment.</p>'}`
}
function offer(code,qty=1){
  const [kind,raw]=code.split('-'),id=+raw
  const {name,count,price}=Town.article(player,kind,id,today)
  qty=Math.max(1,Math.min(qty,count))
  const total=qty*price
  modal('Vendre à Alba',`<div class="saleItem row">${tradePic(kind,id,56)}<span><b>${name}</b><small>${price} pièces par unité · ${count} en stock</small></span></div>
    ${count>1?`<div class="saleQty row">
      ${button('quantity',ico('Minus'),'secondary',code+'-'+(qty-1),'aria-label="Une de moins" '+off(qty===1))}
      <input id="saleCount" type="number" inputmode="numeric" min="1" max="${count}" value="${qty}" aria-label="Quantité à vendre" required>
      ${button('quantity',ico('Plus'),'secondary',code+'-'+(qty+1),'aria-label="Une de plus" '+off(qty===count))}
      ${button('quantity','Tout','secondary',code+'-'+count,off(qty===count))}</div>`:''}
    <p>${player.town.sale?'Cette vente remplacera la précédente dans le rachat.':'Tu pourras racheter ce lot jusqu’à ta prochaine vente.'}</p>
    <div class="row saleConfirm">${button('dismiss','Annuler','secondary')}${button('confirmSale','Vendre × '+qty+' · '+money(total),'primary full',code+'-'+qty+'-'+total)}</div>`)
  if(count>1)$('#saleCount').oninput=e=>{
    const input=e.target,n=input.valueAsNumber,ok=input.validity.valid&&Number.isInteger(n)
    const confirm=$('[data-act="confirmSale"]')
    confirm.disabled=!ok
    confirm.innerHTML=ok?'Vendre × '+n+' · '+money(price*n):'Quantité invalide'
    if(ok)confirm.dataset.id=code+'-'+n+'-'+price*n
    const less=input.previousElementSibling,more=input.nextElementSibling
    less.disabled=!ok||n<=1;more.disabled=!ok||n>=count
    more.nextElementSibling.disabled=n===count
    less.dataset.id=code+'-'+(n-1);more.dataset.id=code+'-'+(n+1)
  }
}
function tonicTag(){
  const tonic=player.town.tonic
  if(!tonic)return ''
  const [name,effect]=Town.brews[tonic]
  return '<span class="tonic row">'+good(tonic+8,26)+name+' · '+effect+'</span>'
}
function recipeItem(pic,info,cost,recipe,action){
  return `<article class="panel recipe"><div class="row">${pic}${info}${money(cost)}</div>
    <div class="row craft">${ingredients(recipe,true)}${action}</div></article>`
}
function rankLabel(id){
  const rank=player.town.ranks[id]
  return rank?' · '+['','I','II','III'][rank]:''
}
function upgradeCard(id){
  const next=Town.improvement(player,id)
  const head=gearPic(id,52)+gearInfo(id)
  if(!next)return `<article class="panel recipe"><div class="row">${head}</div><span class="pill">${ico('Check')} Plan au rang maximal</span></article>`
  const {cost,recipe,rank,bonus,floor}=next
  const action=floor>player.stage+1?'<span class="pill">Palier '+floor+'</span>':
    button('improve','Améliorer','primary',id+'-'+rank,off(!Town.affordable(player,cost,recipe)))
  return `<article class="panel recipe"><div class="row">${head}${money(cost)}</div>
    <div class="nextRank">Rang ${['','I','II','III'][rank]} · +${G.gearBonus(player,id)} → +${bonus} ${stats[gear[id][3]][0]}</div>
    <div class="row craft">${ingredients(recipe,true)}${action}</div></article>`
}
function forgePanel(){
  const list=gear.map((g,id)=>{
    const [,price,,,,,tier,recipe]=g
    if(!recipe)return ''
    if(player.bag.includes(id))return upgradeCard(id)
    const label=player.stage+1<tier?'Palier '+tier:null
    const action=label?'<span class="pill">'+label+'</span>':button('forge','Forger','primary',id,off(!Town.affordable(player,price,recipe)))
    return recipeItem(gearPic(id,52),gearInfo(id),price,recipe,action)
  }).join('')
  return `<small>Après fabrication, améliore chaque plan jusqu’au rang III. Chaque rang ajoute 5 % au bonus de base et reste acquis après une vente.</small><div class="recipeGrid">${list}</div>`
}
function brewPanel(){
  return `${tonicTag()}<div class="recipeGrid">${Town.brews.map(([name,detail,cost,recipe],id)=>{
    const active=id>0&&player.town.tonic
    const action=button('brew',active?'Élixir actif':id?'Boire':'Préparer','primary',id,off(active||!Town.affordable(player,cost,recipe)))
    return recipeItem(good(id+8,51),'<div class="expand"><b>'+name+'</b><small>'+detail+'</small></div>',cost,recipe,action)
  }).join('')}</div>`
}
function meter(value,max){
  return `<div class="row progress"><div class="track"><i style="width:${Math.min(100,value*100/max)}%"></i></div><b>${Math.min(value,max)} / ${max}</b></div>`
}
function festivalPanel(){
  if(!festival)return ''
  const {goal,minPlayers,coins,goods}=Town.festival
  const {lights,people,lit,paid,complete}=festival
  const done=Town.journal(player,today).complete>0
  const label=paid?'Prime reçue':canCelebrate()?'Retirer la prime':lit?'Lanterne allumée':'Allumer ma lanterne'
  return `<article class="panel festival">
    <div class="row"><h2>${ico('Flame')} Fête des lanternes</h2><span class="pill push">Collectif</span></div>
    <p>Ensemble, allumez ${goal} lanternes avec au moins ${minPlayers} joueurs d’ici dimanche soir. Chacun peut en allumer une par jour après avoir terminé une activité. Seuls les totaux sont partagés.</p>
    ${meter(lights,goal)}
    <small>${people} participant${people>1?'s':''} · ${complete?'Objectif atteint':!done&&!lit?'Termine une activité pour participer':lit?'Ta lanterne brille jusqu’à la fin de la semaine':'Ta lanterne est prête'}</small>
    <div class="row payout">${money(coins)}${ingredients(goods)}
      ${button(canCelebrate()?'celebrate':'light',label,paid||lit&&!canCelebrate()?'secondary':'primary','',off(paid||!canCelebrate()&&(lit||!done)))}</div>
    </article>`
}
function contractsPanel(hunt){
  const list=Town.contracts(player,today).filter(c=>c.hunt===hunt)
  const rows=weekly=>list.filter(c=>c.weekly===weekly).map(c=>{
    const ready=c.value>=c.max&&!c.claimed
    return `<div class="entry contract">
      <b>${c.name}</b><small>${c.detail}</small>
      ${c.claimed?'':meter(c.value,c.max)}
      <div class="row payout">${money(c.coins)}${ingredients(c.goods)}
        ${button('claim',c.claimed?'Reçue':ready?'Retirer':'En cours',ready?'primary':'secondary',c.id,off(!ready))}</div>
      </div>`
  }).join('')
  return `${hunt?button('bestiary',ico('BookOpen')+' Consulter le bestiaire · '+player.wins.filter(Boolean).length+' / '+Atlas.enemies.length,'secondary full'):festivalPanel()}
    <section class="panel missions">${heading('Sun','Aujourd’hui')}${rows(false)}</section>
    <section class="panel missions">${heading('CalendarDays','Cette semaine')}${rows(true)}</section>`
}
function bestiary(practice=false){
  const help=practice?'Tu commences en pleine forme et sans consommables. Aucun butin, aucune perte et aucun temps de repos.':
    'Consulte une fiche pour découvrir les techniques et le butin de chaque espèce.'
  modal(practice?'Simuler une chasse':'Bestiaire',`<p>${help}</p>
    ${areas.slice(0,player.stage+1).map(({name,prey,boss},i)=>{
      const ids=[...prey,boss].filter(id=>!practice||F.unlocked(player,id))
      const wins=ids.filter(j=>player.wins[j]).length
      return `<details class="beasts" ${i===player.stage?'open':''}><summary>Palier ${i+1} · ${name} <span>${wins}/${ids.length}</span></summary>
        ${ids.map(id=>{
          const m=F.monster(id)
          const status=practice?'Niv. '+m.lv+' · '+m.max+' PV':player.wins[id]+' victoire'+(player.wins[id]>1?'s':'')
          return button(practice?'simulate':'foeInfo',sprite(m.sprite,48,m.hue)+'<span class="expand">'+m.name+'<small>'+status+'</small></span>'+ico(practice?'Swords':'ChevronRight',16),'item row',id)
        }).join('')}</details>`
    }).join('')}`,true)
}
function titlesPanel(){
  const list=Town.titles(player,today)
  return `<section class="panel distinctions">${heading('Trophy','Collection','<span class="pill">'+list.slice(1).filter(([,,v,m])=>v>=m).length+' / '+(list.length-1)+'</span>')}
    ${list.map(([name,detail,value,max],id)=>{
      const active=player.town.title===id,open=value>=max
      return `<div class="entry row">${ico(active?'Medal':open?'Star':'Lock',20)}<div class="expand"><b>${name}</b>
        <small>${detail}${id?' · '+Math.min(max,value)+' / '+max:''}</small></div>
        ${active?'<span class="pill">Actif</span>':open?button('title',id?'Porter':'Masquer','secondary',id):''}</div>`
    }).join('')}</section>`
}
function dojoPanel(){
  return `${button('simulations',ico('Target',22)+'<span class="expand"><b>Simuler une chasse</b><small>Rejouer les rencontres accessibles, boss compris</small></span>'+ico('ChevronRight'),'panel row errand')}
  <section class="panel lessons">${F.lessons.map(([name,title,pattern,tip],i)=>{
    const mentor=[1,4,2,6,6][i]
    return `<div class="entry row">${portraitTile(mentor)}<div class="expand"><small>Leçon ${i+1} · ${name}</small>
      <b>${title}</b><small>${tip}</small></div>${button('lesson','Défier','secondary',i)}</div>`
  }).join('')}</section>`
}
function petPanel(){
  const trip=player.town.trip
  const back=trip?.day===today
  const who=Town.pets[back?trip.pet:player.town.pet][0]
  return `${button('petTrips',ico('Compass',24)+'<span class="expand"><b>Sortie du jour</b><small>'+
    (back?who+' a rapporté des matériaux · Voir le butin':'Choisis où envoyer '+who+' après tes activités')+'</small></span>'+ico('ChevronRight'),'panel row errand')}
    <div class="adoption">${Town.companions(player,today).map(({name,sprite:id,hue,hint,open},i)=>{
    const current=i===player.town.pet
    return `<article class="panel center">${sprite(id,104,hue)}<h2>${name}</h2><small>${hint}</small>
      ${button('pet',current?'Au camp':open?'Choisir':ico('Lock',15)+' Verrouillé',current?'primary':'secondary',i,off(!open||current))}</article>`
  }).join('')}</div>`
}
function villageClick(key,raw){
  const id=+raw
  switch(key){
    case 'visit':return visit(id)
    case 'errand':return errandModal(id)
    case 'compare':return comparePiece(id)
    case 'presets':return presets()
    case 'saveSet':return saveOutfit(id)
    case 'useSet':return act({type:key,id},'Ensemble '+(id+1)+' équipé.')
    case 'petTrips':return petTrips()
    case 'forage':return act({type:key,id,day:today},'Matériaux rapportés au camp !')
    case 'advance':return collectStep(raw)
    case 'banners':return bannerGallery()
    case 'banner':return act({type:'banner',id},id?'Bannière équipée.':'Bannière retirée.')
    case 'planDomain':
      navigate('home')
      add()
      $('#group').value=String(id);$('#group').onchange()
      return
    case 'gear':case 'shop':case 'sell':tab=key;return render()
    case 'source':return sources(id)
    case 'offer':return offer(raw)
    case 'quantity':{
      const [kind,index,qty]=raw.split('-')
      return offer(kind+'-'+index,+qty)
    }
    case 'confirmSale':{
      const [kind,index,qty,total]=raw.split('-')
      return act({type:'sell',kind,id:+index,qty:+qty,quote:+total},'Vente terminée · +'+total+' pièces')
    }
    case 'buyback':return act({type:key},'Lot récupéré')
    case 'improve':{
      const [piece,rank]=raw.split('-').map(Number)
      return act({type:key,id:piece,rank},'Plan amélioré · '+gear[piece][0])
    }
    case 'forge':return act({type:key,id},gear[id][0]+' rejoint ton sac.')
    case 'brew':return act({type:key,id},id?'Élixir actif pour la prochaine chasse.':'Potion ajoutée au sac.')
    case 'claim':return act({type:key,id},'Prime reçue · '+Town.contracts(player,today)[id].name)
    case 'title':return act({type:key,id},id?'Titre équipé':'Titre retiré')
    case 'pet':return act({type:key,id},Town.pets[id][0]+' t’attend au camp.')
    case 'light':case 'celebrate':return act({type:key,week:festival.week},key==='light'?'Lanterne allumée !':'Prime collective reçue !')
    case 'bestiary':return bestiary()
    case 'simulations':return bestiary(true)
    case 'simulate':return simulate(id)
    case 'lesson':return enterDojo(F.training(player,id))
    default:return false
  }
}

function profileScene(banner,body){
  if(!banner)return body
  const i=banner-1
  return `<div class="profileScene" style="--x:${i%2*100}%;--y:${Math.floor(i/2)*100/3}%">${body}</div>`
}
function errandButton(id){
  const step=Town.story(player,id,today)
  const status=step.done?'Bannière débloquée':step.value>=step.max?'Étape terminée':step.name
  return button('errand',ico(step.done?'Palette':'ScrollText',20)+`<span class="expand"><b>Quête · ${step.stage}/3</b><small>${status}</small></span>`+ico('ChevronRight',18),'panel row errand',id)
}
function errandModal(id){
  const step=Town.story(player,id,today)
  const {banner,stage,done,name,line,detail,value,max,goods,domains}=step
  const reward=profileScene(id+1,'<b>'+banner+'</b>')
  if(done)return modal('Quête terminée',reward+'<p>'+residents[id][0]+' t’offre cette bannière. Tu peux la changer à tout moment dans Personnage.</p>'+
    (player.town.banner===id+1?button('banners','Mes bannières','secondary full'):button('banner','Porter cette bannière','primary full',id+1)))
  const suggestions=value<max&&domains.length?`<div class="planLinks">${domains.map(g=>button('planDomain',ico('Plus',15)+' '+groups[g][0],'secondary',g)).join('')}</div>`:''
  modal(residents[id][0]+' · Étape '+(stage+1)+' sur 3',`<article class="errandBody">
    ${reward}<h2>${name}</h2><p>« ${line} »</p><b>${detail}</b>
    ${meter(value,max)}${suggestions}
    ${goods?ingredients(goods):'<span class="honor">'+ico('Palette')+' Bannière · '+banner+'</span>'}
    ${button('advance',value>=max?'Terminer l’étape':'En cours','primary full',id+'-'+stage,off(value<max))}
    <small>Progression automatique, sans date limite. La bannière se débloque à la troisième étape.</small></article>`)
}
async function collectStep(code){
  const [id,stage]=code.split('-').map(Number)
  if(await act({type:'advance',id,stage},stage===2?'Bannière débloquée !':'Étape terminée.'))errandModal(id)
}
function bannerGallery(){
  const {chapters,banner}=player.town
  modal('Mes bannières',`<p>Termine les trois étapes de la quête d’un habitant pour obtenir son décor. Ta bannière apparaît sur ta fiche et chez tes amis.</p>
    <div class="bannerGrid">${Town.stories.map(([name],i)=>{
      const open=chapters[i]===3
      const label=banner===i+1?'Équipée':open?'Porter':residents[i][0]+' · '+chapters[i]+'/3'
      return button(open?'banner':'visit',profileScene(i+1,`<b>${name}</b><span>${ico(open?'Palette':'Lock',15)} ${label}</span>`),'bannerTile',open?i+1:i,off(banner===i+1))
    }).join('')}</div>
    ${banner?button('banner','Retirer ma bannière','subtle full',0):''}`,true)
}

function comparePiece(id){
  const [name,price,,,,slot,tier=1,recipe]=gear[id],bonus=G.gearBonus(player,id)
  const current=player.worn.find(other=>gear[other][5]===slot)
  const worn=player.worn.filter(j=>j!==current).concat(id)
  const copy={...player,worn}
  const before=G.hero(player,today),after=G.hero(copy,today),values=G.progress(copy,today).values
  const delta=(key,a,b)=>a===b?'':`<div class="row"><span class="expand">${key}</span>${a} ${ico('ArrowRight',15)} <b class="${b>a?'gain':'short'}">${b}</b></div>`
  const impact=stats.map(([label],i)=>delta(label,pr.values[i],values[i])).join('')+
    [['max','PV max.'],['energy','END max.'],['attack','Attaque'],['def','Défense']].map(([key,label])=>delta(label,before[key],after[key])).join('')
  const owned=player.bag.includes(id),locked=player.stage+1<tier
  let action=''
  if(current!==id){
    if(owned)action=button('equip','Équiper','primary full',id)
    else if(locked)action='<span class="pill">Palier '+tier+' requis</span>'
    else if(recipe)action=button('forge','Forger · '+price+' pièces','primary full',id,off(!Town.affordable(player,price,recipe)))
    else if(price)action=button('buy','Acheter · '+price+' pièces','primary full',id,off(player.gold<price))
  }
  if(owned&&current!==id&&price>0)action+=button('offer','Vendre · '+Math.floor(price/2)+' pièces','secondary full','gear-'+id)
  modal(name+rankLabel(id),`<div class="row saleItem">${gearPic(id,52)}<div><b>${slot} · +${bonus} ${stats[gear[id][3]][0]}</b>
    <small>${current===id?'Actuellement équipé':current===undefined?'Emplacement libre':'Remplace '+gear[current][0]}</small></div></div>
    ${impact?'<p>Si tu équipes cette pièce</p><div class="deltas">'+impact+'</div>':''}
    ${recipe&&!owned?ingredients(recipe,true):''}<div class="row bot">${action}</div>`)
}
function presets(){
  modal('Mes ensembles',`<p>Enregistre ta classe, tes techniques et les objets que tu portes. Tu peux changer d’ensemble entre les combats.</p>
    ${player.town.sets.map((set,id)=>{
      const issue=set&&Town.setStatus(player,set,pr.lv)
      return `<article class="outfit">
        <b>Ensemble ${id+1} · ${set?classes[set.job][0]:'Vide'}</b>
        ${set?`<div class="row outfitGear">${set.worn.map(j=>gearPic(j,35)).join('')}<small>${set.worn.map(j=>gear[j][0]).join(' · ')}</small></div>
          <small>${set.slots.map(i=>F.moves[i][0]).join(' · ')}</small>${issue?'<small class="short">'+issue+'</small>':''}`:''}
        <div class="row bot">${button('saveSet',set?'Remplacer':'Enregistrer','secondary',id)}
        ${set?button('useSet','Équiper','primary',id,off(issue)):''}</div></article>`
    }).join('')}`)
}
async function saveOutfit(id){
  if(player.town.sets[id]&&!confirm('Remplacer cet ensemble par ta configuration actuelle ?'))return
  if(await act({type:'saveSet',id},'Ensemble enregistré.'))presets()
}
function petTrips(){
  const trip=player.town.trip,back=trip?.day===today
  const [name,id,hue]=Town.pets[back?trip.pet:player.town.pet]
  const list=Town.trips(player,today)
  const detail=back?name+' a terminé sa sortie. Prochain départ demain.':
    'Tes activités du jour ouvrent des pistes à '+name+'. Choisis une seule destination. Ton familier rapporte le butin immédiatement.'
  modal('Sortie du jour',`<div class="row">${sprite(id,86,hue)}<p>${detail}</p></div>
    <div class="trails">${list.map(([place,goal,value,max,goods,land],i)=>{
      if(back&&trip.route!==i)return ''
      return `<section class="panel"><div class="landscape land${land}"><b>${place}</b></div><div class="trailContent">
        ${back?'':`<small>${goal}</small>${meter(value,max)}`}
        ${ingredients(goods)}
        ${back?'':button('forage','Explorer','primary full',i,off(value<max))}</div></section>`
    }).join('')}</div>`,true)
}

function simulate(id){
  enterDojo(F.simulation(player,id))
}
function enterDojo(battle){
  if(player.fight||room||hot&&!hot.end)return
  hot=battle;view='village';residentId=6
  seat=0;curtain=false;hiddenMove=null
  hide();render();window.scrollTo(0,0)
}
