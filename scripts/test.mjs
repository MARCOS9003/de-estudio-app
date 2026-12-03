import fs from 'node:fs'
import assert from 'node:assert/strict'
const src=fs.readFileSync('dist/app.js','utf8')
const Q=JSON.parse(fs.readFileSync('dist/data/questions.json'))
const s={events:[],streak:2},T=[],main={},esc=String
let stats,history
const run=new Function('Q','s','assert','T',src.slice(src.indexOf('function derive'),src.indexOf('function result'))+`
for(const [i,a] of [Q[0].answer,(Q[0].answer+1)%3,Q[0].answer,Q[0].answer].entries()){
 s.events.push({time:i,rows:[[0,a]]});derive()
 assert.equal(stats[0].pending,[false,true,true,false][i])
}
assert.equal(stats[0].miss,1)
s.streak=3;derive();assert.equal(stats[0].pending,true)
const sample=[4,3,3,4,3,3,4].flatMap((n,i)=>shuffle(Q.filter(q=>q.topic===i+1)).slice(0,n))
assert.equal(new Set(sample.map(q=>q.id)).size,24)
assert.equal(score(sample.map(q=>[q.id,q.answer])),24)
assert.equal(score(sample.map(q=>[q.id,-1])),0)
`)
run(Q,s,assert,T)
console.log('OK')
