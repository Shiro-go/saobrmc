const test=require('node:test')
const eq=require('node:assert/strict')
const {startServer}=require('../server')
const G=require('../web/core')
const {randomUUID}=require('node:crypto')
const {once}=require('node:events')
const invite=randomUUID(),password=randomUUID()
async function setup(t,turnTime=45000){
  const server=startServer({file:':memory:',invite,turnTime})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const root='http://127.0.0.1:'+server.address().port
  async function client(name){
    let cookie='',state
    async function request(url,body,expected=200){
      const res=await fetch(root+'/api/'+url,{headers:{Cookie:cookie,'Content-Type':'application/json'},
        ...(body?{method:'POST',body:JSON.stringify(body)}:{})})
      if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0]
      const obj=await res.json()
      eq.equal(res.status,expected,JSON.stringify(obj.error))
      if(expected===200)state=obj
      return obj
    }
    await request('login',{name,password,invite})
    const action=(a,expected)=>request('action',{revision:state.player.revision,roomCode:state.room?.code,round:state.room?.fight?.round,...a},expected)
    return {action,request,get:()=>request('state'),get player(){return state.player},get room(){return state.room}}
  }
  return {root,client}
}
test('Serveur privé, session, persistance, concurrence et filtrage des fichiers',async t=>{
  const {root,client}=await setup(t)
  for(const path of ['/','/index.html']){
    const page=await fetch(root+path)
    eq.equal(page.status,200)
    eq.match(await page.text(),/<body data-online>/)
  }
  eq.equal((await fetch(root+'/data/game.db')).status,404)
  eq.equal((await fetch(root+'/server.js')).status,404)
  for(const [path,type] of [['home.css','text/css'],['home.js','application/javascript'],
    ['motion.css','text/css'],['motion.js','application/javascript'],['art/frames/aube_block.png','image/png'],
    ...['camp','travelers','slime','activities'].map(name=>['art/'+name+'.webp','image/webp'])]){
    const res=await fetch(root+'/web/'+path)
    eq.equal(res.status,200)
    eq.equal(res.headers.get('content-type'),type)
    eq.ok((await res.arrayBuffer()).byteLength)
  }
  eq.equal((await fetch(root+'/api/state').then(v=>v.json())).player,null)
  const me=await client('Joueur')
  await me.action({type:'record',id:1,amount:30})
  await me.action({type:'record',id:1,amount:0,revision:0},400)
  await me.action({type:'gold',gold:10000000},400)
  await me.request('logout',{})
  eq.equal((await me.get()).player,null)
  await me.request('login',{password,name:'Joueur',invite:'mauvaise invitation'},400)
  await me.request('login',{password,name:'Joueur'})
  eq.equal(me.player.gold,100)
  eq.equal(Object.keys(me.player.log).length,1)
})
test('Création et validation immédiate · aucune quête partielle ni double attribution',async t=>{
  const {client}=await setup(t),me=await client('Mina')
  const {next,revision}=me.player,date=G.day()
  const q={type:'create',name:'Dessiner',target:20,unit:'min',group:6,icon:7,stat:1,repeat:'daily',date,complete:true}
  await me.action({...q,date:G.offset(date,1)},400)
  await me.get()
  eq.equal(me.player.next,next)
  eq.equal(me.player.revision,revision)
  eq.deepEqual(me.player.log,{})
  const expected=structuredClone(me.player)
  G.doAction(expected,{...q,complete:false},date)
  G.doAction(expected,{type:'record',id:next,amount:q.target,date},date)
  await me.action(q)
  await me.action({...q,revision},400)
  await me.get()
  eq.deepEqual(me.player.quests,expected.quests)
  eq.deepEqual(me.player.log,expected.log)
  eq.equal(G.progress(me.player,date).realXP,G.progress(expected,date).realXP)
})
test('Duel synchronisé, techniques cachées et récompense unique',async t=>{
  const {client}=await setup(t),a=await client('Alpha'),b=await client('Bravo')
  await a.action({type:'host',id:-1});await b.action({type:'join',code:a.room.code})
  await a.action({type:'launch'});await b.get()
  eq.equal(b.room.fight.units[0].slots,undefined)
  await a.action({type:'move',id:0})
  await a.action({type:'move',id:1},400)
  eq.equal((await b.get()).room.picks,undefined)
  eq.equal(b.room.fight.playback,undefined)
  await b.action({type:'move',id:1});await a.get()
  eq.equal(a.room.fight.round,2)
  eq.deepEqual(a.room.fight.playback,b.room.fight.playback)
  eq.deepEqual(a.room.fight.playback.actions.map(s=>s.move),[0,1])
  await b.action({type:'exit'});await a.get()
  eq.equal(a.player.duels,1)
  eq.ok(a.room.result.win)
  await a.action({type:'exit'});await a.get()
  eq.equal(a.room,null);eq.equal(a.player.duels,1)
})
test('Salon coopératif et fin de rencontre',async t=>{
  const {client}=await setup(t),a=await client('Alpha'),b=await client('Bravo')
  await a.action({type:'host',id:0});await b.action({type:'join',code:a.room.code})
  await a.action({type:'launch'});await b.get()
  while(!a.room.fight.end){
    await a.action({type:'move',id:0});await b.action({type:'move',id:0})
    await a.get()
  }
  eq.equal(a.player.wins[0],1);eq.equal(b.player.wins[0],1)
  eq.equal(a.room.fight.round,b.room.fight.round)
  await b.action({type:'exit'});await a.action({type:'exit'})
})
test('Deux absences entraînent une égalité',async t=>{
  const {client}=await setup(t,20),a=await client('Alpha'),b=await client('Bravo')
  await a.action({type:'host',id:-1});await b.action({type:'join',code:a.room.code})
  await a.action({type:'launch'})
  await new Promise(resolve=>setTimeout(resolve,30));await b.get()
  eq.ok(b.room.fight.end);eq.equal(b.room.fight.victor,null)
})
test('Enjeu vérifié par les deux parties et transfert unique',async t=>{
  const {client}=await setup(t),a=await client('Alpha'),b=await client('Bravo')
  await a.action({type:'buy',id:1})
  await b.action({type:'buy',id:2})
  await a.action({type:'host',id:-1});await b.action({type:'join',code:a.room.code})
  await a.get()
  const accept={type:'consent',pool:a.room.pool,names:a.room.names,accept:true}
  eq.deepEqual(accept.pool,[[1],[2]])
  await a.action({...accept,pool:[[0],[0]]},400)
  await a.action(accept);await a.action({type:'launch',staked:true},400)
  await b.action(accept);await a.action({type:'launch',staked:true})
  await b.action({type:'exit'});await a.get()
  eq.deepEqual(b.player.bag,[0]);eq.deepEqual(a.player.bag,[0,1,2])
  eq.equal(a.room.result.item,2)
  await a.action({type:'exit'})
  eq.deepEqual(a.player.bag,[0,1,2])
})
