import { mkdirSync } from "node:fs";
mkdirSync("work", { recursive: true });
import esbuild from "esbuild";
import { DatabaseSync } from "node:sqlite";
import { readFileSync,writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new DatabaseSync(":memory:");
db.exec(readFileSync("drizzle/0000_lyrical_scrambler.sql", "utf8"));
const assets=new Map();
globalThis.fixture = {
  BUCKET:{
    async put(key,bytes){assets.set(key,new Uint8Array(bytes));},
    async get(key){return assets.has(key)?{body:new Response(assets.get(key)).body}:null;},
    async delete(key){for(const k of Array.isArray(key)?key:[key])assets.delete(k);}
  },
  DB: {
    prepare(q) {
      const s = db.prepare(q);
      return {
        bind(...vals) {
          return {
            first: () => s.get(...vals),
            all: () => ({ results: s.all(...vals) }),
            run: () => ({ meta: s.run(...vals) }),
          };
        },
      };
    },
  },
};
await esbuild.build({
  stdin: {
    contents:
      'export * as rpc from "./app/mcp/route";export * as ui from "./app/api/desk/route";export * as cloud from "./app/api/cloud/route";export * as supervisor from "./lib/supervisor";export * as design from "./lib/design";export * as files from "./lib/projectAssets";export * as raster from "./app/api/artifact/route"',
    resolveDir: process.cwd(),
  },
  plugins: [
    {
      name: "fixture",
      setup(x) {
        x.onResolve({ filter: /^cloudflare:workers$/ }, () => ({
          path: "mock",
          namespace: "local",
        }));
        x.onLoad({ filter: /.*/, namespace: "local" }, () => ({
          contents: "export const env=globalThis.fixture",
        }));
      },
    },
  ],
  define: { "import.meta.env.DEV": "false" },
  format: "esm",
  bundle: true,
  platform: "node",
  outfile: "work/bundle.mjs",
});
const { rpc, ui, cloud, supervisor, design, files, raster } = await import("../work/bundle.mjs");
async function json(data, user = "owner") {
  const r = await ui.POST(
    new Request("https://loft.test/api/desk", {
      method: "POST",
      headers: { "x-loft-action": "1", "oai-authenticated-user-id": user },
      body: JSON.stringify(data),
    }),
  );
  return [r.status, await r.json()];
}
async function mcp(name, args = {}, user = "owner", method = "tools/call") {
  const r = await rpc.POST(
    new Request("https://loft.test/mcp", {
      method: "POST",
      headers: { "oai-authenticated-user-id": user },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 8,
        method,
        params: { name, arguments: args },
      }),
    }),
  );
  const o = (await r.json()).result;
  return o.content && !o.isError ? JSON.parse(o.content[0].text) : o;
}
assert.equal((await json({}, ""))[0], 401);
assert.equal((await mcp("", {}, "", "tools/list")).tools.length, 6);
assert.equal(
  (await mcp("", {}, "", "server/discover")).supportedVersions[0],
  "2026-07-28",
);
const [, init] = await json({
  op: "new",
  mode: "chat",
  title: "課程企劃",
  brief: "請整理招生策略",
  team: [3, 0],
  meeting: true,
});
const id = init.job.id;
assert.equal((await mcp("get_loft_task", { id }, "stranger")).isError, true);
assert.equal((await mcp("list_loft_tasks", {}, "other")).jobs.length, 0);
assert.equal((await mcp("list_loft_tasks")).jobs.length, 1);
let task = await mcp("get_loft_task", { id });
assert.equal(task.by, 3);
task = await mcp("begin_loft_task", { id, rev: task.rev });
assert.equal(task.status, "active");
assert.equal(
  (
    await mcp("submit_loft_work", {
      id,
      by: 0,
      text: "wrong order",
      rev: task.rev,
    })
  ).isError,
  true,
);
task = await mcp("submit_loft_work", {
  id,
  by: 3,
  text: "先整理目標族群",
  rev: task.rev,
});
assert.equal(task.by, 0);
assert.equal(task.notes.at(-1).text, "先整理目標族群");
assert(task.assignment.includes("會議紀錄"));
task = await mcp("submit_loft_work", {
  id,
  by: 0,
  text: "測試會議紀錄",
  rev: task.rev,
});
assert.equal(task.status, "review");
assert.equal((await json({ op: "approve", id, rev: 1 }))[0], 409);
const [, done] = await json({ op: "approve", id, rev: task.rev });
assert.equal(done.job.status, "done");
assert.equal(done.job.result, "測試會議紀錄");
const [, redo] = await json({
  op: "revise",
  id,
  rev: done.job.rev,
  text: "重新討論",
});
assert.equal(redo.job.step, 0);
assert.equal(redo.job.status, "waiting");
assert.equal(redo.job.notes.at(-1).kind, "revision");
assert.equal(
  (await json({ op: "remove", id, rev: redo.job.rev }, "other"))[0],
  404,
);
assert.equal((await json({ op: "remove", id, rev: redo.job.rev }))[0], 200);
assert.equal((await mcp("list_loft_tasks")).jobs.length, 0);
console.log(
  "Passed: discovery, authenticated routes, private scopes, handoffs, ordering, approval, conflict handling, revision history, deletion",
);

