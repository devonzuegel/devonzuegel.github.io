import {type Env,HttpError} from './core.ts';
import {card,reviewFlag} from './notion.ts';

export async function queueCheck(e:Env,c:ReturnType<typeof card>,note:string) {
  const tags=c.tags.filter((t:string)=>t!==reviewFlag);
  const source=c.sources[0];
  const data={
    checkCard:c.id,originalPrompt:c.prompt,originalAnswer:c.answer,
    title:c.title,prompt:c.prompt,answer:c.answer,importance:c.importance,
    tag:tags[0]||'Review',extraTags:tags.slice(1),
    source:source?.label||'Original card',url:source?.href||c.url,
    notes:note,reason:'Paused until you review the findings. Verify the original answer against primary sources and explain the evidence.',
    outline:[c.prompt,c.answer,...c.sources.map(s=>s.label+' '+s.href)].join('\n')
  };
  await e.DB.prepare("INSERT INTO inbox(id,state,page,data) VALUES(lower(hex(randomblob(32))),'requested',?,?)")
    .bind(c.id,JSON.stringify(data)).run();
}

export async function closeChecks(e:Env,id:string) {
  await e.DB.prepare("UPDATE inbox SET state='resolved',revision=revision+1 WHERE page=? AND state IN ('requested','checked') AND json_extract(data,'$.checkCard')=?")
    .bind(id,id).run();
}

export function checkEdits(data:any,input:any) {
  for(const key of ['title','prompt','answer','source','url','notes','tag']){
    const value=input[key]??data[key];
    if(typeof value!=='string'||value.length>2000||(!value.trim()&&key!=='notes'))
      throw new HttpError(400,'Check the draft fields. Use up to 2,000 characters each.');
    data[key]=value;
  }
  if(!/^https:\/\//i.test(data.url)||!URL.canParse(data.url))throw new HttpError(400,'Use an HTTPS citation.');
  data.importance=input.importance??data.importance;
  data.extraTags=input.extraTags??data.extraTags;
}
