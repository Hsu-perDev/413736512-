import { env } from "cloudflare:workers";
import { z } from "zod";
import { parseDesigns } from "./design";
import {
  defaultPrefs,
  type Job,
  type Prefs,
  type Note,
  type Data,
  activePerson,
  projectTeam,
} from "./team";
export class Problem extends Error {
  constructor(
    message: string,
    public http = 400,
  ) {
    super(message);
  }
}
function check(ok: unknown, msg: string, status = 400): asserts ok {
  if (!ok) throw new Problem(msg, status);
}
const sql = () => {
  if (!env.DB) throw new Problem("暫時連不上資料庫，請稍後再試。", 503);
  return env.DB;
};
const str = (n: number) => z.string().trim().min(1).max(n);
const key = z.string().uuid(),
  version = z.number().int().nonnegative();
const member = z.number().int().min(0).max(4);
const unit = z.object({ name: str(14), role: str(24), skill: str(480) });
const mode = z.enum(["chat", "local", "manual", "cloud"]);
const settings = z.object({
  office: str(24),
  me: str(16),
  people: z.array(unit).length(5),
  rev: version,
});
const actions = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("new"),
    title: str(90),
    brief: str(6000),
    meeting: z.boolean().optional(),
    project: z.boolean().optional(),
    visual: z.boolean().optional(),
    team: z
      .array(member)
      .min(1)
      .max(5)
      .refine((a) => new Set(a).size === a.length),
    mode,
  }),
  z.object({ op: z.literal("prefs"), prefs: settings }),
  z.object({ op: z.literal("begin"), id: key, rev: version }),
  z.object({ op: z.literal("note"), id: key, rev: version, text: str(2500) }),
  z.object({
    op: z.literal("submit"),
    id: key,
    rev: version,
    text: str(20000),
    by: member,
    source: z.enum(["Qwen2.5-Coder 0.5B","Qwen3 0.6B"]).optional(),
  }),
  z.object({ op: z.literal("mode"), id: key, rev: version, mode }),
  z.object({ op: z.literal("approve"), id: key, rev: version }),
  z.object({ op: z.literal("revise"), id: key, rev: version, text: str(2500) }),
  z.object({ op: z.literal("remove"), id: key, rev: version }),
]);
export function owner(req: Request) {
  const uid =
    req.headers.get("oai-authenticated-user-id") ||
    (import.meta.env.DEV ? "loft-preview-user" : "");
  check(uid, "請登入後再開啟辦公室。", 401);
  return uid;
}
export async function readPrefs(user: string): Promise<Prefs> {
  const item = await sql()
    .prepare("SELECT prefs FROM desks WHERE owner=?")
    .bind(user)
    .first<{ prefs: string }>();
  return item ? JSON.parse(item.prefs) : defaultPrefs;
}
export async function lookup(user: string, id: string): Promise<Job> {
  check(key.safeParse(id).success, "請提供正確的任務編號。");
  const r = await sql()
    .prepare("SELECT data FROM jobs WHERE owner=? AND id=?")
    .bind(user, id)
    .first<{ data: string }>();
  check(r, "找不到這個任務。", 404);
  return JSON.parse(r.data);
}
export async function desk(user: string): Promise<Data> {
  const [prefs, rows] = await Promise.all([
    readPrefs(user),
    sql()
      .prepare("SELECT data FROM jobs WHERE owner=? ORDER BY updated DESC")
      .bind(user)
      .all<{ data: string }>(),
  ]);
  return { prefs, jobs: rows.results.map((r) => JSON.parse(r.data)) };
}
const conflict = "這筆資料剛剛有更新，請重新開啟再試。";
export async function update(
  user: string,
  action: unknown,
): Promise<{ job?: Job; prefs?: Prefs; removed?: string }> {
  const v = actions.safeParse(action);
  check(v.success, "請檢查所有欄位和字數。");
  const a = v.data,
    now = Date.now();
  if (a.op === "prefs") {
    const prefs = { ...a.prefs, rev: a.prefs.rev + 1 };
    const r = await sql()
      .prepare(
        "INSERT INTO desks (owner,prefs,rev) VALUES (?,?,?) ON CONFLICT (owner) DO UPDATE SET prefs=excluded.prefs,rev=excluded.rev WHERE desks.rev=?",
      )
      .bind(user, JSON.stringify(prefs), prefs.rev, a.prefs.rev)
      .run();
    check(r.meta.changes === 1, conflict, 409);
    return { prefs };
  }
  if (a.op === "new") {
    const j: Job = {
      id: crypto.randomUUID(),
      title: a.title,
      brief: a.brief,
      meeting: !!a.meeting,
      project: !!a.project,
      visual: !!a.project && !!a.visual,
      round: 0,
      attachments: [],
      team: a.project ? [...projectTeam] : a.team,
      status: "waiting",
      notes: [],
      result: "",
      created: now,
      updated: now,
      mode: a.mode,
      rev: 1,
      step: 0,
    };
    await sql()
      .prepare("INSERT INTO jobs(id,owner,data,rev,updated) VALUES(?,?,?,?,?)")
      .bind(j.id, user, JSON.stringify(j), 1, now)
      .run();
    return { job: j };
  }
  const j = await lookup(user, a.id);
  check(j.rev === a.rev, conflict, 409);
  check(!j.lease || j.lease.until < now, "模型正在交付這個階段，請等待或稍後重新整理。", 409);
  delete j.lease;
  if (a.op === "remove") {
    const r = await sql()
      .prepare("DELETE FROM jobs WHERE owner=? AND id=? AND rev=?")
      .bind(user, j.id, j.rev)
      .run();
    check(r.meta.changes === 1, conflict, 409);
    if (env.BUCKET && j.attachments?.length) try { await env.BUCKET.delete(j.attachments.map(x => "jobs/"+j.id+"/"+x.id)); } catch {}
    return { removed: j.id };
  }
  const note = (kind: Note["kind"], text: string, by = -1) =>
    j.notes.push({ at: now, kind, by, text });
  if (a.op === "approve") {
    check(j.status === "review" && j.result, "尚未收到完整成果。");
    j.status = "done";
    note("event", "已核准成果並歸檔");
  } else if (a.op === "revise") {
    check(
      j.status === "review" || j.status === "done",
      "目前沒有可退回的成果。",
    );
    note("revision", a.text);
    j.status = "waiting";
    j.step = 0;
    j.round = (j.round || 0) + 1;
  } else if (a.op === "note") {
    check(j.status !== "done", "請先將成果退回修改。");
    note("comment", a.text);
  } else {
    check(j.status === "waiting" || j.status === "active", "此任務已經交件。");
    if (a.op === "begin") {
      if (j.status === "active") return { job: j };
      j.status = "active";
      note("event", "開始處理任務", activePerson(j));
    } else if (a.op === "mode") {
      j.mode = a.mode;
      j.status = "waiting";
      note("event", "已更新執行方式");
    } else if (a.op === "submit") {
      check(a.by === activePerson(j), "請依照分工順序交接。", 409);
      validateDesign(j,a.text,a.by);
      if(j.mode==="local"&&a.source)note("event","模型交付 · "+a.source,a.by);
      if (j.step === j.team.length - 1) {
        note("result", a.text, a.by);
        j.status = "review";
        j.result = a.text;
      } else {
        note("step", a.text, a.by);
        j.step += 1;
        j.status = "active";
      }
    }
  }
  j.rev += 1;
  j.updated = now;
  const raw = JSON.stringify(j);
  check(
    new TextEncoder().encode(raw).length < 1250000,
    "任務紀錄已滿，請另開新任務。",
  );
  const r = await sql()
    .prepare(
      "UPDATE jobs SET data=?, rev=?, updated=? WHERE owner=? AND id=? AND rev=?",
    )
    .bind(raw, j.rev, now, user, j.id, a.rev)
    .run();
  check(r.meta.changes === 1, conflict, 409);
  return { job: j };
}