// Execute all six project stages against mocked provider HTTP responses.
// Confirm that the stage, identity, key, and provider format are enforced.
const missing=await cloud.GET(new Request("https://loft.test/api/cloud",{headers:{"oai-authenticated-user-id":"owner"}}));
assert.deepEqual(await missing.json(),{providers:[]});
const stages=[];
Object.assign(globalThis.fixture,{
 LOFT_OPENAI_KEY:"test-openai",LOFT_ANTHROPIC_KEY:"test-anthropic",LOFT_GEMINI_KEY:"test-gemini"
});
const configured=await cloud.GET(new Request("https://loft.test/api/cloud",{headers:{"oai-authenticated-user-id":"owner"}}));
assert.deepEqual(await configured.json(),{providers:["openai","anthropic","gemini"]});
let simulateError=false;
globalThis.fetch=async (url, options)=>{
  const body=JSON.parse(options.body);
  if(simulateError){simulateError=false;return new Response(null,{status:429});}
  stages.push({url,body});
  const text="測試交付 "+stages.length;
  if(url.includes("openai.com")){
    assert.equal(options.headers.Authorization,"Bearer test-openai");
    return Response.json({choices:[{message:{content:text},finish_reason:"stop"}]});
  }
  if(url.includes("anthropic.com")){
    assert.equal(options.headers["x-api-key"],"test-anthropic");
    return Response.json({content:[{type:"text",text}],stop_reason:"end_turn"});
  }
  assert(url.includes("generativelanguage.googleapis.com"));
  assert.equal(options.headers["x-goog-api-key"],"test-gemini");
  return Response.json({candidates:[{content:{parts:[{text}]},finishReason:"STOP"}]});
};
let [status,created]=await json({op:"new",mode:"cloud",project:true,title:"測試專案",brief:"製作完整教材",team:[0,1,2,3,4]});
assert.equal(status,200);
let project=created.job;
assert.deepEqual(project.team,[0,1,2,3,4,0]);
async function step(j,user="owner"){
 const r=await cloud.POST(new Request("https://loft.test/api/cloud",{method:"POST",headers:{"x-loft-action":"1","oai-authenticated-user-id":user},body:JSON.stringify({id:j.id,rev:j.rev,roles:["openai","anthropic","gemini","gemini","openai"],models:{openai:"test-gpt",anthropic:"test-claude",gemini:"test-gemini"},keys:{openai:"ignored-client-key",anthropic:"ignored-client-key",gemini:"ignored-client-key"}})}));
 return [r.status,await r.json()];
}
assert.equal((await step(project,"stranger"))[0],404);
simulateError=true;
assert.equal((await step(project))[0],502);
project=JSON.parse(db.prepare("select data from jobs where id=?").get(project.id).data);
assert.equal(project.step,0);assert.equal(project.status,"waiting");assert.equal(project.lease,undefined);
for(let i=0;i<6;i++){
 const [code,reply]=await step(project);
 assert.equal(code,200,JSON.stringify(reply));
 project=reply.job;
 assert.equal(project.lease,undefined);
 assert.equal(project.notes.filter(n=>n.kind==="step"||n.kind==="result").length,i+1);
 assert(!JSON.stringify(project).includes("test-openai"));
}
assert.equal(project.result,"測試交付 6");
assert.equal(project.status,"review");
assert.equal(stages.length,6);
assert(stages[1].body.messages[0].content.includes("測試交付 1"));
assert(stages[5].body.messages[1].content.includes("測試交付 5"));
assert.equal((await step(project))[0],409);
console.log("Passed: six real route stages with mocked provider responses, cross-account isolation, rate-limit recovery, handoff context, credential non-persistence, final delivery");

