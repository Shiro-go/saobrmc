'use strict'
// Serveur facultatif pour un petit groupe. Un seul processus, aucune dépendance.
const http = require('node:http')
const {readFileSync,mkdirSync}=require('node:fs')
const {join}=require('node:path')
const {DatabaseSync}=require('node:sqlite')
const {crc32,inflateSync}=require('node:zlib')
const {randomBytes,randomInt,scrypt,timingSafeEqual,createHash}=require('node:crypto')
const derive=require('node:util').promisify(scrypt)
const Game=require('./web/core')
const Fight=require('./web/fight')
const Town=require('./web/town')
const Motion=require('./web/motion')
const assert=Game.requireThat
const secret=bytes=>randomBytes(bytes).toString('hex')
const digest=s=>createHash('sha256').update(s).digest('hex')
const lifetime=86400000*14
const publicFiles=new Map(['index.html','web/style.css','web/home.css','web/app.js','web/home.js','web/world.js','web/catalog.js','web/core.js',
  'web/icons.js','web/fight.js','web/motion.js','web/motion.css','web/community.js','web/expedition.js','web/expedition.css',
  'web/lexicon.js','web/study.js','web/town.js','web/village.js','web/village.css',...Motion.files,
  ...require('./web/world').areas.slice(3).map((_,i)=>'web/art/zone'+(i+4)+'.webp'),
  'web/lucide-LICENSE.txt',...['sky','camp','activities','travelers','slime','valley','items','heroes','bourg','goods','residents','banners','dojo'].map(s=>'web/art/'+s+'.webp')]
  .map(path=>['/'+path,readFileSync(join(__dirname,path))]))
// Seule la page servie par Node requiert un compte, même si l’API tarde à répondre.
const index=publicFiles.get('/index.html').toString()
publicFiles.set('/index.html',index.replace('<body>','<body data-online>'))
const types={html:'text/html; charset=utf-8',webp:'image/webp',png:'image/png',css:'text/css',js:'application/javascript',txt:'text/plain'}

// Un portrait arrive déjà recadré par le navigateur. Vérifier les blocs et
// borner la décompression avant de l’enregistrer et de le servir aux amis.
function checkPortrait(value){
  const png=Buffer.from(value.slice(22),'base64')
  const invalid='Portrait PNG invalide.'
  const channels={0:1,2:3,3:1,4:2,6:4}[png[25]]
  assert(channels&&png[24]===8&&png[26]===0&&png[27]===0&&png[28]===0,invalid)
  const image=[]
  for(let i=8;i<png.length;){
    const end=i+8+png.readUInt32BE(i),type=png.toString('latin1',i+4,i+8)
    assert(end+4<=png.length&&crc32(png.subarray(i+4,end))===png.readUInt32BE(end),invalid)
    assert(type!=='acTL'&&(type!=='IHDR'||i===8)&&(type!=='IEND'||end+4===png.length),invalid)
    if(type==='IDAT')image.push(png.subarray(i+8,end))
    i=end+4
  }
  const stride=1+128*channels,size=128*stride
  const pixels=inflateSync(Buffer.concat(image),{maxOutputLength:size})
  assert(pixels.length===size,invalid)
  for(let i=0;i<size;i+=stride)assert(pixels[i]<=4,invalid)
}

