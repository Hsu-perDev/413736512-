import { z } from "zod";

const line = (n:number) => z.string().trim().max(n);
const hex = z.string().regex(/^#[a-fA-F0-9]{6}$/);
export const designSchema = z.object({
  name: line(80).min(1),
  format: z.enum(["poster","square","wide"]),
  layout: z.enum(["editorial","center","split"]),
  motif: z.enum(["prism","orbit","ribbon","grid","bloom","wave","collage","minimal"]),
  palette: z.object({background:hex,ink:hex,accent:hex,secondary:hex}),
  eyebrow: line(55),
  headline: line(90).min(1),
  subheadline: line(120),
  footer: line(130),
  seed: z.number().int().min(0).max(1000000),
  description: line(250).optional(),
});
export type Design = z.infer<typeof designSchema>;
const block = /\x60\x60\x60loft-design\s*\n([\s\S]*?)\x60\x60\x60/gi;
export function parseDesigns(text:string):Design[] {
  const parsed:Design[] = [];
  for(const m of text.matchAll(block)){
    if(m[1].length>6000)continue;
    try {const v=designSchema.safeParse(JSON.parse(m[1]));if(v.success)parsed.push(v.data);}catch{}
    if(parsed.length>=4)break;
  }
  return parsed;
}
export const stripDesigns = (text:string) => text.replace(block,"").trim();
export const dimensions = {poster:[1080,1350],square:[1080,1080],wide:[1600,900]} as const;
export const designExample: Design = {
  name:"策展主視覺",format:"poster",layout:"editorial",motif:"prism",palette:{background:"#101D3D",ink:"#F4F6EF",accent:"#FF684C",secondary:"#48E1DB"},eyebrow:"EDTECH GRADUATION EXHIBITION",headline:"學習，\n未完待續",subheadline:"讓教育與科技的想像交會",footer:"EDTECH  /  LEARNING UNFOLDED",seed:612,description:"深藍背景、珊瑚橘與青色的幾何交會，呈現探索與成長。"
};
export const designInstruction = "需要視覺成品時，除了設計論述，務必輸出 1–3 個合法的 fenced loft-design JSON（每個獨立區塊），網站將直接將 AI 指定的版面、配色、圖形及文字繪成可下載 PNG。不是描述圖案或提供圖片提示詞而已。可按專案選擇格式與圖形，確保字數精簡，不虛構日期、地點、品牌或資料。可另外使用圖像生成工具並透過 attach_loft_image 交付真正的 PNG/JPEG/WebP，但只有實際取得檔案位元組時才呼叫，絕不可虛構 URL 或 Base64。即使沒有圖像工具，仍交付合法 JSON。欄位格式：\n"+
  "\x60\x60\x60loft-design\n"+JSON.stringify(designExample)+"\n\x60\x60\x60\n"+
  "format: poster (1080×1350), square (1080×1080), wide (1600×900)；layout: editorial, center, split；motif: prism, orbit, ribbon, grid, bloom, wave, collage, minimal。palette 四個欄位請使用六位十六進位色碼。請依實際專案重新設計，不要照抄範例。";
