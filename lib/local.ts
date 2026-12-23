import { assignPrompt, type Job, type Prefs } from "./team";
import type { MLCEngine } from "@mlc-ai/web-llm";
let runner: MLCEngine | undefined;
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
  if (!runner) {
    progress("正在檢查裝置…");
    const adapter = await gpu.requestAdapter();
    if (!adapter) throw Error("找不到可用的圖形處理器，請改用 ChatGPT 協作。");
    const model = adapter.features.has("shader-f16")
      ? "Qwen3-0.6B-q4f16_1-MLC"
      : "Qwen3-0.6B-q4f32_1-MLC";
    progress("正在載入本機 AI…");
    const { CreateMLCEngine } = await import("@mlc-ai/web-llm");
    runner = await CreateMLCEngine(model, {
      initProgressCallback: (r) => {
        if (!signal.aborted)
          progress(
            "載入本機 AI　" + Math.min(Math.round(r.progress * 100), 100) + "%",
          );
      },
    });
  }
  if (signal.aborted) throw Error("已停止執行");
  const history = j.notes
    .filter((n) => n.kind !== "event")
    .map((n) => (p.people[n.by]?.name || p.me) + " ｜ " + n.text)
    .join("\n")
    .slice(-1150);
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
    extra_body: { enable_thinking: false },
    stream: true,
  });
  let s = "";
  for await (const tok of r) {
    if (signal.aborted) throw Error("已停止執行");
    s += tok.choices[0]?.delta?.content || "";
    const partial = s.replace(/<think>[\s\S]*?(<\/think>|$)/gi, "").trim();
    if (partial) progress("已產生 " + partial.length + " 字");
  }
  const clean = s.replace(/<think>[\s\S]*?(<\/think>|$)/gi, "").trim();
  if (!clean)
    throw Error("沒有收到有效的成果。請精簡任務或改用 ChatGPT 協作。");
  return clean;
}
