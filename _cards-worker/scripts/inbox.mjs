// Owner-only local intake. No Notion writes or approval operations here.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const query=sql=>JSON.parse(execFileSync('./node_modules/.bin/wrangler',
 ['d1','execute','devon-cards','--remote','--json','--command',sql],
 {encoding:'utf8',maxBuffer:16e6})).at(-1).results
const [mode]=process.argv.slice(2)
const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'}).format(new Date())
const hash=s=>createHash('sha256').update(s.trim().toLowerCase()).digest('hex')
const literal=s=>"CAST(X'"+Buffer.from(s).toString('hex')+"' AS TEXT)"
const available="state='requested' AND COALESCE(json_extract(data,'$.workingUntil'),0)<="+Date.now()
if(mode==='claim'){
 const {id,revision}=JSON.parse(readFileSync(0,'utf8'))
 if(!/^(?:[a-f0-9]{64}|[a-f0-9-]{36})$/.test(id)||!Number.isInteger(revision))throw Error('Invalid request')
 console.log(query("UPDATE inbox SET data=json_set(data,'$.workingUntil',"+(Date.now()+900000)+"),revision=revision+1 WHERE id='"+id+"' AND revision="+revision+" AND "+available+" RETURNING revision"))
}else if(mode==='status'){
 const rows=query("SELECT id,state,revision,data FROM inbox WHERE state='scan' OR "+available+" ORDER BY created DESC")
 console.log(JSON.stringify({date,scan:rows.find(x=>x.state==='scan'),requests:rows.filter(x=>x.state==='requested').map(x=>({...x,data:JSON.parse(x.data)}))}))
}else if(mode==='history'){
 console.log(JSON.stringify(query("SELECT state,json_extract(data,'$.title') title,json_extract(data,'$.notes') notes,json_extract(data,'$.importance') importance FROM inbox WHERE state!='scan'")))
}else if(mode==='submit'||mode==='suggest'){
 const manual=mode==='suggest'
 const {items,parent,revision,coverage}=JSON.parse(readFileSync(0,'utf8'))
 if(!Array.isArray(items)||items.length>(parent?5:3))throw Error('Invalid batch')
 if(parent && (!items.length||!/^(?:[a-f0-9]{64}|[a-f0-9-]{36})$/.test(parent)||!Number.isInteger(revision)))throw Error('Invalid request')
 if(manual && parent)throw Error('Suggestions only')
 if(!manual && !parent && !coverage)throw Error('Include coverage')
 const gate=manual?'1':parent?"EXISTS(SELECT 1 FROM inbox WHERE id='"+parent+"' AND state='requested' AND revision="+revision+")":
 "NOT EXISTS(SELECT 1 FROM inbox WHERE id='scan-"+date+"')"
 const check=parent && query("SELECT id FROM inbox WHERE id='"+parent+"' AND json_extract(data,'$.checkCard') IS NOT NULL").length
 if(check && items.length!==1)throw Error('Submit a single researched correction')
 const sql=items.map((item,i)=>{
 const {title,importance,reason,outline,tag,prompt='',answer='',source,url}=item
 if(![title,reason,outline,tag,source,url,...(parent?[prompt,answer]:[])].every(s=>typeof s==='string'&&s.trim()&&s.length<=2000)
 || !['High','Medium','Low'].includes(importance)||new URL(url).protocol!=='https:'||tag.includes(',')||tag.length>100)throw Error('Invalid item '+i)
 const data={title,importance,reason,outline,tag,prompt,answer,source,url,notes:''}
 if(!parent){
   if(!Array.isArray(item.prepared)||item.prepared.length<2||item.prepared.length>5)throw Error('Provide 2–5 source-verified prepared cards per topic')
   data.prepared=item.prepared.map(c=>{
     const fields={title:c.title,prompt:c.prompt,answer:c.answer,source:c.source||source,url:c.url||url}
     if(!Object.values(fields).every(x=>typeof x==='string'&&x.trim()&&x.length<=1500)||new URL(fields.url).protocol!=='https:')throw Error('Invalid prepared card')
     return fields
   })
 }
 if(check){
   const patch=literal(JSON.stringify({prompt,answer,reason,source,url,workingUntil:null}))
   return "UPDATE inbox SET state='checked',data=json_patch(data,"+patch+"),revision=revision+1 WHERE id='"+parent+"' AND "+gate
 }
 const id=hash(parent?parent+':'+i:title)
 return "INSERT OR IGNORE INTO inbox(id,state,data,parent) SELECT '"+id+"','"+(parent?'draft':'topic')+"',"+(parent?"json_set("+literal(JSON.stringify(data))+", '$.extraTags', json(COALESCE((SELECT json_extract(data,'$.extraTags') FROM inbox WHERE id='"+parent+"'),'[]')))":literal(JSON.stringify(data)))+","+(parent?"'"+parent+"'":"NULL")+" WHERE "+gate
 })
 if(!manual&&!check) sql.push(parent?"UPDATE inbox SET state='drafted',revision=revision+1 WHERE id='"+parent+"' AND "+gate:
 "INSERT OR IGNORE INTO inbox(id,state,data) VALUES('scan-"+date+"','scan',"+literal(JSON.stringify(coverage))+")")
 query(sql.join(';'))
 console.log(query("SELECT state,count(*) n FROM inbox GROUP BY state"))
}else throw Error('Use status, history, suggest or submit')
