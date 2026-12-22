import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {decide,listInbox} from '../src/inbox.ts'
import {updateCard} from '../src/groups.ts'
import {reviewFlag} from '../src/notion.ts'

test('fact checks pause, retain notes, require explicit resolution and patch the original once',async t=>{
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync('migrations/0003_inbox.sql','utf8'))
 db.exec('CREATE TABLE reviews(id TEXT,card_id TEXT,state TEXT)')
 const e:any={NOTION_TOKEN:'test',NOTION_DATA_SOURCE:'test',DB:{prepare(sql:string){
   const stmt=db.prepare(sql)
   return {all:()=>({results:stmt.all()}),bind:(...args:any[])=>({first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)})})}
 }}}
 const id=crypto.randomUUID()
 const page:any={id,parent:{data_source_id:'test'},last_edited_time:'v1',properties:{
    Card:{title:[{plain_text:'Title'}]},Prompt:{rich_text:[{plain_text:'Question'}]},
    Answer:{rich_text:[{plain_text:'Old'}]},Tags:{multi_select:[{name:'Existing'}]}
 }}
 let writes=0
 t.mock.method(globalThis,'fetch',async(url:string,init:any)=>{
   assert.ok(url.endsWith('/pages/'+id))
   if(init.method==='PATCH'){
     const {properties}=JSON.parse(init.body)
     assert.ok(!properties.Due && !properties.Ease)
     Object.assign(page.properties,properties)
     page.last_edited_time='v'+(++writes+1)
   }
   return Response.json(page)
 })
 const paused=await updateCard(e,{cardId:id,version:'v1',tags:['Existing',reviewFlag],issueNote:'Why?'})
 assert.ok(paused.tags.includes(reviewFlag))
 const [request]=await listInbox(e)
 assert.equal(request.notes,'Why?')
 assert.equal(request.state,'requested')
 await assert.rejects(decide(e,{...request,action:'add'}))
 db.exec("UPDATE inbox SET state='checked',data=json_set(data,'$.answer','Corrected'),revision=1")
 const [draft]=await listInbox(e)
 assert.equal(draft.state,'draft')
 assert.equal(writes,1)
 await decide(e,{...draft,action:'add'})
 assert.equal(writes,2)
 assert.deepEqual(page.properties.Tags.multi_select,[{name:'Existing'}])
 assert.equal(page.properties.Answer.rich_text[0].text.content,'Corrected')
 assert.deepEqual(await listInbox(e),[])
 await assert.rejects(decide(e,{...draft,action:'add'}))
})
