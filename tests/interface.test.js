// Exécute les scripts comme scripts classiques, sans exiger de navigateur dans Node.
// Les contrôles sont simulés. Le rendu graphique est à vérifier dans un navigateur.
const {test}=require('node:test')
const eq=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
function boot(storage=new Map(),fetch){
  const handlers={}
  const elements={}
  const el=id=>elements[id]??={innerHTML:'',value:'',classList:{add(){},remove(){},toggle(){}},
    addEventListener(){},showModal(){this.open=true},close(){this.open=false}}
  const editor=el('#new')
  editor.querySelector=el
  editor.querySelectorAll=()=>[]
  editor.elements={name:{setCustomValidity(){}},target:{validity:{valid:true}},unit:{},stat:{},group:{},other:el('other')}
  const env=vm.createContext({
    document:{querySelector:id=>['#clock','#deadline'].includes(id)?null:el(id),
      body:{hasAttribute:k=>k==='data-online'&&!!fetch,classList:{toggle(){}}},addEventListener:(k,fn)=>handlers[k]=fn},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
    window:{scrollTo(){}},fetch,structuredClone,console,
    FormData:class{constructor(form){return Object.entries(form.fields)}},
    setInterval(){},clearTimeout(){},setTimeout(){},confirm(){return true},
    alert(message){throw Error(message)}
  })
  const run=s=>vm.runInContext(s,env)
  for(const [,file] of fs.readFileSync('index.html','utf8').matchAll(/<script src="([^"]+)"/g))run(fs.readFileSync(file,'utf8'))
  const click=(act,id=0)=>handlers.click({target:{closest:()=>({dataset:{act,id:String(id)}})}})
  const submit=fields=>handlers.submit({preventDefault(){},target:{id:'login',fields,querySelector:el}})
  const change=(name,value)=>{
    const target=editor.elements[name]
    target.name=name;target.value=value
    editor.oninput({target})
  }
  const saveQuest=complete=>handlers.submit({preventDefault(){},target:{id:'new',fields:{}},submitter:{value:complete?'complete':''}})
  return {run,click,submit,change,saveQuest,main:el('#main'),dialog:el('#modal'),top:el('#top'),error:el('#authError')}
}
const settled=()=>new Promise(resolve=>setImmediate(resolve))
test('Site hébergé · aucun profil local avant connexion, même si le serveur tarde ou échoue',async()=>{
  const storage=new Map([['brmc-v1',JSON.stringify({name:'Shiro'})]])
  const pending=Promise.withResolvers()
  const {main,top,run,click}=boot(storage,()=>pending.promise)
  eq.equal(main.innerHTML,'')
  eq.equal(run('player'),null)
  pending.resolve(Response.json({player:null}))
  await settled()
  eq.equal(top.innerHTML,'')
  eq.match(main.innerHTML,/Se connecter/)
  eq.doesNotMatch(main.innerHTML,/Shiro|Quêtes du jour|name="invite"/)
  await click('signup')
  eq.match(main.innerHTML,/name="invite"/)
  await click('login')
  await click('profile')
  eq.match(main.innerHTML,/Se connecter/)
  const offline=boot(storage,async()=>{throw Error('offline')})
  await settled()
  eq.match(offline.main.innerHTML,/Serveur indisponible/)
  eq.equal(offline.run('player'),null)
  eq.equal(storage.get('brmc-v1'),'{"name":"Shiro"}')
})
test('Site hébergé · session restaurée, puis déconnexion ou expiration avec les paramètres ouverts',async()=>{
  for(const reason of ['logout','expired','401']){
    const storage=new Map()
    let player=boot().run('G.create("Yuki")')
    const ui=boot(storage,async url=>{
      if(url==='./api/state')return Response.json({player})
      return Response.json({}, {status:reason==='401'?401:200})
    })
    await settled()
    eq.match(ui.main.innerHTML,/Yuki/)
    if(reason==='401')await ui.click('check',1)
    else{
      await ui.click('settings')
      eq.match(ui.dialog.innerHTML,/Se déconnecter/)
      if(reason==='logout')await ui.click('disconnect')
      else{player=null;await ui.run('poll()')}
    }
    eq.equal(ui.top.innerHTML,'')
    eq.equal(ui.dialog.innerHTML,'')
    eq.equal(ui.run('player'),null)
    eq.match(ui.main.innerHTML,/Se connecter/)
    eq.doesNotMatch(ui.main.innerHTML,/Yuki|Quêtes du jour/)
    eq.equal(storage.has('brmc-v1'),false)
  }
})
test('Formulaire et serveur · inscription, connexion et changement de compte sur le même navigateur',async t=>{
  const {startServer}=require('../server')
  const {randomUUID}=require('node:crypto')
  const invite=randomUUID(),password=randomUUID()
  const server=startServer({file:':memory:',invite})
  server.listen(0,'127.0.0.1')
  await require('node:events').once(server,'listening')
  t.after(()=>server.close())
  const origin='http://127.0.0.1:'+server.address().port
  const ready=Promise.withResolvers()
  let cookie=''
  const ui=boot(new Map(),async(path,init)=>{
    const res=await fetch(new URL(path,origin),{...init,headers:{...init.headers,origin,cookie}})
    if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0]
    const data=await res.json()
    if(path==='./api/state')ready.resolve()
    return {ok:res.ok,status:res.status,json:async()=>data}
  })
  await ready.promise
  await settled()
  await ui.click('signup')
  await ui.submit({name:'Yuki',password,invite:'invalide'})
  eq.match(ui.error.textContent,/Invitation invalide/)
  eq.equal(ui.run('player'),null)
  await ui.submit({name:'Yuki',password,invite})
  eq.match(ui.main.innerHTML,/Yuki/)
  await ui.click('check',1)
  eq.equal(ui.run('pr.realXP'),20)
  await ui.click('custom')
  ui.change('name','Dessiner un paysage')
  const estimate=ui.run('estimateQuest(draft)')
  await ui.saveQuest(true)
  eq.equal(ui.run('pr.realXP'),20+estimate)
  await ui.click('disconnect')
  eq.match(ui.main.innerHTML,/Se connecter/)
  await ui.click('signup')
  await ui.submit({name:'Kei',password,invite})
  eq.match(ui.main.innerHTML,/Kei/)
  eq.doesNotMatch(ui.main.innerHTML,/Yuki|Dessiner un paysage/)
  eq.equal(ui.run('pr.realXP'),0)
  await ui.click('disconnect')
  await ui.submit({name:'Yuki',password})
  eq.match(ui.main.innerHTML,/Yuki/)
  eq.match(ui.main.innerHTML,/Dessiner un paysage/)
  eq.equal(ui.run('pr.realXP'),20+estimate)
})
test('Accueil · création directe, gain estimé, validation et relecture', async()=>{
  const storage=new Map()
  const {main,run,click,change,saveQuest}=boot(storage)
  eq.match(main.innerHTML,/Créer mon activité/)
  eq.match(main.innerHTML,/Catalogue/)
  eq.doesNotMatch(main.innerHTML,/Rejoindre un groupe/)
  await click('custom')
  eq.match(main.innerHTML,/Nouvelle activité/)
  change('name','Dessiner un personnage')
  eq.equal(run('draft.group'),6)
  eq.equal(run('draft.stat'),1)
  eq.equal(run('draft.unit'),'min')
  eq.equal(run('draft.target'),20)
  change('other','weekly')
  const preview=run('estimateQuest(draft)')
  eq.equal(run('player.quests.length'),5)
  await saveQuest(true)
  eq.equal(run('pr.realXP'),preview)
  eq.match(run('toasts.textContent'),new RegExp('^\\+'+preview+' XP'))
  eq.equal(run('player.quests.at(-1).repeat'),'weekly')
  eq.equal(boot(storage).run('player.log[today][6].amount'),20)
  await click('custom')
  change('name','Boire de l’eau')
  eq.equal(run('draft.unit'),'L')
  change('target','3')
  change('group','6')
  change('stat','0')
  change('name','Lire un manga')
  eq.equal(run('draft.target'),3)
  eq.equal(run('draft.group'),6)
  eq.equal(run('draft.stat'),0)
  await click('backJournal')
  eq.equal(run('player.quests.length'),6)
})
test('Catalogue · reprendre la recherche, planifier une activité et respecter le calendrier',async()=>{
  const {main,run,click,change,saveQuest}=boot()
  await click('add')
  run(`$('#filter').value='Japonais <kana>'`)
  await click('custom')
  eq.match(main.innerHTML,/Japonais &lt;kana&gt;/)
  eq.equal(run('draft.group'),1)
  await click('backJournal')
  run('showDay(G.offset(today,1))')
  await click('add')
  await click('choose',0)
  eq.equal(run('draft.name'),run('catalog[0].name'))
  eq.equal(run("$('#new').querySelector('.logNow').hidden"),true)
  change('other','monthly')
  await saveQuest(false)
  eq.match(main.innerHTML,/Prévu/)
  eq.equal(run('player.quests.at(-1).start'),run('G.offset(today,1)'))
  eq.equal(run('pr.realXP'),0)
  eq.equal(run("firstDay({date:'2026-03-07',repeat:'weekdays'})"),'2026-03-09')
})
test('Accueil et monde · le même code permet de rejoindre un groupe',async()=>{
  const player=boot().run('G.create("Yuki")')
  const {main,dialog,click}=boot(new Map(),async()=>Response.json({player}))
  await settled()
  for(const view of ['home','world']){
    await click(view)
    eq.match(main.innerHTML,/Rejoindre un groupe/)
    await click('join')
    eq.match(dialog.innerHTML,/Code du salon/)
    await click('dismiss')
  }
})
test('Écrans, validation, persistance, combat, inventaire et duel local', async()=>{
  const storage=new Map()
  const {main,dialog,click,run}=boot(storage)
  eq.match(main.innerHTML,/Quêtes du jour/)
  await click('check',1)
  eq.equal(run('pr.realXP'),20)
  eq.equal(boot(storage).run('pr.realXP'),20)
  await click('calendar');eq.match(dialog.innerHTML,/28 derniers jours/)
  await click('dismiss');await click('add')
  eq.match(dialog.innerHTML,/Tous les domaines/)
  await click('dismiss');await click('profile')
  eq.match(main.innerHTML,/Maîtrises/)
  await click('jobs');eq.match(dialog.innerHTML,/Duelliste/)
  await click('dismiss');await click('bag');await click('shop')
  await click('buy',2);await click('gear');await click('equip',2)
  eq.ok(run('player.worn.includes(2)'))
  await click('world');eq.match(main.innerHTML,/Goutte azur/)
  await click('fight',0);await click('move',1);await click('move',2);await click('move',0)
  eq.match(main.innerHTML,/Victoire/)
  await click('close');await click('arena');await click('localduel')
  await click('move',1);eq.match(main.innerHTML,/À toi/)
  await click('reveal');await click('move',3)
  eq.equal(run('hot.round'),2)
  await click('reveal');await click('retreat')
  eq.match(main.innerHTML,/Défier un ami/)
})
test('Les caractères spéciaux du pseudo et des quêtes sont échappés',()=>{
  const {run,main}=boot()
  run('player.name="<b>Test</b>"; player.quests[0].name="<img>"; render()')
  eq.match(main.innerHTML,/&lt;b&gt;Test/)
  eq.doesNotMatch(main.innerHTML,/<img>/)
})
test('Kana, bilan des deux alphabets et absence de gain fictif',async()=>{
  const {run,dialog,click}=boot()
  for(const key of ['kana','katakana']){
    await click(key)
    eq.equal(run('hira.length'),46)
    eq.equal(run('syllables.length'),46)
    for(let i=0;i<5;i++)await click('syllable',run('series.remaining.at(-1)'))
    eq.match(dialog.innerHTML,/Bilan · 5 \/ 5/)
    eq.equal(run('pr.realXP'),0)
  }
})
test('Une sauvegarde JSON exportée est restaurée et les données de journal sont conservées',async()=>{
  const {run,click}=boot()
  await click('check',1)
  await click('buy',2)
  await run('const backup=JSON.stringify(player);player=G.create();restore({target:{files:[{size:backup.length,text:async()=>backup}]}})')
  eq.ok(run('player.bag.includes(2)'))
  eq.equal(run('pr.realXP'),20)
})
