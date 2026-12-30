'use strict'
const G=require('./web/core')
const Fight=require('./web/fight')
const {requireThat:check}=G
const ttl=10*60*1000

// Les actions sont exécutées dans la transaction du serveur de jeu.
module.exports=function social(db,read,load){
  db.exec(`
    CREATE TABLE IF NOT EXISTS contacts(
      a INTEGER NOT NULL, b INTEGER NOT NULL, sender INTEGER NOT NULL,
      accepted INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(a,b), CHECK(a<b));
    CREATE TABLE IF NOT EXISTS invites(
      room TEXT NOT NULL, sender INTEGER NOT NULL, recipient INTEGER NOT NULL,
      expires INTEGER NOT NULL, PRIMARY KEY(room,recipient));
    CREATE INDEX IF NOT EXISTS by_recipient ON invites(recipient);
  `)
  const sql=s=>db.prepare(s)
  const pair=(a,b)=>a<b?[a,b]:[b,a]
  const link=(a,b)=>sql('SELECT * FROM contacts WHERE a=? AND b=?').get(...pair(a,b))
  const friends=(a,b)=>!!link(a,b)?.accepted
  const portrait=(p,id)=>p.picture?{owner:id,version:p.pictureRev}:null
  // Les fiches sont demandées à chaque synchronisation, même sans changement.
  const cards=new Map()
  function friendCard(id,p,day){
    const cached=cards.get(id)
    if(cached?.revision===p.revision&&cached.day===day)return cached.value
    const {lv,values}=G.progress(p,day)
    const value={id,name:p.name,avatar:p.avatar,lv,values,job:p.job,stage:p.stage,worn:p.worn,title:p.town.title,banner:p.town.banner,portrait:portrait(p,id)}
    cards.set(id,{revision:p.revision,day,value})
    return value
  }
  function contact(id,action){
    const type=action.type
    if(type==='addFriend'){
      const key=G.label(action.name,20).normalize('NFKC').toLowerCase()
      const row=/^#\d+$/.test(key)?sql('SELECT id FROM players WHERE id=?').get(+key.slice(1)):
        sql('SELECT id FROM players WHERE login=?').get(key)
      check(row&&row.id!==id,'Joueur introuvable. Utilise son numéro ou son pseudo de connexion.')
      check(!link(id,row.id),'Vous êtes déjà amis ou une demande est en cours.')
      sql('INSERT INTO contacts(a,b,sender) VALUES(?,?,?)').run(...pair(id,row.id),id)
      return
    }
    const uid=G.integer(action.uid,1,Number.MAX_SAFE_INTEGER)
    const relation=link(id,uid)
    check(relation,'Aucune relation avec ce joueur.')
    if(type==='acceptFriend'){
      check(!relation.accepted&&relation.sender!==id,'Seul le destinataire peut accepter.')
      sql('UPDATE contacts SET accepted=1 WHERE a=? AND b=?').run(...pair(id,uid))
    }else{
      check(type==='removeFriend')
      sql('DELETE FROM contacts WHERE a=? AND b=?').run(...pair(id,uid))
      sql('DELETE FROM invites WHERE (sender=? AND recipient=?) OR (sender=? AND recipient=?)').run(id,uid,uid,id)
    }
  }
  function invite(id,uid,room){
    G.integer(uid,1,Number.MAX_SAFE_INTEGER)
    check(friends(id,uid),'Vous devez être amis.')
    check(room.ids[0]===id&&!room.fight,'Seul l’hôte peut inviter avant le départ.')
    check(!room.ids.includes(uid)&&room.ids.length<(room.id===-1?2:4),'Salon complet ou ami déjà présent.')
    check(room.id===-1||Fight.canEnter(read(uid),room.id),'Cet ami se repose ou n’a pas encore accès à cette rencontre.')
    const now=Date.now()
    sql('DELETE FROM invites WHERE expires<=?').run(now)
    check(!sql('SELECT 1 FROM invites WHERE room=? AND recipient=?').get(room.code,uid),'Invitation déjà envoyée.')
    sql('INSERT INTO invites VALUES(?,?,?,?)').run(room.code,id,uid,now+ttl)
  }
  const dismiss=(id,code)=>sql('DELETE FROM invites WHERE recipient=? AND room=? RETURNING *').get(id,code)
  function respond(id,code){
    check(typeof code==='string')
    const row=dismiss(id,code)
    check(row&&row.expires>Date.now()&&friends(id,row.sender),'Invitation expirée.')
  }
  const clearRoom=code=>sql('DELETE FROM invites WHERE room=?').run(code)
  const pending=code=>sql('SELECT recipient FROM invites WHERE room=? AND expires>?').all(code,Date.now()).map(row=>row.recipient)
  function state(id){
    const result={id,friends:[],received:[],sent:[],invites:[]}
    const day=G.day()
    for(const row of sql('SELECT * FROM contacts WHERE a=? OR b=?').all(id,id)){
      const uid=row.a===id?row.b:row.a,p=read(uid)
      if(!row.accepted){
        result[row.sender===id?'sent':'received'].push({id:uid,name:p.name,avatar:p.avatar})
        continue
      }
      result.friends.push(friendCard(uid,p,day))
    }
    for(const row of sql('SELECT * FROM invites WHERE recipient=? AND expires>?').all(id,Date.now())){
      const r=load(row.room)
      if(!r||r.fight||r.ids.length>=(r.id===-1?2:4)||r.ids[0]!==row.sender)continue
      result.invites.push({code:r.code,sender:row.sender,name:r.names[0],id:r.id,expires:row.expires})
    }
    return result
  }
  return {state,contact,invite,respond,dismiss,clearRoom,pending,friends,portrait}
}
