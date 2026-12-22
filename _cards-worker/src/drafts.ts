import {Env,HttpError} from './core.ts';
import {notion,encodeRich,richPieces} from './notion.ts';
import {properties} from './inbox.ts';

const conflict=()=>new HttpError(409,'Draft changed or is being saved. Refresh Inbox before continuing.');
const plain=(s:string)=>s.replace(/[\uE000-\uE007]/g,'');
const rich=(s:string)=>({rich_text:richPieces(s||'')});
function read(page:any){
  const p=page.properties;
  const text=(key:string)=>encodeRich(p[key]?.rich_text||[]);
  const prompt=encodeRich(p.Question.title);
  const tags=p.Tags.multi_select.map((v:any)=>v.name);
  let meta:any={};
  try{meta=JSON.parse(text('Original metadata'))||{}}catch{}
  const data={title:plain(text('Card title'))||plain(prompt),prompt,answer:text('Answer'),
    source:plain(text('Source')),url:p['Source URL'].url||'',notes:plain(text('Notes')),
    importance:p.Priority.select?.name||'Medium',tag:tags[0]||'',extraTags:tags.slice(1),
    outline:String(meta.outline||''),reason:String(meta.reason||'')};
  // Include content because Notion edit times can have minute precision.
  let revision=0;
  for(const c of JSON.stringify([page.last_edited_time,data]))revision=(Math.imul(revision,31)+c.charCodeAt(0))>>>0;
  return {...data,id:page.id,state:'draft',revision,addedAt:p['Original created']?.date?.start || page.created_time};
}
function fields(d:any){
  return {Question:{title:richPieces(d.prompt)},Answer:rich(d.answer),'Card title':rich(d.title),
    Source:rich(d.source),'Source URL':{url:d.url||null},Notes:rich(d.notes),
    Priority:{select:{name:d.importance}},Tags:{multi_select:[...new Set([d.tag,...d.extraTags||[]].filter(Boolean))].map(name=>({name}))}};
}
async function query(e:Env,filter:any){
  let cursor, rows:any[]=[];
  do{
    const batch=await notion(e,'data_sources/'+e.DRAFT_SOURCE+'/query','POST',{filter,start_cursor:cursor,sorts:[{timestamp:'created_time',direction:'ascending'}]});
    rows.push(...batch.results);cursor=batch.next_cursor;
  }while(cursor);
  return rows;
}
export async function pending(e:Env){
  const pages=await query(e,{property:'Status',select:{equals:'Pending'}});
  const blocked=await e.DB.prepare("SELECT id FROM draft_links WHERE approved IS NOT NULL UNION SELECT id FROM inbox WHERE state='requested' UNION SELECT parent FROM inbox WHERE state='draft' AND id NOT IN (SELECT id FROM draft_links WHERE page IS NOT NULL)").all<any>();
  const ids=new Set(blocked.results.map(r=>r.id));
  return pages.filter(p=>!ids.has(p.id)&&!p.properties['Approved card'].relation.length).map(read);
}

// D1 stores delivery receipts and the automation outbox. Never replay a linked row.
export async function deliver(e:Env){
  const rows=await e.DB.prepare("SELECT * FROM inbox WHERE state='draft' AND id NOT IN (SELECT id FROM draft_links WHERE page IS NOT NULL) LIMIT 10").all<any>();
  for(const row of rows.results){
    const lock=await e.DB.prepare("INSERT INTO draft_links(id,busy) VALUES(?,unixepoch()) ON CONFLICT(id) DO UPDATE SET busy=unixepoch() WHERE page IS NULL AND busy<unixepoch()-180").bind(row.id).run();
    if(!lock.meta.changes)continue;
    const existing=await query(e,{property:'Original draft ID',rich_text:{equals:row.id}});
    if(existing.length>1)throw conflict();
    const d=JSON.parse(row.data);
    let page=existing[0];
    if(!page && row.parent && /^[a-f0-9-]{36}$/.test(row.parent)){
      const original=await notion(e,'pages/'+row.parent);
      if(original.parent?.data_source_id!==e.DRAFT_SOURCE||original.properties.Status.select?.name!=='Pending')throw conflict();
      page=await notion(e,'pages/'+row.parent,'PATCH',{properties:fields(d)});
      // Multiple revisions may map to the same original page.
      await e.DB.prepare("UPDATE draft_links SET page=? WHERE id=?").bind('revision:'+row.id,row.id).run();
      continue;
    }
    if(!page){
      const metadata=JSON.stringify({state:row.state,revision:row.revision,created:row.created,parent:row.parent,reason:d.reason,outline:d.outline});
      const chunks=metadata.match(/[\s\S]{1,1800}/gu)||[];
      page=await notion(e,'pages','POST',{parent:{data_source_id:e.DRAFT_SOURCE},properties:{
        ...fields(d),Status:{select:{name:'Pending'}},'Original draft ID':rich(row.id),
        'Original created':{date:{start:row.created.replace(' ','T')+'Z'}},
        'Original metadata':{rich_text:chunks.flatMap(richPieces)}
      }});
    }
    await e.DB.prepare('UPDATE draft_links SET page=?,busy=0 WHERE id=?').bind(page.id,row.id).run();
  }
}