// A lease protects each paid phase against concurrent tabs/repeated clicks.
async function saveCloud(user:string,j:Job,expected:number) {
  j.rev=expected+1;
  j.updated=Date.now();
  const raw=JSON.stringify(j);
  check(new TextEncoder().encode(raw).length<1250000,"任務紀錄已滿，請另開新任務。");
  const r=await sql().prepare("UPDATE jobs SET data=?, rev=?, updated=? WHERE owner=? AND id=? AND rev=?")
    .bind(raw,j.rev,j.updated,user,j.id,expected).run();
  check(r.meta.changes===1,conflict,409);
  return j;
}
export async function claimCloud(user:string,j:Job) {
  check(j.mode==="cloud" && (j.status==="waiting"||j.status==="active"),"任務無法執行。",409);
  check(!j.lease||j.lease.until<Date.now(),"此階段正在執行，請稍後再試。",409);
  const rev=j.rev;
  j.lease={id:crypto.randomUUID(),until:Date.now()+120000};
  j.status="active";
  return saveCloud(user,j,rev);
}
export async function finishCloud(user:string,id:string,token:string,text:string,model:string) {
  const j=await lookup(user,id);
  check(j.lease?.id===token&&j.lease.until>=Date.now(),"執行階段已更新。",409);
  const by=activePerson(j), last=j.step===j.team.length-1;
  validateDesign(j,text,by);
  j.notes.push({at:Date.now(),by,kind:"event",text:"模型交付 · "+model});
  j.notes.push({at:Date.now(),by,kind:last?"result":"step",text});
  if(last){j.result=text;j.status="review";}else{j.step++;j.status="active";}
  delete j.lease;
  return saveCloud(user,j,j.rev);
}
export async function releaseCloud(user:string,id:string,token:string) {
  const j=await lookup(user,id);
  if(j.lease?.id!==token)return;
  delete j.lease;
  j.status="waiting";
  return saveCloud(user,j,j.rev);
}


