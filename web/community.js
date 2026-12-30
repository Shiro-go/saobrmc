'use strict'

let community=null,portraitDraft
const unread=()=>community?community.received.length+community.invites.length:0
function portraitSrc(p){
  if(p.portrait)return './api/portrait/'+p.portrait.owner+'?v='+p.portrait.version
  return p.picture||''
}
function face(p,size){
  const src=portraitSrc(p)
  return src?'<img class="customFace" width="'+size+'" height="'+size+'" alt="" src="'+esc(src)+'">':sprite(p.avatar,size)
}
function portraitEditor(){
  portraitDraft=undefined
  return `<div class="pictureEdit row">
    <span id="picturePreview">${face(player,72)}</span>
    <div class="expand"><label class="secondary upload">${ico('Upload')} Importer un portrait
      <input id="pictureFile" type="file" accept="image/png,image/jpeg,image/webp"></label>
      <button type="button" class="subtle" id="removePicture" ${portraitSrc(player)?'':'hidden'}>Retirer le portrait</button>
    </div>
    </div><small id="pictureStatus" role="status">PNG, JPEG ou WebP · 5 Mo max. Le portrait est recadré au centre. Le sprite ci-dessous reste animé en combat.</small>`
}
function bindPortrait(){
  const field=$('#pictureFile'),remove=$('#removePicture'),status=$('#pictureStatus')
  const submit=$('#appearance').querySelector('.primary')
  const display=$('#picturePreview')
  remove.onclick=()=>{
    portraitDraft=null;field.value='';remove.hidden=true
    display.innerHTML=sprite(player.avatar,72)
    status.textContent='Enregistre pour revenir au portrait du jeu.'
  }
  field.onchange=async()=>{
    const file=field.files[0]
    if(!file)return
    let url
    try{
      field.disabled=remove.disabled=submit.disabled=true
      G.requireThat(['image/png','image/jpeg','image/webp'].includes(file.type)&&file.size<=5000000,'Choisis une image PNG, JPEG ou WebP de moins de 5 Mo.')
      const img=new Image()
      url=URL.createObjectURL(file)
      img.src=url
      await img.decode()
      if(!field.isConnected)return
      const w=img.naturalWidth,h=img.naturalHeight,side=Math.min(w,h)
      G.requireThat(side&&w*h<=32000000,'Image trop grande. Réduis sa résolution.')
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=128
      const ctx=canvas.getContext('2d')
      ctx.imageSmoothingEnabled=side>128
      ctx.drawImage(img,(w-side)/2,(h-side)/2,side,side,0,0,128,128)
      portraitDraft=G.picture(canvas.toDataURL('image/png'))
      display.innerHTML=face({picture:portraitDraft},72)
      remove.hidden=false
      status.textContent='Aperçu 128 × 128 · enregistre pour appliquer ton portrait.'
    }catch(e){
      status.textContent=e.name==='Error'?e.message:'Impossible de lire cette image.'
      field.value=''
    }finally{
      if(url)URL.revokeObjectURL(url)
      field.disabled=remove.disabled=submit.disabled=false
    }
  }
}
async function exportPlayer(p){
  if(!p.portrait)return p
  const response=await fetch(portraitSrc(p))
  if(!response.ok)throw Error('Export du portrait impossible.')
  const bytes=new Uint8Array(await response.arrayBuffer())
  let s=''
  for(const n of bytes)s+=String.fromCharCode(n)
  const {portrait,...copy}=p
  return {...copy,picture:G.picture('data:image/png;base64,'+btoa(s))}
}

