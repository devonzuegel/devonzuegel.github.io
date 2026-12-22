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
   assert.deepEqual(properties.Tags.multi_select,[{name:'Sample'},{name:'Pricing'}])
   assert.equal(properties.Importance.select.name,'High')
   assert.equal(answerParts(properties.Answer.rich_text).sources[0].label,'Citation')
   return Response.json({id:'added'})
 })
 assert.equal((await listInbox(e)).length,12)
 await assert.rejects(decide(e,{id:'1',revision:0,action:'add'}))
 await decide(e,{id:'1',revision:0,action:'request',notes:'One question'})
 await decide(e,{id:'2',revision:0,action:'skip'})
 await decide(e,{id:'0',revision:0,action:'save',importance:'High',extraTags:['Pricing','pricing','Pricing']})
 assert.equal(calls,0)
 const add={id:'0',revision:1,action:'add'}
 await decide(e,add)
 await assert.rejects(decide(e,add))
 assert.equal(calls,1)
 assert.equal((await listInbox(e)).length,10)
})

test('immediate drafts, safe revisions, cancellation and queued research',async()=>{
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync('migrations/0003_inbox.sql','utf8'))
 const e:any={DB:{
   batch:(statements:any[])=>statements.map(stmt=>stmt.run()),
   prepare(sql:string){
     const stmt=db.prepare(sql)
     return {all:()=>({results:stmt.all()}),bind:(...args:any[])=>({first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)})})}
   }
 }}
 const seed={title:'Title',prompt:'Question',answer:'42',source:'Citation',url:'https://example.com'}
 const topic={title:'Topic',tag:'Test',importance:'Medium',prepared:[seed,{...seed,prompt:'Second'}]}
 for(const id of ['first','second'])db.prepare("INSERT INTO inbox(id,state,data) VALUES(?,'topic',?)").run(id,JSON.stringify(topic))
 assert.equal((await listInbox(e))[0].prepared,undefined)
 await decide(e,{id:'first',revision:0,action:'request',importance:'High'})
 const drafts=(await listInbox(e)).filter(x=>x.state==='draft')
 assert.equal(drafts.length,2)
 assert.equal(drafts[0].importance,'High')
 let finish:any
 e.AI={run:()=>new Promise(resolve=>{finish=resolve})}
 const pending=decide(e,{id:'second',revision:0,action:'request',notes:'Shorten'})
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal((await listInbox(e)).find(x=>x.id==='second').drafting,true)
 await decide(e,{id:'second',revision:1,action:'skip'})
 const response=JSON.stringify([{...seed,sourceIndex:0,prompt:'Updated'}])
 finish({response})
 await pending
 assert.equal((await listInbox(e)).length,2)
 e.AI.run=async()=>({response})
 await decide(e,{id:drafts[0].id,revision:0,action:'request',notes:'Shorten'})
 assert.ok((await listInbox(e)).some(i=>i.prompt==='Updated'))
 e.AI.run=async()=>({response:response.replace('42','900')})
 await decide(e,{id:drafts[1].id,revision:0,action:'request',notes:'Update number'})
 const queued=(await listInbox(e)).find(i=>i.state==='requested')
 assert.equal(queued.drafting,false)
 assert.equal(queued.answer,'42')
})

test('Notion drafts require approval, detect stale edits and serialize retries',async t=>{
 const db=new DatabaseSync(':memory:')
 for(const f of ['0003_inbox','0004_drafts'])db.exec(readFileSync('migrations/'+f+'.sql','utf8'))
 const e:any={NOTION_TOKEN:'test',DRAFT_SOURCE:'drafts',NOTION_DATA_SOURCE:'live',DB:{prepare(sql:string){
   const stmt=db.prepare(sql)
   return {all:()=>({results:stmt.all()}),bind:(...args:any[])=>({first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)})})}
 }}}
 const id=crypto.randomUUID()
 const page:any={id,parent:{data_source_id:'drafts'},properties:{Question:{title:[{plain_text:'Question'}]},Answer:{rich_text:[{plain_text:'Answer'}]},Priority:{select:null},Tags:{multi_select:[]},'Source URL':{url:null},Status:{select:{name:'Pending'}},'Approved card':{relation:[]}}}
 let created=0
 t.mock.method(globalThis,'fetch',async(url:string,options:any)=>{
   if(url.endsWith('/query'))return Response.json({results:page.properties.Status.select.name==='Pending'?[page]:[]})
   if(url.endsWith('/pages')){
     assert.equal(JSON.parse(options.body).parent.data_source_id,'live')
     created++
     return Response.json({id:'approved'})
   }
   if(options.method==='PATCH')Object.assign(page.properties,JSON.parse(options.body).properties)
   return Response.json(page)
 })
 page.created_time='2026-12-21T14:00:00Z'
 assert.equal((await listInbox(e))[0].addedAt,page.created_time)
 page.properties['Original created']={date:{start:'2026-12-18T12:00:00Z'}}
 const [draft]=await listInbox(e)
 assert.equal(draft.addedAt,'2026-12-18T12:00:00Z')
 const revision=await decide(e,{id,revision:draft.revision,action:'save',answer:'Updated'})
 assert.equal((await listInbox(e))[0].answer,'Updated')
 await assert.rejects(decide(e,{id,revision:draft.revision,action:'add'}))
 await decide(e,{id,revision,action:'skip'})
 assert.equal(created,0)
 assert.equal(page.properties.Status.select.name,'Rejected')
 page.properties.Status.select.name='Pending'
 const approval={id,revision,action:'add'}
 await decide(e,approval)
 await decide(e,approval)
 assert.equal(created,1)
 assert.equal(page.properties['Approved card'].relation[0].id,'approved')
 assert.equal((await listInbox(e)).length,0)
})
