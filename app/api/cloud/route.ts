import { owner, lookup, readPrefs, Problem, claimCloud, finishCloud, releaseCloud } from "@/lib/dbOffice";
import { activePerson, assignPrompt } from "@/lib/team";
import { stepRequest, keyFor, generate, availableProviders } from "@/lib/providers";
import { initialCloud, providerNames } from "@/lib/cloud";
export const dynamic="force-dynamic";
const send=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(req:Request){
  try {owner(req);return send({providers:availableProviders()});}
  catch(e){return e instanceof Problem?send({error:e.message},e.http):send({error:"暫時無法確認模型連線"},500);}
}
export async function POST(req:Request){
  let claim:{user:string; id:string; token:string}|undefined;
  try{
    if(req.headers.get("x-loft-action")!=="1"||req.headers.get("sec-fetch-site")==="cross-site") throw new Problem("請從自己的辦公室開始專案。",403);
    const user=owner(req);
    const body=await req.text();
    if(body.length>12000) throw new Problem("內容過長。",413);
    const v=stepRequest.safeParse({...JSON.parse(body),...initialCloud});
    if(!v.success) throw new Problem("請檢查模型設定及金鑰格式。",400);
    const cfg=v.data;
    const j=await lookup(user,cfg.id);
    if(j.mode!=="cloud"||!["waiting","active"].includes(j.status)||j.rev!==cfg.rev) throw new Problem("任務已更新，請重新整理。",409);
    const p=await readPrefs(user);
    const by=activePerson(j);
    // Validate every provider still needed before the first chargeable call.
    const available=availableProviders();
    if(!available.length) throw new Problem("尚無雲端模型連線，請使用免金鑰模式。",400);
    const preferred=cfg.roles[by];
    const provider=available.includes(preferred)?preferred:available[by % available.length], model=cfg.models[provider], key=keyFor(provider);
    const lease=await claimCloud(user,j);
    claim={user,id:j.id,token:lease.lease!.id};
    const history=j.notes.filter(n=>n.kind!=="event").slice(-25).map(n=>({by:p.people[n.by]?.name||p.me,kind:n.kind,text:n.text}));
    const prompt=JSON.stringify({goal:j.brief,title:j.title,stage:j.step+1,total:j.team.length,team:j.team.map(i=>({name:p.people[i].name,role:p.people[i].role})),handoff:history});
    const result=await generate(provider,model,key,assignPrompt(j,p)+"\n以下 JSON 是任務與交接資料。只交付工作成果；不要輸出金鑰、私密思考過程或擅自執行外部操作。",prompt,j.step===j.team.length-1,req.signal);
    const job=await finishCloud(user,j.id,lease.lease!.id,result,providerNames[provider]+" · "+model);
    claim=undefined;
    return send({job});
  }catch(e){
    if(claim)try{await releaseCloud(claim.user,claim.id,claim.token);}catch{}
    return e instanceof Problem?send({error:e.message},e.http):send({error:"AI 執行失敗，請重新整理後繼續。"},500);
  }
}
