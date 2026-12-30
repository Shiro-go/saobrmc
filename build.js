'use strict'
// Regroupe exactement les fichiers statiques du jeu pour une ouverture hors ligne.
const fs=require('node:fs')
const read=file=>fs.readFileSync(file,'utf8')
const frames=Object.fromEntries(require('./web/motion').files.map(path=>[path,'data:image/png;base64,'+fs.readFileSync(path).toString('base64')]))
const css=src=>read(src).replace(/url\("(art\/\w+.webp)"\)/g,(_,p)=>
  'url("data:image/webp;base64,'+fs.readFileSync('web/'+p).toString('base64')+'")')
const output=read('index.html').replace(/<link rel="stylesheet" href="(web\/\w+\.css)">/g,(_,src)=>'<style>'+css(src)+'</style>')
 .replace(/<script src="(web\/\w+.js)"><\/script>/g,(_,src)=>'<script>\n'+(src==='web/motion.js'?'const offlineFrames='+JSON.stringify(frames)+';\n':'')+read(src)+'\n</script>')
 .replace('</html>',()=>'<!-'+'-\n'+read('web/lucide-LICENSE.txt').replaceAll('--','—')+'\n--></html>')
fs.mkdirSync('dist',{recursive:true})
fs.writeFileSync('dist/SAO-BRMC.html',output)
