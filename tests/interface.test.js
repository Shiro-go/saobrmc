// Exécute les scripts comme scripts classiques, sans exiger de navigateur dans Node.
// Les contrôles sont simulés. Le rendu graphique est à vérifier dans un navigateur.
const {test}=require('node:test')
const eq=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
function boot(storage=new Map()){
  const handlers={}
  const elements={}
  const el=id=>elements[id]??={innerHTML:'',value:'',classList:{add(){},remove(){}},
    addEventListener(){},showModal(){this.open=true},close(){this.open=false}}
  const env=vm.createContext({
    document:{querySelector:id=>['#clock','#deadline'].includes(id)?null:el(id),
      body:{classList:{toggle(){}}},addEventListener:(k,fn)=>handlers[k]=fn},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
    window:{scrollTo(){}},location:{protocol:'file:'},structuredClone,console,
    setInterval(){},clearTimeout(){},setTimeout(){},confirm(){return true},
    alert(message){throw Error(message)}
  })
  const run=s=>vm.runInContext(s,env)
  for(const [,file] of fs.readFileSync('index.html','utf8').matchAll(/<script src="([^"]+)"/g))run(fs.readFileSync(file,'utf8'))
  const click=(act,id=0)=>handlers.click({target:{closest:()=>({dataset:{act,id:String(id)}})}})
  return {run,click,main:el('#main'),dialog:el('#modal')}
}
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