// Supervisor counts reflect actual task ownership and handoff, not animation.
const sj = { ...done.job, status: "active", step: 0, team: [3,0] };
let sd = { prefs: {}, jobs:[sj] };
assert.deepEqual(supervisor.supervision(sd), {active:1,waiting:1,review:0,idle:3});
assert.equal(supervisor.assignment(sd,3).current.id,sj.id);
assert.equal(supervisor.assignment(sd,0).kind,"waiting");
sd = {...sd,jobs:[{...sj,status:"review"}]};
assert.deepEqual(supervisor.supervision(sd),{active:0,waiting:0,review:2,idle:3});
sd = {...sd,jobs:[{...sj,status:"done"}]};
assert.deepEqual(supervisor.supervision(sd),{active:0,waiting:0,review:0,idle:5});
assert.equal(new Set(supervisor.patrolStops.map(s=>s.member)).size,5);
console.log("Supervisor task counts and all five patrol targets verified");

// Visual deliverables, access controls, valid design enforcement, revision scope and export.
let [code,studio]=await json({op:"new",title:"畢展測試",brief:"策展與主視覺",project:true,visual:true,team:[0,1,2,3,4],mode:"chat"});
assert.equal(code,200);
const sid=studio.job.id;
let st=await mcp("begin_loft_task",{id:sid,rev:studio.job.rev});
st=await mcp("submit_loft_work",{id:sid,rev:st.rev,by:0,text:"策展成品與驗收"});
st=await mcp("submit_loft_work",{id:sid,rev:st.rev,by:1,text:"展場設計動線"});
assert.equal(st.by,2);assert(st.assignment.includes("loft-design"));
assert.equal((await mcp("submit_loft_work",{id:sid,rev:st.rev,by:2,text:"只是設計建議，沒有成品"})).isError,true);
const invalid=await mcp("attach_loft_image",{id:sid,rev:st.rev,name:"fake",mime:"image/png",base64:Buffer.from("<svg>bad</svg>").toString("base64")});
assert.equal(invalid.isError,true);
const png="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jD9sAAAAASUVORK5CYII=";
assert.equal((await mcp("attach_loft_image",{id:sid,rev:st.rev,name:"sample.png",mime:"image/png",base64:png},"other")).isError,true);
st=await mcp("attach_loft_image",{id:sid,rev:st.rev,name:"sample.png",mime:"image/png",base64:png});
assert(st.asset?.id);
const asset=st.asset.id;
const getRaster=async(user)=>raster.GET(new Request("https://loft.test/api/artifact?job="+sid+"&asset="+asset,{headers:{"oai-authenticated-user-id":user}}));
assert.equal((await getRaster("other")).status,404);
assert.equal((await getRaster("")).status,401);
const realImage=await getRaster("owner");assert.equal(realImage.status,200);assert.equal(realImage.headers.get("Content-Type"),"image/png");assert.equal(Buffer.from(await realImage.arrayBuffer()).toString("base64"),png);
const spec="```loft-design\n"+JSON.stringify(design.designExample)+"\n```";
assert.equal(design.parseDesigns(spec).length,1);
assert.equal(design.parseDesigns(spec.replace("#101D3D","javascript:alert(1)")).length,0);
for(const [by,text] of [[2,"設計主視覺\n"+spec],[3,"成本分析"],[4,"可用宣傳文案"],[0,"完整整合與驗收"]]) st=await mcp("submit_loft_work",{id:sid,rev:st.rev,by,text});
assert.equal(st.status,"review");
const j=JSON.parse(db.prepare("select data from jobs where id=?").get(sid).data);
assert.equal(files.projectDesigns(j).length,1);
assert.equal(files.currentImages(j).length,1);
const z=files.zipFiles([{name:"完整專案.md",data:new TextEncoder().encode("測試交件")},{name:"image.png",data:new Uint8Array(Buffer.from(png,"base64"))}]);
writeFileSync("work/project-export-test.zip",z);
const [_,revise]=await json({op:"revise",id:sid,rev:st.rev,text:"更換配色"});
assert.equal(files.currentImages(revise.job).length,0);assert.equal(files.projectDesigns(revise.job).length,0);
assert.equal((await json({op:"remove",id:sid,rev:revise.job.rev}))[0],200);assert.equal(assets.size,0);
console.log("Passed: real image uploads, private raster delivery, structured graphics, required visual stage, revisions and project ZIP");

const direct=await mcp("create_loft_project",{title:"直接建立",brief:"測試一鍵專案",visual:true});assert.equal(direct.project,true);assert.equal(direct.visual,true);assert.equal(direct.totalStages,6);assert.equal(direct.status,"waiting");assert.equal((await json({op:"remove",id:direct.id,rev:direct.rev}))[0],200);console.log("Passed: ChatGPT can create a full project directly");
