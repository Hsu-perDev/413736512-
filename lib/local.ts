import { activePerson, assignPrompt, type Job, type Prefs } from "./team";
import type { MLCEngine } from "@mlc-ai/web-llm";
let runner: MLCEngine | undefined;
let loaded = "";
export function localModelName(j:Job){return activePerson(j)===1?"Qwen2.5-Coder 0.5B":"Qwen3 0.6B";}
export async function localAvailable(){try{const gpu=(navigator as Navigator & {gpu?:{requestAdapter:()=>Promise<unknown>}}).gpu;return !!(await gpu?.requestAdapter());}catch{return false;}}
export function stopLocal() {
  runner?.interruptGenerate();
}
export async function writeLocal(
  j: Job,
  p: Prefs,
  progress: (t: string) => void,
  signal: AbortSignal,
) {
  const gpu = (
    navigator as Navigator & {
      gpu?: { requestAdapter: () => Promise<{ features: Set<string> } | null> };
    }
  ).gpu;
  if (!gpu) throw Error("此瀏覽器不支援 WebGPU，請改用 ChatGPT 協作。");
  progress("正在檢查裝置…");
  const adapter=await gpu.requestAdapter();
  if(!adapter)throw Error("找不到可用圖形處理器，請使用 ChatGPT 協作。");
  const base=activePerson(j)===1?"Qwen2.5-Coder-0.5B-Instruct":"Qwen3-0.6B";
  const model=base+(adapter.features.has("shader-f16")?"-q4f16_1-MLC":"-q4f32_1-MLC");
  if(loaded!==model || !runner){
    if(runner){await runner.unload();runner=undefined;loaded="";}
    if(signal.aborted)throw Error("已停止執行");
    progress("準備 "+localModelName(j)+"…");
    const {CreateMLCEngine}=await import("@mlc-ai/web-llm");
    runner=await CreateMLCEngine(model,{
      initProgressCallback:r=>{if(!signal.aborted)progress("載入 "+localModelName(j)+" "+Math.min(Math.round(r.progress*100),100)+"%");}
    });
    loaded=model;
  }
  if (signal.aborted) throw Error("已停止執行");
  const notes = j.notes
    .filter((n) => n.kind !== "event")
    .map((n) => (p.people[n.by]?.name || p.me) + " ｜ " + n.text)
    ;
  const history = notes.slice(-6).map(n=>n.slice(0,Math.floor(1500/Math.min(6,notes.length)))).join("\n");
  progress("正在撰寫…");
  const r = await runner.chat.completions.create({
    messages: [
      {
        role: "system",
        content: assignPrompt(j, p) + "僅提供結論或成品，請勿輸出思考過程。",
      },
      {
        role: "user",
        content:
          j.brief +
          "\n" +
          (history ? "補充與前文\n" + history : "") +
          "\n/no_think",
      },
    ],
    max_tokens: 1100,
    temperature: 0.5,
    ...(base.startsWith("Qwen3")?{extra_body:{enable_thinking:false}}:{}),
    stream: true,
  });
  let s = ""; let truncated=false;
  for await (const tok of r) {
    if (signal.aborted) throw Error("已停止執行");
    s += tok.choices[0]?.delta?.content || "";
    if(tok.choices[0]?.finish_reason==="length")truncated=true;
    const partial = s.replace(/<think>[\s\S]*?(<\/think>|$)/gi, "").trim();
    if (partial) progress("已產生 " + partial.length + " 字");
  }
  if(truncated)throw Error("裝置模型輸出達上限，已保留先前交件，可用 ChatGPT 接續。");
  const clean = s.replace(/<think>[\s\S]*?(<\/think>|$)/gi, "").trim();
  if (!clean)
    throw Error("沒有收到有效的成果。請精簡任務或改用 ChatGPT 協作。");
  return clean;
}
