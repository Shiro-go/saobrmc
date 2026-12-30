'use strict'

// Série de révision volontaire. Le temps réellement étudié reste déclaré dans le journal.
const hira=[...'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん']
const syllables='a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa wo n'.split(' ')
let series
function shuffled(arr){
  const copy=arr.slice()
  for(let i=copy.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[copy[j],copy[i]]=[copy[i],copy[j]]
  }
  return copy
}
function kana(kata=false){
  series={kata,remaining:shuffled(hira.map((_,i)=>i)).slice(0,5),score:0,review:[]}
  nextKana()
}
function nextKana(){
  if(!series.remaining.length){
    return modal('Bilan · '+series.score+' / 5','<p>'+ (series.review.length?'À revoir · '+series.review.join(' · '):'Les cinq lectures sont correctes !')+'</p>'+
      '<div class="row bot">'+button('kana','Hiragana','secondary')+button('katakana','Katakana','primary')+'</div><p>Pense à noter ton temps de pratique dans le journal.</p>')
  }
  const i=series.remaining.at(-1)
  series.symbol=String.fromCodePoint(hira[i].codePointAt(0)+(series.kata?96:0))
  const options=shuffled([i,...shuffled(hira.map((_,k)=>k).filter(k=>k!==i)).slice(0,3)])
  modal((series.kata?'Katakana':'Hiragana')+' · '+(6-series.remaining.length)+' / 5',
    '<div class="center" lang="ja" style="font-size:72px">'+series.symbol+'</div><div class="fields">'+
    options.map(x=>button('syllable',syllables[x],'secondary',x)).join('')+'</div><p>'+esc(series.feedback||'Sélectionne la lecture du caractère.')+'</p>'+
    button(series.kata?'kana':'katakana',series.kata?'Passer aux hiragana':'Passer aux katakana','subtle'))
}
function answerKana(id){
  const right=series.remaining.pop()
  const correct=right===id
  if(correct)series.score++
  const pair=series.symbol+' → '+syllables[right]
  if(!correct)series.review.push(pair)
  series.feedback=(correct?'Correct · ':'Réponse précédente · ')+pair
  tick(correct);nextKana()
}