export async function editDraft(e:Env,input:any,revise:(data:any)=>Promise<void>){
  const {id,action}=input;
  const lock=await e.DB.prepare("INSERT INTO draft_links(id,busy) VALUES(?,unixepoch()) ON CONFLICT(id) DO UPDATE SET busy=unixepoch() WHERE busy<unixepoch()-120").bind(id).run();
  if(!lock.meta.changes)throw conflict();
  try{
    const page=await notion(e,'pages/'+id);
    if(page.parent?.data_source_id!==e.DRAFT_SOURCE||page.archived||page.in_trash)throw conflict();
    const update=(properties:any)=>notion(e,'pages/'+id,'PATCH',{properties});
    const approved=(await e.DB.prepare('SELECT approved FROM draft_links WHERE id=?').bind(id).first<any>())?.approved;
    const finish=(card:string)=>update({Status:{select:{name:'Approved'}},'Approved card':{relation:[{id:card}]}});
    if(approved){
      if(action!=='add'&&action!=='check')throw conflict();
      if(approved==='creating')throw new HttpError(409,'Approval awaiting reconciliation. Check Notion before retrying.');
      await finish(approved);return;
    }
    const d:any=read(page);
    if(page.properties.Status.select?.name!=='Pending'||page.properties['Approved card'].relation.length||d.revision!==input.revision)throw conflict();
    if(await e.DB.prepare("SELECT id FROM inbox WHERE id=? AND state='requested'").bind(id).first())throw conflict();
    for(const k of ['title','prompt','answer','notes','source','url','importance','tag']){
      if(input[k]===undefined)continue;
      if(typeof input[k]!=='string'||input[k].length>2000)throw new HttpError(400,'Check field length.');
      d[k]=input[k];
    }
    if(input.extraTags!==undefined)d.extraTags=input.extraTags;
    if(!Array.isArray(d.extraTags)||d.extraTags.length>29||[d.tag,...d.extraTags].some(t=>typeof t!=='string'||t.includes(',')||t.length>100)
      ||!['High','Medium','Low'].includes(d.importance)||(d.url&&!/^https:\/\//i.test(d.url)))throw new HttpError(400,'Check tags, priority, and source URL.');
    if(action==='skip'){await update({Status:{select:{name:'Rejected'}},Notes:rich(d.notes)});return}
    if(action==='save')return read(await update(fields(d))).revision;
    if(action==='request'){await update(fields(d));await revise(d);return}
    if(action!=='add')throw conflict();
    const live=properties(d);
    await update(fields(d));
    // Reserve before POST. An ambiguous response must never cause a second creation.
    await e.DB.prepare("UPDATE draft_links SET approved='creating' WHERE id=?").bind(id).run();
    const card=await notion(e,'pages','POST',{parent:{data_source_id:e.NOTION_DATA_SOURCE},properties:live});
    await e.DB.prepare('UPDATE draft_links SET approved=? WHERE id=?').bind(card.id,id).run();
    await finish(card.id);
  }finally{await e.DB.prepare('UPDATE draft_links SET busy=0 WHERE id=?').bind(id).run()}
}
