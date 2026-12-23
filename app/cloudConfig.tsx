"use client";
import React from "react";
import { ShieldCheck, Settings2 } from "lucide-react";
import { providerNames, type Provider, type CloudConfig } from "@/lib/cloud";
import type { Prefs } from "@/lib/team";
export function ModelSettings({config,set,p,disabled=false}: {config:CloudConfig,set:(v:CloudConfig)=>void,p:Prefs,disabled?:boolean}) {
 const providers=Object.keys(providerNames) as Provider[];
 const used=providers.filter(q=>config.roles.includes(q));
 return <div className="modelSettings">
   <div className="fieldhead"><b>AI 模型配置</b><Settings2 size={18}/></div>
   <div className="modelPresets">{providers.map(q=><button type="button" key={q} className="secondary" disabled={disabled} onClick={()=>set({...config,roles:Array(5).fill(q)})}>全隊 {providerNames[q]}</button>)}</div>
   <div className="modelRoles">{p.people.map((person,i)=><label key={i} className="modelRole"><span>{person.name} · {person.role}</span><select aria-label={person.name+" 的模型"} disabled={disabled} value={config.roles[i]} onChange={e=>set({...config,roles:config.roles.map((q,n)=>n===i?e.target.value as Provider:q)})}>{providers.map(q=><option key={q} value={q}>{providerNames[q]}</option>)}</select></label>)}</div>
   {used.map(q=><section className="modelProvider" key={q}>
     <b>{providerNames[q]}</b>
     <label className="field">模型 ID<input value={config.models[q]} required maxLength={140} disabled={disabled} onChange={e=>set({...config,models:{...config.models,[q]:e.target.value}})}/></label>
     <label className="field">API 金鑰<input type="password" autoComplete="off" spellCheck={false} maxLength={512} disabled={disabled} value={config.keys[q]} placeholder="輸入服務金鑰（或使用後端已設定的金鑰）" onChange={e=>set({...config,keys:{...config.keys,[q]:e.target.value.trim()}})}/></label>
   </section>)}
   <div className="modelPrivacy"><ShieldCheck size={18}/><span>金鑰只留在目前開啟的頁面記憶體，重新整理後須再次輸入。任務與必要交接內容將傳至所選服務；API 可能另計費。</span></div>
 </div>
}