let studyRun=null
const studyModes=['Japonais → Français','Français → Japonais','Lire les kanji']
function bookshelf(){
  studyRun=null
  const memory=player.town.words
  const due=Object.values(memory).filter(s=>Lexicon.due(s,today)).length
  const total=Object.values(memory).filter(Lexicon.mastered).length
  modal('Japonais avec Iris',`<div class="booksHead">${profileScene(6,
    '<b>'+total+' / '+Lexicon.words.length+' mots maîtrisés</b><span>'+due+' à revoir aujourd’hui</span>')}</div>
    <div class="row kanaLinks">${button('kana','Hiragana','secondary full')+button('katakana','Katakana','secondary full')}</div>
    ${due?button('study',ico('History')+' Réviser les mots du jour','primary full',-1):''}
    <p>Trois bonnes réponses à des dates de révision différentes valident un mot. Rejouer avant la prochaine révision ne change pas ta maîtrise.</p>
    <div class="decks">${Lexicon.decks.map(({name,ids},id)=>{
      const count=ids.filter(i=>Lexicon.mastered(memory[i])).length
      const seen=ids.filter(i=>memory[i]).length
      return button('book',`<b>${name}</b><small>${seen} vus · ${count} maîtrisés</small>${meter(count,ids.length)}`,'panel',id)
    }).join('')}</div>`,true)
}
function wordList(id){
  const {name,ids}=Lexicon.decks[id]
  const memory=player.town.words
  modal(name,`<div class="modes">${studyModes.map((mode,i)=>button('study',mode,'secondary',id+'-'+i)).join('')}</div>
    <p>Six mots par série. Commence par ceux à revoir.</p>
    <div class="list">${ids.map(i=>{
      const w=Lexicon.words[i],state=memory[i]
      const status=!state?'Nouveau':Lexicon.due(state,today)?'À revoir':Lexicon.mastered(state)?'Maîtrisé':'En cours'
      return `<div class="row vocab"><div class="expand" lang="ja"><b>${w.text}</b><small>${w.reading}</small></div>
        <span class="expand">${w.meaning}</span><small>${status}</small></div>`
    }).join('')}</div>
    ${button('books',ico('ArrowLeft')+' Tous les thèmes','subtle full')}`,true)
}
function startStudy(raw){
  const memory=player.town.words,review=raw==='-1'
  const [topic,mode]=review?[-1,0]:raw.split('-').map(Number)
  const priority=i=>Lexicon.due(memory[i],today)?0:memory[i]?2:1
  const pool=review?Lexicon.words.map((_,i)=>i).filter(i=>priority(i)===0):Lexicon.decks[topic].ids
  if(!pool.length)return bookshelf()
  const ids=shuffled(pool).sort((a,b)=>priority(a)-priority(b)).slice(0,6)
  studyRun={ids,answers:[],topic,mode}
  nextWord()
}
function nextWord(){
  const {ids,answers,mode}=studyRun
  const id=ids[answers.length],w=Lexicon.words[id]
  const others=Lexicon.decks[w.topic].ids.filter(i=>i!==id)
  const options=shuffled([id,...shuffled(others).slice(0,3)])
  const field=['meaning','text','reading'][mode]
  modal(studyModes[mode],`${meter(answers.length,ids.length)}
    <div class="flashcard" lang="${mode===1?'fr':'ja'}">${mode===1?w.meaning:w.text}
      ${mode===0?'<small>'+w.reading+'</small>':''}</div>
    <div class="fields wordChoices" lang="${mode===0?'fr':'ja'}">${options.map(n=>button('answerWord',Lexicon.words[n][field],'secondary',n)).join('')}</div>`)
}
function answerWord(choice){
  const {ids,answers}=studyRun,id=ids[answers.length],w=Lexicon.words[id]
  answers.push({id,choice})
  const ok=choice===id
  tick(ok)
  modal(ok?'Bonne réponse !':'À revoir',`${meter(answers.length,ids.length)}
    <div class="flashcard" lang="ja">${w.text}<small>${w.reading}</small></div>
    <h2 class="center">${w.meaning}</h2>
    ${ok?'':'<p class="center">Ta réponse · '+Lexicon.words[choice].text+' · '+Lexicon.words[choice].meaning+'</p>'}
    <div class="bot">${button(answers.length===ids.length?'finishStudy':'nextWord',answers.length===ids.length?'Enregistrer la série':'Mot suivant','primary full')}</div>`)
}
async function finishStudy(){
  const {answers,topic}=studyRun
  if(!await act({type:'reviewWords',answers}))return
  studyRun=null
  const missed=answers.filter(a=>a.id!==a.choice).map(a=>Lexicon.words[a.id])
  modal('Bilan · '+(answers.length-missed.length)+' / '+answers.length,`${missed.length?
    missed.map(w=>'<p><b lang="ja">'+w.text+' · '+w.reading+'</b> — '+w.meaning+'</p>').join(''):'<p>Tout juste !</p>'}
    <p>Série enregistrée. Note ton temps réel dans le journal pour gagner de l’XP.</p>
    ${button('logStudy',ico('NotebookPen')+' Noter ma séance','primary full')}
    <div class="row bot">${button('books','Bibliothèque','secondary')+ (topic<0?'':button('book','Rejouer','secondary',topic))}</div>`)
}
function logStudy(){
  navigate('home')
  const quest=player.quests.find(q=>q.group===1&&q.unit==='min'&&G.due(q,today)&&
    (player.log[today]?.[q.id]?.amount||0)<q.target&&q.name==='Étudier le japonais')
  if(quest)record(quest)
  else newQuest({name:'Réviser le vocabulaire japonais',group:1,unit:'min',target:5})
}
