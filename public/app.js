const $=s=>document.querySelector(s),main=$('main'),esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const [Q,T]=await Promise.all(['questions','temario'].map(n=>fetch('data/'+n+'.json').then(r=>r.json())))
const db=await new Promise((resolve,reject)=>{let r=indexedDB.open(location.pathname.replace(/index.html$/,'')+'de-demo',1);r.onupgradeneeded=()=>['state','sync_outbox'].forEach(k=>r.result.createObjectStore(k));r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})
const read=(k,all=false)=>new Promise((resolve,reject)=>{let s=db.transaction(k).objectStore(k),r=all?s.getAll():s.get(1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})
const defaultSyncUrl='https://script.google.com/macros/s/AKfycbwKSgQg0SHAMwGl8keuNxIyHw3DMhLZMdbN2fpKHHYT6b_58OaA0YZ4mwwNUsDtnM3X/exec'
let s=await read('state')||{events:[],pass:80,streak:2,theme:'Sistema',url:'',code:''},page='Inicio',filter='Todas',order='Secuencial',tables=false,busy=false,status='',stats,history
if(!s.url&&!s.code&&!s.syncConfigured)s.url=defaultSyncUrl
function save(add=[],remove=[]){
 const tx=db.transaction(['state','sync_outbox'],'readwrite'),o=tx.objectStore('sync_outbox')
 tx.objectStore('state').put(s,1);remove.forEach(id=>o.delete(id));add.forEach(e=>o.put(e,e.id))
 tx.onabort=()=>alert('Error al guardar el progreso local')
}
function valid(e){return e&&typeof e.id==='string'&&Number.isFinite(e.time)&&Array.isArray(e.rows)&&e.rows.length<=500&&e.rows.every(r=>Array.isArray(r)&&Number.isInteger(r[0])&&Q[r[0]]&&[-1,0,1,2].includes(r[1]))&&(!e.exam||Number.isFinite(e.pass))}
function merge(a){if(!Array.isArray(a)||!a.every(valid))throw Error('Datos incompatibles');s.events=[...new Map([...s.events,...a].map(e=>[e.id,e])).values()]}
async function sync(){
 if(busy||!s.url||!s.code||!navigator.onLine)return
 busy=true
 try{
 const url=s.url,code=s.code
 let more=true
 while(more){
 const batch=(await read('sync_outbox',true)).slice(0,50)
 const r=await fetch(url,{method:'POST',body:JSON.stringify({code,events:batch})}),data=await r.json()
 if(url!==s.url||code!==s.code||!data.ok)throw Error()
 merge(data.events);save([],batch.map(e=>e.id));more=(await read('sync_outbox',true)).length>0
 }
 status='Sincronizado · '+new Date().toLocaleTimeString()
 if(['Inicio','Datos','Fallos'].includes(page))render()
 }catch{status='Sin sincronizar. Se volverá a intentar.'}finally{busy=false;if($('#status'))$('#status').textContent=status}
}
function derive(){
 stats=Q.map(()=>({n:0,hit:0,miss:0,run:0,pending:false}));history=[]
 for(const e of s.events.sort((a,b)=>a.time-b.time||a.id.localeCompare(b.id))){
 if(e.exam)history.unshift(e)
 for(const [id,a] of e.rows){let v=stats[id];v.n++
 if(Q[id].answer===a){v.hit++;if(++v.run>=s.streak)v.pending=false}
 else{v.miss++;v.run=0;v.pending=true}}
 }
}
const b=(a,t,c='')=>'<button class="'+c+'" data-a="'+a+'">'+t+'</button>',bar=n=>'<progress max="100" value="'+n+'"></progress>',pct=(a,n)=>n?Math.round(100*a/n):0,opts=(items,v)=>items.map(x=>'<option '+(x===v?'selected':'')+'>'+x+'</option>').join(''),shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const topics=f=>T.map((t,i)=>f(t,i+1)).join(''),pending=()=>Q.filter(q=>stats[q.id].pending),score=rows=>rows.filter(([id,a])=>Q[id].answer===a).length
function result(e){
 let n=score(e.rows),total=e.rows.length
 return '<article><small>'+new Date(e.time).toLocaleString()+'</small><h2>'+(100*n>=e.pass*total?'APTO':'NO APTO')+' · '+n+'/'+total+'</h2>Mínimo '+e.pass+' %'+topics((t,i)=>{let r=e.rows.filter(([id])=>Q[id].topic===i);return '<div>Tema '+i+' · '+score(r)+'/'+r.length+'</div>'})+'<details><summary>Revisar respuestas</summary>'+e.rows.map(([id,a])=>'<p>'+Q[id].text+' · '+(Q[id].options[a]??'En blanco')+' '+(a===Q[id].answer?'✓':'✗')+'<br>'+Q[id].explanation+'</p>').join('')+'</details></article>'
}
function search(){
 const norm=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),v=norm($('#search').value.trim()),match=x=>norm(x).includes(v)
 $('#matches').innerHTML=topics((t,i)=>match(t.title+t.body+t.table)?'<details '+(v?'open':'')+'><summary>'+i+' · '+t.title+'</summary><pre>'+(tables?t.table:t.body)+'</pre></details>':'')+(v?Q.filter(q=>match(q.text+' '+q.options.join(' ')+' '+q.explanation)).map(q=>'<details><summary>'+q.text+'</summary>'+q.explanation+'</details>').join(''):'')||'Sin coincidencias'
}
function render(){
 derive()
 document.body.classList.toggle('dark',s.theme==='Oscuro'||s.theme==='Sistema'&&matchMedia('(prefers-color-scheme:dark)').matches)
 $('nav').innerHTML=['Inicio','Tests','Fallos','Temario','Datos'].map((x,i)=>b(x,'<b aria-hidden="true">'+['⌂','▤','↻','▥','▥'][i]+'</b>'+x,page===x?'active':'')).join('')
 let h='',p=pending(),u=stats.filter(v=>!v.n).length,d=Q.length-u-p.length,g=pct(d,Q.length),r=s.run
 switch(page){
 case 'Inicio':h='<article class="hero"><small>PREPARACIÓN GLOBAL</small><strong>'+g+'%</strong>'+bar(g)+'<div class="row"><span>'+u+'<br>No vistas</span><span>'+d+'<br>Dominadas</span><span>'+p.length+'<br>En repaso</span></div></article>'+b(r?'Sesión':'Tests',r?'Continuar test →':'Empezar un test →','wide primary')+'<div class="grid">'+b('Examen','Simulacro<br>24 preguntas')+b('review','Repasar fallos<br>'+p.length+' pendientes')+b('quick','Test rápido<br>10 preguntas')+b('Temario','Temario<br>y tablas')+'</div><p>'+Q.length+' preguntas oficiales</p>';break
 case 'Tests':h='<div class="row"><select aria-label="Filtro" id="filter">'+opts(['Todas','No vistas','Falladas'],filter)+'</select><select aria-label="Orden" id="order">'+opts(['Secuencial','Aleatorio'],order)+'</select></div>'+topics((t,i)=>b('topic'+i,i+' · '+t.title,'wide'))+b('Examen','Simulacro','wide primary');break
 case 'Examen':h='<article>24 preguntas · Mínimo '+s.pass+' %. Las respuestas en blanco cuentan como errores. La corrección aparece al entregar.<label><input type="checkbox" id="timer"> Límite de 25 minutos</label>'+b('exam','Comenzar','primary')+'</article>';break
 case 'Fallos':h='<p>'+p.length+' pendientes · Necesitas '+s.streak+' aciertos seguidos.</p>'+b('review','Practicar fallos','wide primary')+p.map(q=>'<article>'+q.text+' · '+stats[q.id].run+'/'+s.streak+'</article>').join('');break
 case 'Temario':h=b('read','Temas',tables?'':'active')+b('tables','Tablas',tables?'active':'')+'<input type="search" id="search" placeholder="Buscar en temas y preguntas"><section id="matches"></section>';break
 case 'Datos':h='<h2>Aciertos por tema</h2>'+topics((t,i)=>{let a=Q.filter(q=>q.topic===i).map(q=>stats[q.id]),n=pct(a.reduce((x,v)=>x+v.hit,0),a.reduce((x,v)=>x+v.n,0));return t.title+' · '+n+' %'+bar(n)})+'<h2>Hasta 15 preguntas con más errores</h2>'+Q.filter(q=>stats[q.id].miss).sort((a,b)=>stats[b.id].miss-stats[a.id].miss).slice(0,15).map(q=>'<div>'+q.text+' · '+stats[q.id].miss+' fallos</div>').join('')+'<h2>Simulacros</h2>'+(history.map(result).join('')||'Todavía no hay simulacros.');break
 case 'Resultado':h=result(history.find(e=>e.id===s.last)||history[0]);break
 case 'Resumen':h=esc(s.summary)+b('Inicio','Volver al inicio','wide');break
 case 'Ajustes':h='<form><label>Apariencia<select id="theme">'+opts(['Sistema','Claro','Oscuro'],s.theme)+'</select></label><label>Mínimo para aprobar (%)<input required type="number" min="1" max="100" id="pass" value="'+s.pass+'"></label><label>Aciertos consecutivos para retirar un fallo<input required type="number" min="1" max="99" id="streak" value="'+s.streak+'"></label><label>URL de Apps Script<input type="url" id="url" value="'+esc(s.url)+'"></label><label>Código privado (mínimo 16 caracteres)<input type="password" minlength="16" id="code" value="'+esc(s.code)+'"></label><button class="primary">Guardar ajustes</button></form><p id="status">'+status+'</p>'+b('sync','Sincronizar ahora')+'<hr>'+b('export','Exportar JSON')+'<label>Importar JSON de progreso<input type="file" accept=".json" id="import"></label>';break
 case 'Sesión':{
 let id=r.ids[r.i],q=Q[id],a=r.answers[id],show=!r.exam&&a!=null
 h='<strong>'+(r.i+1)+' / '+r.ids.length+' · Tema '+q.topic+'</strong> <span id="clock"></span><div class="strip">'+r.ids.map((k,i)=>b('jump'+i,(i+1)+(r.flags[k]?' ⚑':r.answers[k]!=null?' •':''),i===r.i?'active':!r.exam&&r.answers[k]!=null?r.answers[k]===Q[k].answer?'ok':'bad':'')).join('')+'</div><h2>'+q.text+'</h2>'+q.options.map((x,i)=>b('ans'+i,(a===i?'● ':'')+x+(show&&i===q.answer?' ✓':show&&a===i?' ✗':''),'wide '+(show?i===q.answer?'ok':a===i?'bad':'':a===i?'active':''))).join('')+(show?'<article aria-live="polite">'+q.explanation+'</article>':'')+(r.exam?b('flag',r.flags[id]?'⚑ Dudosa ✓':'Marcar dudosa'):'')+'<div class="row">'+(r.i?b('jump'+(r.i-1),'Anterior'):'')+(r.i+1<r.ids.length?b('jump'+(r.i+1),'Siguiente','primary'):'')+'</div>'+b('finish',r.exam?'Entregar examen':'Finalizar test','wide');break}
 }
 main.innerHTML='<h1>'+page+'</h1>'+h
 if($('#search'))search()
 if($('.strip'))$('.strip').scrollLeft=$('.strip .active').offsetLeft-innerWidth/2
}
function start(q,exam=false){
 if(!q.length)return alert('No hay preguntas para este filtro.')
 if(s.run&&!confirm('¿Sustituir el test en curso?'))return
 s.run={ids:q.map(x=>x.id),exam,i:0,flags:{},answers:{},pass:s.pass,end:exam&&$('#timer').checked?Date.now()+1500000:0};page='Sesión'
}
function record(rows,exam=false){
 const e={id:crypto.randomUUID(),time:Date.now(),rows,exam,pass:s.run.pass}
 s.events.push(e);if(exam)s.last=e.id
 save([e]);sync()
}
function finish(){
 const r=s.run,rows=r.ids.map(id=>[id,r.answers[id]??-1])
 if(r.exam){record(rows,true);page='Resultado'}else{s.summary=score(rows)+' aciertos · '+Object.keys(r.answers).length+' respondidas de '+rows.length;page='Resumen'}
 delete s.run;save();render()
}
function tick(){let end=s.run?.end;if(!end)return false;let n=Math.ceil((end-Date.now())/1000);if(n<=0){finish();return true}if($('#clock'))$('#clock').textContent=Math.floor(n/60)+':'+String(n%60).padStart(2,'0');return false}
document.onclick=e=>{
 let a=e.target.closest('[data-a]')?.dataset.a;if(!a||tick())return
 let r=s.run,id=r?.ids[r.i]
 if(a==='quick')start(shuffle(Q).slice(0,10))
 else if(a==='review')start(shuffle(pending()))
 else if(a==='exam')start(shuffle([4,3,3,4,3,3,4].flatMap((n,i)=>shuffle(Q.filter(q=>q.topic===i+1)).slice(0,n))),true)
 else if(a.startsWith('topic')){let q=Q.filter(q=>q.topic===+a.slice(5)&&(filter==='Todas'||(filter==='No vistas'?!stats[q.id].n:stats[q.id].pending)));start(order==='Aleatorio'?shuffle(q):q)}
 else if(a.startsWith('jump'))r.i=+a.slice(4)
 else if(a.startsWith('ans')){if(!r.exam&&r.answers[id]!=null)return;r.answers[id]=+a.slice(3);if(!r.exam)record([[id,r.answers[id]]])}
 else if(a==='flag')r.flags[id]=!r.flags[id]
 else if(a==='finish'){if(confirm('¿Finalizar? Quedan '+(r.ids.length-Object.keys(r.answers).length)+' sin responder.'))finish();return}
 else if(['tables','read'].includes(a))tables=a==='tables'
 else if(a==='sync')return sync()
 else if(a==='export'){let l=document.createElement('a');l.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,events:s.events,pass:s.pass,streak:s.streak,theme:s.theme})],{type:'application/json'}));l.download='progreso.json';l.click();setTimeout(()=>URL.revokeObjectURL(l.href),60000);return}
 else page=a
 save();render();tick();scrollTo(0,0)
}
document.oninput=e=>{if(e.target.id==='search')search()}
document.onchange=async e=>{
 let x=e.target;if(x.id==='filter')filter=x.value;if(x.id==='order')order=x.value
 if(x.id==='import'&&x.files.length)try{let v=JSON.parse(await x.files[0].text());if(v.version!==1||!Number.isInteger(v.pass)||v.pass<1||v.pass>100||!Number.isInteger(v.streak)||v.streak<1||v.streak>99)throw Error()
 merge(v.events);Object.assign(s,{pass:v.pass,streak:v.streak,theme:v.theme});save(s.events);status='Importación completada';render();sync()}catch{alert('Archivo incompatible')}
}
document.onsubmit=e=>{e.preventDefault();let url=$('#url').value.trim(),code=$('#code').value.trim()
 const hasCustomEndpoint=url&&url!==defaultSyncUrl
 if((hasCustomEndpoint||code)&&(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)||code.length<16))return alert('Revisa la URL /exec y el código privado.')
 Object.assign(s,{url,code,syncConfigured:true,theme:$('#theme').value,pass:+$('#pass').value,streak:+$('#streak').value});status='Ajustes guardados';save(url&&code?s.events:[]);render();sync()}
addEventListener('online',sync);document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();sync()}})
matchMedia('(prefers-color-scheme:dark)').onchange=()=>{if(s.theme==='Sistema')render()}
setInterval(tick,1000);setInterval(()=>{if(!document.hidden)sync()},120000)
render();tick();sync()
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>alert('No se pudo activar el modo sin conexión.'))
