import { env } from "cloudflare:workers";
import { z } from "zod";
import { initialCloud, providerNames, type Provider } from "./cloud";
import { Problem } from "./dbOffice";
const provider = z.enum(["openai","anthropic","gemini"]);
const model = z.string().trim().min(1).max(140).regex(/^[a-zA-Z0-9_.:-]+$/);
const secret = z.string().trim().max(512);
export const stepRequest = z.object({id:z.string().uuid(), rev:z.number().int().nonnegative(),
  roles:z.array(provider).length(5),
  models:z.object({openai:model,anthropic:model,gemini:model}),
  keys:z.object({openai:secret,anthropic:secret,gemini:secret})
});
export type StepRequest = z.infer<typeof stepRequest>;
const envNames: Record<Provider,string> = {openai:"LOFT_OPENAI_KEY",anthropic:"LOFT_ANTHROPIC_KEY",gemini:"LOFT_GEMINI_KEY"};
export function availableProviders():Provider[] {
  return (Object.keys(envNames) as Provider[]).filter(p=>{
    const value=(env as unknown as Record<string,string>)[envNames[p]];
    return !!value && /^[\x21-\x7e]+$/.test(value);
  });
}
export function keyFor(p:Provider) {
  const key = (env as unknown as Record<string,string>)[envNames[p]];
  if (!key || !/^[\x21-\x7e]+$/.test(key)) throw new Problem(providerNames[p] + " 尚未設定有效 API 金鑰。",400);
  return key;
}
export async function generate(p:Provider, model:string, key:string, system:string, prompt:string, final:boolean, signal?:AbortSignal) {
  const max = final ? 6500 : 3000;
  const headers:Record<string,string> = {"Content-Type":"application/json"};
  let url:string, payload:unknown;
  if(p==="openai"){
    url="https://api.openai.com/v1/chat/completions";
    headers.Authorization="Bearer "+key;
    payload={model,messages:[{role:"system",content:system},{role:"user",content:prompt}],max_completion_tokens:max};
  }else if(p==="anthropic"){
    url="https://api.anthropic.com/v1/messages";
    headers["x-api-key"]=key;
    headers["anthropic-version"]="2023-06-01";
    payload={model,system,messages:[{role:"user",content:prompt}],max_tokens:max};
  }else{
    url="https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(model)+":generateContent";
    headers["x-goog-api-key"]=key;
    payload={systemInstruction:{parts:[{text:system}]},contents:[{role:"user",parts:[{text:prompt}]}],generationConfig:{maxOutputTokens:max}};
  }
  let r:Response;
  try{
    const timeout=AbortSignal.timeout(95000);
    r=await fetch(url,{method:"POST",headers,body:JSON.stringify(payload),redirect:"error",signal:signal ? AbortSignal.any([signal,timeout]):timeout});
  }catch{
    throw new Problem(providerNames[p]+" 連線逾時或失敗，請稍後從這一階段繼續。",502);
  }
  if(!r.ok) throw new Problem(providerNames[p]+(r.status===401||r.status===403 ? " 金鑰無效或沒有模型權限。" : r.status===429 ? " 額度或頻率受限。" : r.status===404 ? " 找不到模型，請檢查模型 ID。" : " API 呼叫失敗（"+r.status+"）。"),502);
  const data=await r.json() as any;
  const text = p==="openai"?data.choices?.[0]?.message?.content:p==="anthropic"?data.content?.filter((x:any)=>x.type==="text").map((x:any)=>x.text).join("\n"):data.candidates?.[0]?.content?.parts?.filter((x:any)=>!x.thought).map((x:any)=>x.text||"").join("\n");
  const truncated=p==="openai"?data.choices?.[0]?.finish_reason==="length":p==="anthropic"?data.stop_reason==="max_tokens":data.candidates?.[0]?.finishReason==="MAX_TOKENS";
  if(truncated) throw new Problem(providerNames[p]+" 輸出已達上限，請精簡專案需求或換模型後重試。",422);
  if(typeof text!=="string"||!text.trim()||text.length>20000) throw new Problem(providerNames[p]+" 未回傳有效的完整文字成果。",502);
  return text.trim();
}
