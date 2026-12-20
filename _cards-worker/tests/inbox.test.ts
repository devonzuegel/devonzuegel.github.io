import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {decide,listInbox} from '../src/inbox.ts'
import {answerParts} from '../src/notion.ts'
test('persistent private inbox, explicit two-step approval and replay protection',async t=>{
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync('migrations/0003_inbox.sql','utf8'))
 const e:any={NOTION_TOKEN:'test',NOTION_DATA_SOURCE:'test',DB:{prepare(sql:string){
   const stmt=db.prepare(sql)
   return {all:()=>({results:stmt.all()}),bind:(...args:any[])=>({first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)})})}
 }}}
 const sample={title:'Title',prompt:'Question',answer:'Answer',tag:'Sample',importance:'Medium',source:'Citation',url:'https://example.com'}
 for(let i=0;i<12;i++) db.prepare("INSERT INTO inbox(id,state,data,created) VALUES(?,?,?,'2020-01-01')").run(String(i),i===0?'draft':'topic',JSON.stringify(sample))
 let calls=0
 t.mock.method(globalThis,'fetch',async(url:string,options:any)=>{
   calls++
   assert.equal(url,'https://api.notion.com/v1/pages')
   const {properties}=JSON.parse(options.body)
   assert.equal(properties.Importance.select.name,'High')
   assert.equal(answerParts(properties.Answer.rich_text).sources[0].label,'Citation')
   return Response.json({id:'added'})
 })
 assert.equal((await listInbox(e)).length,12)
 await assert.rejects(decide(e,{id:'1',revision:0,action:'add'}))
 await decide(e,{id:'1',revision:0,action:'request',notes:'One question'})
 await decide(e,{id:'2',revision:0,action:'skip'})
 await decide(e,{id:'0',revision:0,action:'save',importance:'High'})
 assert.equal(calls,0)
 const add={id:'0',revision:1,action:'add'}
 await decide(e,add)
 await assert.rejects(decide(e,add))
 assert.equal(calls,1)
 assert.equal((await listInbox(e)).length,10)
})
