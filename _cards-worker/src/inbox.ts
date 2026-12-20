import { Env, HttpError } from './core.ts';
import { notion } from './notion.ts';
import { isImportance } from './schedule.ts';

const conflict = () => new HttpError(409,'This item changed. Refresh Inbox before continuing.');
export async function listInbox(e:Env) {
  const rows = await e.DB.prepare(`SELECT id,state,revision,data FROM inbox
    WHERE state IN ('topic','requested','draft','publishing') ORDER BY created,id`).all<any>();
  return rows.results.map(({data,...row})=>({...JSON.parse(data),...row}));
}

export function properties(data:any) {
  const {title,prompt,answer,tag,importance,source,url}=data;
  if (![title,prompt,answer,source].every(v=>typeof v==='string' && v.trim() && v.length<=2000)
      || !isImportance(importance) || typeof tag!=='string' || !tag.trim() || tag.length>100 || tag.includes(',')
      || typeof url!=='string' || !URL.canParse(url) || new URL(url).protocol!=='https:') {
    throw new HttpError(400,'Include a title, question, answer, one tag and a linked HTTPS source.');
  }
  const piece=(content:string)=>({type:'text',text:{content}});
  return {Card:{title:[piece(title)]}, Prompt:{rich_text:[piece(prompt)]},
    Answer:{rich_text:[piece(answer),piece('\n\nSource: '),{type:'text',text:{content:source,link:{url}}}]},
    Tags:{multi_select:[{name:tag.trim()}]}, Importance:{select:{name:importance}}};
}

export async function decide(e:Env,input:any) {
  const {id,revision,action}=input;
  const row=await e.DB.prepare('SELECT * FROM inbox WHERE id=? AND revision=?').bind(id,revision).first<any>();
  if (!row || !['topic','draft','requested','publishing'].includes(row.state)) throw conflict();
  const data=JSON.parse(row.data);
  const change=async(state:string,page:string|null=null)=>{
    const result=await e.DB.prepare('UPDATE inbox SET state=?,data=?,revision=revision+1,page=? WHERE id=? AND revision=?')
      .bind(state,JSON.stringify(data),page,id,row.revision).run();
    if (!result.meta.changes) throw conflict();
    row.revision++;
  };
  if(row.state==='publishing'){
    if(action!=='check') throw conflict();
    const match=await notion(e,'data_sources/'+e.NOTION_DATA_SOURCE+'/query','POST',{
      filter:{and:[{property:'Card',title:{equals:data.title}},{property:'Prompt',rich_text:{equals:data.prompt}}]}});
    if(match.results.length!==1) throw new HttpError(409,'Could not confirm a unique Notion card. Check Notion before retrying.');
    await change('added',match.results[0].id);
    return;
  }
  if(action==='skip'){
    if(typeof input.notes==='string') data.notes=input.notes.slice(0,2000);
    await change('skipped');return;
  }
  if(row.state==='requested') throw conflict();
  for(const key of ['importance','notes','tag',...(row.state==='draft'?['title','prompt','answer','source','url']:[])]){
    if(input[key]===undefined) continue;
    if(typeof input[key]!=='string'||input[key].length>2000) throw new HttpError(400,'Keep fields under 2,000 characters.');
    data[key]=input[key].trim();
  }
  if(!isImportance(data.importance)) throw new HttpError(400,'Choose an importance.');
  if(action==='save'){await change(row.state);return;}
  if(action==='request'){await change('requested');return;}
  if(action!=='add'||row.state!=='draft') throw conflict();
  const fields=properties(data);
  await change('publishing');
  let page;
  try {
    page=await notion(e,'pages','POST',{parent:{type:'data_source_id',data_source_id:e.NOTION_DATA_SOURCE},properties:fields});
  } catch(error) {
    if(error instanceof HttpError && [429,503].includes(error.status)) await change('draft');
    throw error;
  }
  await change('added',page.id);
}