function friendName(p){
  return `<div class="row friendName">${face(p,54)}<span><b>${esc(p.name)}</b><small>#${p.id}${p.lv?' · '+classes[p.job][0]+' · Niv. '+p.lv:''}</small></span></div>`
}
function contactActions(p){
  return `<div class="friendActions">
    ${button('friendCard',ico('UserRound')+' Profil','secondary',p.id)}
    ${button('friendHunt',ico('Users')+' Inviter','primary',p.id)}
    ${button('friendDuel',ico('Swords')+' Duel','secondary',p.id)}
  </div>`
}
function friends(){
  if(!community)return '<p>La liste d’amis est indisponible sur ce serveur.</p>'
  const {received,sent,invites,friends:list,id}=community
  const pending=invites.map(item=>`<div class="contact"><div><b>${esc(item.name)}</b><small>${locationName(item.id)} · jusqu’à ${new Date(item.expires).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})}</small></div>
    <div class="row">${button('acceptInvite','Rejoindre','primary',item.code)}${button('declineInvite','Refuser','secondary',item.code)}</div></div>`).join('')
  const requests=received.map(p=>`<div class="contact">${friendName(p)}<div class="row">${button('acceptFriend','Accepter','primary',p.id)}${button('removeFriend','Refuser','secondary',p.id)}</div></div>`).join('')
  return `<div class="pageTitle row"><h1>Amis</h1><span class="pill">Mon numéro · #${id}</span></div>
    <div class="community">
    <section class="panel pad">${heading('Users','Ajouter un ami')}
      <form id="friendForm" class="row"><input name="name" aria-label="Pseudo de connexion ou numéro" required maxlength="20" placeholder="Pseudo ou #42">
      <button class="primary">${ico('Plus')} Ajouter</button></form>
      <small>Utilise son pseudo de connexion ou son numéro. Tes amis voient ton profil et ton portrait. Ton journal reste privé.</small>
    </section>
    ${pending||requests?'<section class="panel pad">'+heading('Users','Invitations et demandes')+pending+requests+'</section>':''}
    <section class="panel pad">${heading('UserRound','Mes amis · '+list.length)}
      ${list.map(p=>'<div class="contact">'+friendName(p)+contactActions(p)+'</div>').join('')||'<p>Ajoute un ami pour l’inviter à chasser ou le défier en duel.</p>'}
    </section>
    ${sent.length?'<section class="panel pad">'+heading('Clock3','Demandes envoyées')+sent.map(p=>'<div class="contact">'+friendName(p)+button('removeFriend','Annuler','secondary',p.id)+'</div>').join('')+'</section>':''}
    </div>`
}
function friendCard(id){
  const p=community.friends.find(p=>p.id===id)
  if(!p)return
  modal('Fiche de joueur',`${profileScene(p.banner,friendName(p))}${titleTag(p.title)}<p>Palier ${p.stage+1} · ${areas[p.stage].name}</p>
    <div class="friendStats">${stats.map(([name,icon,color],i)=>'<div class="row"><span style="color:'+color+'">'+ico(icon)+'</span>'+name+'<b class="push">'+p.values[i]+'</b></div>').join('')}</div>
    <p>${p.worn.map(i=>gear[i][0]).join(' · ')}</p>
    <div class="friendActions">${button('friendHunt','Inviter à chasser','primary',id)}${button('friendDuel','Duel','secondary',id)}</div>
    ${button('unfriend','Retirer de mes amis','subtle',id)}`)
}
function friendHunt(id){
  if(recovering())return toast('Repos en cours · '+restClock())
  const f=community.friends.find(p=>p.id===id)
  if(!f)return
  modal('Inviter '+esc(f.name),`<p>Choisis un palier accessible à tous les deux. L’adversaire sera tiré au départ.</p>
    ${areas.slice(0,Math.min(f.stage,player.stage)+1).map(({name},floor)=>button('sendHunt',ico('MapPin')+' Palier '+(floor+1)+' · '+name,'item row',floor,'data-uid="'+id+'"')).join('')}`)
}
function chooseInvite(){
  const list=community.friends.filter(p=>!room.members.includes(p.id)&&!room.pending.includes(p.id))
  modal('Inviter un ami',list.length?list.map(p=>button('inviteFriend',friendName(p)+ico('Plus'),'item row',p.id)).join(''):'<p>Aucun autre ami à inviter. Tu peux aussi partager le code du salon.</p>')
}
function syncCommunity(next){
  const changed=JSON.stringify(community)!==JSON.stringify(next)
  community=next
  if(!changed||!player||room||player.fight||hot)return
  const badge=$('#friendCount')
  if(badge){badge.hidden=!unread();badge.textContent=unread()}
  if(view==='friends'&&!dlg.open){
    const field=$('#friendForm')?.elements?.name
    const focused=field&&field===document.activeElement
    render()
    if(field){
      const input=$('#friendForm').elements.name
      input.value=field.value
      if(focused){input.focus({preventScroll:true});input.setSelectionRange(field.selectionStart,field.selectionEnd)}
    }
  }
}