// Only explicitly visual projects require a real, renderable design.
// Reject an empty visual handoff rather than awarding fictional completion.
function validateDesign(j:Job,text:string,by:number) {
  if(j.project && j.visual && by===2) check(parseDesigns(text).length>0 || j.attachments?.some(a=>a.by===2&&a.round===(j.round||0)), "視覺階段需要有效的 loft-design 設計或實際圖片檔。請重新交付。",422);
}
export async function attachRaster(user:string,id:string,rev:number,name:string,mime:string,bytes:Uint8Array,fromAI=false) {
  const j=await lookup(user,id);
  check(j.rev===rev,conflict,409);
  check(!j.lease || j.lease.until<Date.now(),"此階段正在執行，請稍後再試。",409);
  check(j.status!=="done" && (!fromAI || (j.mode==="chat"&&["active","waiting"].includes(j.status))),"目前無法加入圖檔。",409);
  check(env.BUCKET,"暫時無法使用圖片儲存空間。",503);
  check(bytes.length>12&&bytes.length<=2250000,"圖片需小於 2.25 MB。",413);
  const png=bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71&&bytes[4]===13&&bytes[5]===10&&bytes[6]===26&&bytes[7]===10;
  const jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes.at(-2)===255&&bytes.at(-1)===217;
  const webp=String.fromCharCode(...bytes.slice(0,4))==="RIFF"&&String.fromCharCode(...bytes.slice(8,12))==="WEBP";
  check((mime==="image/png"&&png)||(mime==="image/jpeg"&&jpg)||(mime==="image/webp"&&webp),"僅接受真正的 PNG、JPEG 或 WebP 圖檔。",415);
  check(typeof name==="string"&&name.trim().length>0&&name.length<=100,"請填寫圖檔名稱。");
  check((j.attachments?.length||0)<15,"此專案已達圖片儲存上限（15 張）。",413);
  const asset={id:crypto.randomUUID(),name:name.trim().replace(/[^\p{L}\p{N} ._-]/gu,"_"),mime,size:bytes.length,by:fromAI?activePerson(j):-1,round:j.round||0,at:Date.now()};
  const path="jobs/"+j.id+"/"+asset.id;
  await env.BUCKET.put(path,bytes,{httpMetadata:{contentType:mime}});
  j.attachments=[...(j.attachments||[]),asset];
  try {return {job:await saveCloud(user,j,rev),asset};}
  catch(e){try{await env.BUCKET.delete(path);}catch{}throw e;}
}
export async function loadRaster(user:string,id:string,assetId:string) {
  const j=await lookup(user,id);
  const asset=j.attachments?.find(x=>x.id===assetId);
  check(asset,"找不到圖檔。",404);check(env.BUCKET,"暫時無法使用圖片儲存空間。",503);
  const object=await env.BUCKET.get("jobs/"+j.id+"/"+asset.id);
  check(object,"找不到圖檔。",404);
  return {asset,object};
}