function startServer({file,invite,secure=false,turnTime=45000}){
  assert(invite&&invite.length>=12,'Invitation trop courte')
  const db=new DatabaseSync(file)
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS players(
      id INTEGER PRIMARY KEY, login TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, hash BLOB NOT NULL,
      state TEXT NOT NULL, room TEXT);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, uid INTEGER, expires INTEGER);
    CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, state TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS lanterns(
      week TEXT NOT NULL, uid INTEGER NOT NULL, day TEXT NOT NULL, paid INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(week,uid,day));
  `)
  const sql=s=>db.prepare(s)
  const read=id=>Game.upgrade(JSON.parse(sql('SELECT state FROM players WHERE id=?').get(id).state))
  function write(id,player){
    player.revision++
    sql('UPDATE players SET state=? WHERE id=?').run(JSON.stringify(player),id)
  }
  function saveRoom(r){sql('INSERT OR REPLACE INTO rooms VALUES(?,?)').run(r.code,JSON.stringify(r))}
  function current(id){return sql('SELECT room FROM players WHERE id=?').get(id).room}
  function assign(id,code){sql('UPDATE players SET room=? WHERE id=?').run(code,id)}
  function load(code){const row=sql('SELECT state FROM rooms WHERE code=?').get(code);return row?JSON.parse(row.state):null}

  const social=require('./social')(db,read,load)
  // Le bourg n'expose que les totaux de la semaine et sa propre participation.
  const totals=sql('SELECT count(*) AS lights,count(DISTINCT uid) AS people FROM lanterns WHERE week=?')
  const lanterns=sql('SELECT count(*) AS mine,max(day) AS last,max(paid) AS paid FROM lanterns WHERE week=? AND uid=?')
  function festival(id,today){
    const week=Town.week(today)
    const {lights,people}=totals.get(week),{mine,last,paid}=lanterns.get(week,id)
    return {week,lights,people,mine,lit:last===today,paid:!!paid,
      complete:lights>=Town.festival.goal&&people>=Town.festival.minPlayers}
  }
  function celebrate(id,p,a,today){
    const f=festival(id,today)
    assert(!p.fight&&f.week===a.week,'Actualise le bourg avant de participer.')
    if(a.type==='light'){
      assert(!f.lit&&Town.journal(p,today).complete,'Une lanterne par jour, après un objectif atteint.')
      sql('INSERT INTO lanterns(week,uid,day) VALUES(?,?,?)').run(f.week,id,today)
    }else{
      assert(f.complete&&f.mine&&!f.paid,'Récompense indisponible.')
      sql('UPDATE lanterns SET paid=1 WHERE week=? AND uid=?').run(f.week,id)
      p.gold+=Town.festival.coins
      Town.grant(p,Town.festival.goods)
    }
    write(id,p)
  }
  const roll=count=>randomInt(count)
  const canContinue=r=>r.fight?.end&&r.fight.victor==='team'&&r.id>=0&&
    r.ids.every(uid=>current(uid)===r.code&&!Fight.resting(read(uid)))
  function stakes(r){
    if(r.id!==-1||r.ids.length!==2)return [[],[]]
    const players=r.ids.map(read)
    return players.map((p,i)=>p.bag.filter(j=>j>=1&&j<=5&&!p.worn.includes(j)&&!players[1-i].bag.includes(j)))
  }
  function finish(r){
    const b=r.fight
    r.results=r.ids.map((id,i)=>{
      const p=read(id),result=Fight.reward(p,b,i)
      write(id,p)
      return result
    })
    if(r.id===-1&&r.agree.every(Boolean)&&b.victor!==null){
      const win=b.victor,lose=1-win,items=r.pool[lose]
      const item=items[randomInt(items.length)]
      const winner=read(r.ids[win]),loser=read(r.ids[lose])
      assert(loser.bag.includes(item)&&!winner.bag.includes(item))
      loser.bag=loser.bag.filter(x=>x!==item)
      winner.bag.push(item)
      r.results[lose].lost=item;r.results[win].item=item
      loser.history[0].lost=item;winner.history[0].item=item
      write(r.ids[win],winner);write(r.ids[lose],loser)
    }
    r.until=0
    saveRoom(r)
  }
  function step(r){
    const b=r.fight
    Fight.resolve(b,r.picks)
    r.picks=r.ids.map(()=>null)
    if(b.end)return finish(r)
    r.until=Date.now()+turnTime
    saveRoom(r)
  }
  function expire(r){
    if(!r?.fight||r.fight.end||r.until>Date.now())return
    const b=r.fight
    if(r.id===-1){
      b.end=true
      const first=r.picks.findIndex(m=>m!==null)
      b.victor=first===-1?null:first
      b.log.unshift('Temps écoulé.')
      finish(r)
    }else if(r.picks.every(m=>m===null)){
      b.end=true;b.victor=null;b.log.unshift('Groupe inactif.');finish(r)
    }else{
      r.picks=r.picks.map(m=>m??5);step(r)
    }
  }
  function snapshot(id){
    const r=load(current(id))
    if(r?.fight&&!r.fight.end&&r.until<=Date.now()){
      db.exec('BEGIN IMMEDIATE')
      try{expire(r);db.exec('COMMIT')}
      catch(e){db.exec('ROLLBACK');throw e}
    }
    let room=null
    if(r){
      const me=r.ids.indexOf(id)
      const fight=r.fight&&{...r.fight,units:r.fight.units.map((unit,i)=>{
        if(i===me)return unit
        const {slots,skills,used,...visible}=unit
        return visible
      })}
      const together=canContinue(r)
      room={me,ready:together?(r.ready||r.ids.map(()=>false)):null,agree:r.agree,pool:r.pool,code:r.code,id:r.id,names:r.names,fight,picked:r.picks[me]!=null,until:r.until,result:r.results?.[me]}
      if(me===0&&!fight){
        room.pending=social.pending(r.code)
        room.members=r.ids
      }
    }
    const player=read(id)
    if(player.picture){player.portrait=social.portrait(player,id);delete player.picture}
    return {player,room,social:social.state(id),festival:festival(id,Game.day()),serverTime:Date.now()}
  }
  function action(id,a){
    const p=read(id)
    assert(a.revision===p.revision,'Partie actualisée, réessaie.')
    const code=current(id),r=load(code)
    if(!r){
      if(a.type==='light'||a.type==='celebrate'){
        celebrate(id,p,a,Game.day())
      }else if(['addFriend','acceptFriend','removeFriend','declineInvite'].includes(a.type)){
        assert(!p.fight)
        if(a.type==='declineInvite')social.respond(id,a.code)
        else social.contact(id,a)
        write(id,p)
      }else if(a.type==='host'||a.type==='join'||a.type==='acceptInvite'){
        assert(!p.fight)
        let group
        if(a.type==='host'){
          const target=a.id===-1?-1:Fight.destination(p,a)
          let code
          do{code=secret(4).toUpperCase()}while(load(code))
          group={code,id:target,ids:[],names:[],picks:[],fight:null}
        }else{
          assert(typeof a.code==='string')
          if(a.type==='acceptInvite')social.respond(id,a.code)
          group=load(a.code)
          assert(group&&!group.fight&&group.ids.length<(group.id===-1?2:4),'Salon complet, introuvable ou déjà lancé.')
          assert(group.id===-1||Fight.canEnter(p,group.id),'Repos en cours ou rencontre verrouillée.')
          if(a.type==='join')social.dismiss(id,group.code)
        }
        group.ids.push(id);group.names.push(p.name);group.picks.push(null)
        group.agree=group.ids.map(()=>false)
        group.pool=stakes(group)
        if(a.type==='host'&&a.uid!==undefined)social.invite(id,a.uid,group)
        if(group.ids.length===(group.id===-1?2:4))social.clearRoom(group.code)
        assign(id,group.code);saveRoom(group);write(id,p)
      }else{
        Fight.apply(p,a,Game.day(),Date.now(),roll)
        if(a.type==='profile'&&a.picture)checkPortrait(p.picture)
        write(id,p)
      }
      return
    }
    assert(code===a.roomCode,'Salon modifié')
    const me=r.ids.indexOf(id)
    assert(me>=0)
    if(a.type==='inviteFriend'){
      social.invite(id,a.uid,r)
    }else if(a.type==='consent'){
      assert(!r.fight&&r.id===-1&&r.ids.length===2&&r.pool.every(list=>list.length))
      assert(JSON.stringify(a.pool)===JSON.stringify(r.pool)&&JSON.stringify(a.names)===JSON.stringify(r.names),'Enjeu modifié')
      r.agree[me]=a.accept===true
      saveRoom(r)
    }else if(a.type==='launch'){
      assert(me===0&&!r.fight&&r.ids.length>=2)
      assert(!r.agree.some(Boolean)||r.agree.every(Boolean),'Les deux joueurs doivent accepter le même enjeu.')
      assert(a.staked===r.agree.every(Boolean)||(!a.staked&&!r.agree.some(Boolean)),'Enjeu modifié')
      r.fight=Fight.hunt(r.ids.map(read),r.id,Date.now(),roll)
      social.clearRoom(code)
      r.until=Date.now()+turnTime
      saveRoom(r)
    }else if(a.type==='ready'){
      assert(canContinue(r),'Le groupe ne peut plus repartir.')
      r.ready??=r.ids.map(()=>false)
      r.ready[me]=!r.ready[me]
      write(id,p)
      if(r.ready.every(Boolean)){
        r.id=Fight.areaOf(r.id).prey[0]
        r.fight=Fight.hunt(r.ids.map(read),r.id,Date.now(),roll)
        r.until=Date.now()+turnTime
        r.picks=r.ids.map(()=>null)
        delete r.ready;delete r.results
      }
      saveRoom(r)
    }else if(a.type==='move'){
      assert(r.fight&&!r.fight.end&&r.until>Date.now()&&r.fight.round===a.round&&r.picks[me]===null,'Tour terminé ou action déjà envoyée.')
      assert(Fight.available(r.fight.units[me],a.id),'Technique indisponible')
      r.picks[me]=a.id
      if(r.ids.every((_,i)=>r.picks[i]!==null||!r.fight.units[i].hp))step(r)
      else saveRoom(r)
    }else if(a.type==='exit'||a.type==='camp'){
      if(a.type==='camp'){
        assert(r.id>=0&&r.fight?.end)
        Fight.apply(p,a);write(id,p)
      }
      if(r.fight&&!r.fight.end){
        r.fight.end=true
        r.fight.victor=r.id===-1?1-me:null
        r.fight.log.unshift(r.names[me]+' abandonne.')
        finish(r)
      }
      assign(id,null)
      if(!r.fight){
        if(me===0)social.clearRoom(code)
        for(const arr of [r.ids,r.names,r.picks])arr.splice(me,1)
        r.agree=r.ids.map(()=>false);r.pool=stakes(r)
        saveRoom(r)
      }
      if(!r.ids.some(uid=>current(uid)===code))sql('DELETE FROM rooms WHERE code=?').run(code)
    }else throw Error('Rencontre en cours')
  }

  const attempts=new Map()
  async function login(data,res,ip){
    const now=Date.now()
    const attemptsNow=(attempts.get(ip)||[]).filter(ts=>now-ts<60000)
    assert(attemptsNow.length<18,'Réessaie dans une minute.')
    attemptsNow.push(now);attempts.set(ip,attemptsNow)
    const name=Game.label(data.name,18),user=name.normalize('NFKC').toLowerCase()
    const pass=data.password,create=!!data.invite
    assert(typeof pass==='string'&&pass.length>=10&&pass.length<=128,'Mot de passe de 10 à 128 caractères requis.')
    const found=sql('SELECT id,salt,hash FROM players WHERE login=?').get(user)
    const salt=found?.salt||secret(16),hash=await derive(pass,salt,64)
    let uid=found?.id
    if(create){
      assert(data.invite===invite&&!uid,'Invitation invalide ou pseudo déjà utilisé.')
      uid=sql('INSERT INTO players(login,salt,hash,state) VALUES(?,?,?,?)').run(user,salt,hash,JSON.stringify(Game.create(name))).lastInsertRowid
    }else assert(found&&timingSafeEqual(hash,found.hash),'Identifiants invalides.')
    const token=secret(32)
    sql('DELETE FROM sessions WHERE expires<?').run(now)
    sql('INSERT INTO sessions VALUES(?,?,?)').run(digest(token),uid,now+lifetime)
    res.setHeader('Set-Cookie','brmc='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+lifetime/1000+(secure?'; Secure':''))
    return snapshot(uid)
  }
  const server=http.createServer(async(req,res)=>{
    const path=req.url.split('?')[0].replace(/^\/$/,'/index.html')
    const send=(code,v)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(v))}
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
    if(req.method==='GET'&&publicFiles.has(path)){
      if(path.endsWith('.png'))res.setHeader('Cache-Control','public, max-age=3600')
      else if(!path.endsWith('.webp'))res.setHeader('Cache-Control','no-cache')
      res.writeHead(200,{'Content-Type':types[path.split('.').at(-1)]})
      res.end(publicFiles.get(path));return
    }
    res.setHeader('Cache-Control','no-store')
    try{
      const token=digest(req.headers.cookie?.match(/(?:^|; *)brmc=([0-9a-f]{64})/)?.[1]||'')
      const session=sql('SELECT uid FROM sessions WHERE token=? AND expires>?').get(token,Date.now())
      if(req.method==='GET'&&/^\/api\/portrait\/\d+$/.test(path)){
        const owner=Number(path.split('/').pop())
        if(!session||(session.uid!==owner&&!social.friends(owner,session.uid)))return send(404,{error:'Introuvable'})
        const picture=read(owner).picture
        if(!picture)return send(404,{error:'Introuvable'})
        res.writeHead(200,{'Content-Type':'image/png'})
        return res.end(Buffer.from(picture.slice(22),'base64'))
      }
      if(path==='/api/state'&&req.method==='GET')return send(200,session?snapshot(session.uid):{player:null})
      if(req.method!=='POST'||!['/api/action','/api/login','/api/logout'].includes(path))return send(404,{error:'Introuvable'})
      assert(req.headers['content-type']==='application/json'&&(!req.headers.origin||new URL(req.headers.origin).host===req.headers.host))
      let text=''
      req.setEncoding('utf8')
      const limit=session&&path==='/api/action'?104096:8192
      for await(const part of req){text+=part;assert(text.length<=limit)}
      const data=JSON.parse(text)
      if(path==='/api/login')return send(200,await login(data,res,req.socket.remoteAddress))
      if(!session)return send(401,{error:'Session expirée. Recharge la page.'})
      if(path==='/api/logout'){
        sql('DELETE FROM sessions WHERE token=?').run(token)
        res.setHeader('Set-Cookie','brmc=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0')
        return send(200,{})
      }
      db.exec('BEGIN IMMEDIATE')
      try{
        action(session.uid,data)
        db.exec('COMMIT')
      }catch(e){db.exec('ROLLBACK');throw e}
      return send(200,snapshot(session.uid))
    }catch(e){
      send(400,{error:e.constructor===Error&&!e.code?e.message:'Requête invalide'})
    }
  })
  server.on('close',()=>db.close())
  return server
}
module.exports={startServer}
if(require.main===module){
  const host=process.env.HOST||'127.0.0.1',port=Number(process.env.PORT||8787)
  const directory=process.env.BRMC_DATA||join(__dirname,'data')
  mkdirSync(directory,{recursive:true,mode:0o700})
  const invite=process.env.BRMC_INVITE||secret(12)
  const server=startServer({file:join(directory,'game.db'),invite,secure:process.env.BRMC_HTTPS==='1'})
  server.listen(port,host,()=>{
    console.log('BRMC sur http://'+host+':'+port)
    if(!process.env.BRMC_INVITE)console.log('Invitation privée pour cette session : '+invite)
  })
}
