"use client";
import { ProjectOutputs, ProjectThumb, Readable, ExhibitionExample, exhibitionBrief } from "./projectStudio";
import { projectDesigns, currentImages } from "@/lib/projectAssets";
import { stripDesigns } from "@/lib/design";
import { providerNames, type Provider } from "@/lib/cloud";
import React, { useState, useEffect, type ReactNode } from "react";
import {
  X,
  Check,
  Plus,
  Search,
  FolderOpen,
  ClipboardList,
  FileText,
  LoaderCircle,
  PencilLine,
  Sparkles,
  UsersRound,
  Bell,
  Download,
  Play,
  Trash2,
  MessageCircle,
  MessageSquareText,
  RotateCcw,
  Copy,
  Monitor,
  Settings2,
  Cloud,
  FilePenLine,
  ChevronDown,
  NotebookPen,
} from "lucide-react";
import {
  Face,
  Faces,
  Feed,
  Pill,
  Stamp,
  short,
  memberStatus,
  assignment,
  type Overlay,
} from "./ui";
import {
  defaultPrefs,
  roster,
  states,
  modes,
  activePerson,
  copyTaskPrompt,
  assignPrompt,
  type Data,
  type Job,
  type Prefs,
  type Status,
} from "@/lib/team";
type Patch = { job?: Job; prefs?: Prefs; removed?: string };
type Device = { labels: boolean; sound: boolean; motion: boolean };
type Context = {
  error: string;
  data: Data;
  p: Prefs;
  t?: Job;
  go: (v: Overlay | null) => void;
  idx: number;
  person: (i: number) => void;
  visit: (id: string) => void;
  create: (i?: number, example?: string) => void;
  from: number[];
  seed: string;
  busy: boolean;
  act: (
    action: Record<string, unknown>,
    after?: (d: Patch) => void,
  ) => Promise<void>;
  joined: number;
  pref: Device;
  prefSet: (k: keyof Device, b: boolean) => void;
  toast: (s: string) => void;
  ring: (force?: boolean) => void;
  changeTab: (i: number) => void;
  run: (j: Job) => Promise<void>;
  running: string;
  stop: () => void;
  progress: string;
  localIssue: string;
  providers: Provider[] | null;
  sync: () => Promise<void>;
};
type Props = { ctx: Context };
type Mode = Job["mode"];
const mdesc = {
  chat: "推薦・使用已連接的 ChatGPT。送出一次專案指令，團隊會完整執行、交件與同步，不需 API 金鑰。",
  local:
    "正在使用裝置模型 Qwen3 與 Qwen2.5-Coder。首次需要下載模型，請保持此頁開啟。若裝置無法支援，會引導至 ChatGPT 接續。",
  cloud: "使用已連線的雲端模型自動執行。沒有可用金鑰時改走 ChatGPT，不以小型模型代替完整專案。",
  manual: "自行填寫工作進度與成果，適合匯入外部完成的內容。",
};
function Modes({
  value,
  onChange,
  disabled = false,
}: {
  value: Mode;
  onChange: (v: Mode) => void;
  disabled?: boolean;
}) {
  return (
    <div className="modeBlock">
      <div className="picker" aria-label="執行方式">
        {(["chat","cloud"] as Mode[]).map((m) => {
          const Icon = {chat: MessageCircle, cloud: Cloud, local: Monitor, manual: NotebookPen}[m];
          return (
            <button
              type="button"
              key={m}
              disabled={disabled}
              aria-pressed={m === value || (m==="cloud"&&value==="local")}
              onClick={() => onChange(m)}
            >
              <Icon size={16} />
              {modes[m]}
            </button>
          );
        })}
      </div>
      <p className="hint">{mdesc[value]}</p>
    </div>
  );
}
function Header({ ctx, title }: { ctx: Context; title: string }) {
  return (
    <div className="dialogTitle">
      <h2>{title}</h2>
      <button
        type="button"
        disabled={ctx.busy}
        aria-label="關閉"
        className="icon mini"
        onClick={() => ctx.go(null)}
      >
        <X />
      </button>
    </div>
  );
}
function Footer({
  ctx,
  text,
  disabled = false,
  icon,
  back,
}: {
  ctx: Context;
  text: string;
  disabled?: boolean;
  icon?: ReactNode;
  back?: () => void;
}) {
  return (
    <div className="footer">
      <button
        type="button"
        className="ghost"
        disabled={ctx.busy}
        onClick={back || (() => ctx.go(null))}
      >
        取消
      </button>
      <button className="primary" type="submit" disabled={ctx.busy || disabled}>
        {ctx.busy ? <LoaderCircle size={17} className="spin" /> : icon}
        {text}
      </button>
    </div>
  );
}
function NewJob({ ctx }: Props) {
  const { p, act, visit, from, seed, ring, run } = ctx;
  const [title, name] = useState(""),
    [brief, describe] = useState(seed),
    [team, select] = useState(from),
    [mode, setMode] = useState<Mode>("chat"),
    [project,setProject]=useState(!seed && from.length===1 && from[0]===0),
    [visual,setVisual]=useState(true);
  const limit = mode === "local" ? 1300 : 6000;
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = brief.trim(),
      summary = title.trim() || short(text.split(/[\n。！？]/)[0] || text, 38);
    if ((!project&&!team.length) || !text || text.length > limit) return;
    const actualMode=mode==="cloud"&&!ctx.providers?.length?"chat":mode;
    void act({ op: "new", brief: text, title: summary, mode:actualMode, team: project ? [0,1,2,3,4] : team, project, visual:project&&visual }, (r) => {
      ring();
      visit(r.job!.id);
      if ((actualMode === "local" || actualMode === "cloud") && !ctx.running) void run(r.job!);
    });
  }
  return (
    <form className="dialogForm" onSubmit={submit}>
      <Header ctx={ctx} title={project?"啟動新專案":"指派任務"} />
      <div className="body formstack">
        <div className="projectToggle">
          <button type="button" aria-pressed={project} onClick={()=>setProject(true)}><Sparkles size={18}/> AI 專案團隊</button>
          <button type="button" aria-pressed={!project} onClick={()=>setProject(false)}><UsersRound size={18}/> 自訂分工</button>
        </div>
        {project ? <><ExhibitionExample onSelect={()=>{name("教育科技學系畢業展覽");describe(exhibitionBrief);setVisual(true);}}/><div className="projectPreview compact-flow">
          <div className="fieldhead"><b>專案團隊</b><span>規劃 → 專業交件 → 品質驗收</span></div>
          <div className="flow-avatars">{[0,1,2,3,4,0].map((i,n)=><div key={n}><Face i={i} size={32}/><b>{n===0?"總監":n===5?"審核":p.people[i].name}</b><small>{n===0?"企劃":n===1?"技術":n===2?"視覺":n===3?"營運":n===4?"文案":"整合"}</small></div>)}</div>
        </div></> : <div>
          <div className="fieldhead">
            <b>交給誰處理？</b>
            <button
              type="button"
              className="textLink"
              onClick={() =>
                select(team.length === 5 ? [team[0]] : [0, 1, 2, 3, 4])
              }
            >
              {team.length === 5 ? "只留首位" : "全選團隊"}
            </button>
          </div>
          <div className="teamPick">
            {p.people.map((u, i) => (
              <button
                key={i}
                type="button"
                aria-pressed={team.includes(i)}
                onClick={() =>
                  select(
                    team.includes(i)
                      ? team.filter((v) => v !== i)
                      : [...team, i],
                  )
                }
              >
                <Face i={i} size={42} />
                <b>{u.name}</b>
                <small>{u.role}</small>
                {team.includes(i) && (
                  <span className="tick">
                    {team.length > 1 ? (
                      team.indexOf(i) + 1
                    ) : (
                      <Check size={12} />
                    )}
                  </span>
                )}
              </button>
            ))}
          </div>
          {team.length > 1 && (
            <p className="hint">
              將依選取順序交接，由 {p.people[team[team.length - 1]].name}{" "}
              整合交件。
            </p>
          )}
          {!team.length && <p className="hint">請選擇至少一位成員。</p>}
        </div>}
        <label className="field">
          任務名稱 <span className="optional">選填</span>
          <input
            placeholder="留白時會用任務內容命名"
            maxLength={90}
            value={title}
            onChange={(e) => name(e.target.value)}
          />
        </label>
        <div>
          <div className="fieldhead">
            <label htmlFor="instructions">任務內容</label>
            <button
              type="button"
              className="textLink"
              onClick={() => {if(project){name("教育科技學系畢業展覽");describe(exhibitionBrief);setVisual(true);}else describe(roster[team[0] ?? 0].example);}}
            >
              <Sparkles size={15} />
              帶入範例
            </button>
          </div>
          <textarea
            id="instructions"
            value={brief}
            maxLength={6000}
            onChange={(e) => describe(e.target.value)}
            required
            placeholder={project?"描述你的專案目標、限制與想要的最終成果…":roster[team[0] ?? 0].example}
            rows={4}
          />
          <div className={"chars " + (brief.length > limit ? "warn" : "")}>
            {brief.length.toLocaleString()} / {limit.toLocaleString()}
          </div>
        </div>
        {project&&<label className="visual-option"><input type="checkbox" checked={visual} onChange={e=>setVisual(e.target.checked)}/><div><b>交付視覺成品</b><small>要求視覺設計師交付能在專案直接預覽、下載的圖案。</small></div></label>}
        <div>
          <div className="fieldhead">執行方式</div>
          <Modes value={mode} onChange={setMode} />
          {mode==="cloud" && <div className="info"><Cloud size={18}/><div><b>{ctx.providers?.length ? "已設定雲端模型："+ctx.providers.map(q=>providerNames[q]).join("、") : "尚無雲端模型金鑰"}</b><p>{ctx.providers?.length?"啟動後由系統自動安排模型。":"沒有可用的雲端金鑰，系統會保留專案並改以 ChatGPT 完成。"}</p></div></div>}
        </div>
      </div>
      <Footer
        ctx={ctx}
        text={mode==="cloud"&&ctx.providers?.length ? "啟動 AI 團隊" : project ? "建立專案" : "確認指派"}
        disabled={
          (!project&&!team.length) ||
          !brief.trim() ||
          brief.length > limit ||
          !!((mode === "local" || mode==="cloud") && ctx.running)
        }
        icon={<Plus size={18} />}
      />
    </form>
  );
}
function Profile({ ctx }: Props) {
  const { p, idx: i, act, data, create } = ctx;
  const [edit, toggle] = useState(false),
    [user, set] = useState(p.people[i]);
  const { kind, items } = assignment(data, i);
  const base = p.people[i];
  function save(e: React.FormEvent) {
    e.preventDefault();
    void act(
      {
        op: "prefs",
        prefs: {
          ...p,
          people: p.people.map((m, index) => (index === i ? user : m)),
        },
      },
      () => {
        toggle(false);
        ctx.toast("已更新成員資料");
      },
    );
  }
  return (
    <form className="dialogForm" onSubmit={save}>
      <Header ctx={ctx} title={edit ? "編輯成員" : "成員資料"} />
      <div className="body formstack">
        <div
          className="heroPerson"
          style={{ background: roster[i].tint + "99" }}
        >
          <Face i={i} size={85} />
          <div>
            <h2>{base.name}</h2>
            <p>{base.role}</p>
          </div>
          <span className={"presence " + kind}>
            <i />
            {memberStatus(kind)}
          </span>
        </div>
        {edit ? (
          <>
            <label className="field">
              姓名
              <input
                value={user.name}
                required
                maxLength={14}
                onChange={(e) => set({ ...user, name: e.target.value })}
              />
            </label>
            <label className="field">
              職務
              <input
                required
                maxLength={24}
                value={user.role}
                onChange={(e) => set({ ...user, role: e.target.value })}
              />
            </label>
            <label className="field">
              工作指令
              <textarea
                value={user.skill}
                required
                rows={4}
                maxLength={480}
                onChange={(e) => set({ ...user, skill: e.target.value })}
              />
            </label>
            <button
              type="button"
              className="textLink"
              onClick={() => set(defaultPrefs.people[i])}
            >
              <RotateCcw size={15} />
              還原預設內容
            </button>
          </>
        ) : (
          <>
            <div>
              <div className="fieldhead">
                工作指令
                <button
                  type="button"
                  className="textLink"
                  onClick={() => toggle(true)}
                >
                  <PencilLine size={15} />
                  編輯成員
                </button>
              </div>
              <p className="prose">{base.skill}</p>
            </div>
            <div>
              <div className="fieldhead">目前任務</div>
              {items.length ? (
                items.map((t) => <TaskRow t={t} key={t.id} ctx={ctx} />)
              ) : (
                <p className="muted">目前沒有待辦任務。</p>
              )}
            </div>
            <button
              type="button"
              className="sample"
              onClick={() => create(i, roster[i].example)}
            >
              <Sparkles size={18} />
              <div>
                <b>試試範例任務</b>
                <p>{roster[i].example}</p>
              </div>
            </button>
          </>
        )}
      </div>
      {edit ? (
        <Footer
          ctx={ctx}
          text="儲存變更"
          back={() => {
            set(base);
            toggle(false);
          }}
          disabled={
            !user.name.trim() || !user.role.trim() || !user.skill.trim()
          }
        />
      ) : (
        <div className="footer">
          <button
            className="primary wide"
            type="button"
            onClick={() => create(i)}
          >
            <Plus size={18} />
            指派任務給 {short(base.name, 12)}
          </button>
        </div>
      )}
    </form>
  );
}
function Settings({ ctx }: Props) {
  const { p, pref, act, go, prefSet } = ctx;
  const [v, set] = useState(p),
    [settings, adjust] = useState(pref);
  function save(e: React.FormEvent) {
    e.preventDefault();
    void act({ op: "prefs", prefs: v }, () => {
      for (const k of Object.keys(settings) as (keyof Device)[])
        if (settings[k] !== pref[k]) prefSet(k, settings[k]);
      go(null);
      ctx.toast("已儲存辦公室設定");
    });
  }
  return (
    <form className="dialogForm" onSubmit={save}>
      <Header ctx={ctx} title="辦公室設定" />
      <div className="body formstack">
        <div className="profileRow">
          <Face i={5} size={65} />
          <label className="field">
            我的名字
            <input
              required
              maxLength={16}
              value={v.me}
              onChange={(e) => set({ ...v, me: e.target.value })}
            />
          </label>
        </div>
        <label className="field">
          辦公室名稱
          <input
            maxLength={24}
            required
            value={v.office}
            onChange={(e) => set({ ...v, office: e.target.value })}
          />
        </label>
        <div>
          <div className="fieldhead">團隊成員</div>
          <div className="personBtns">
            {p.people.map((u, i) => (
              <button
                type="button"
                title={"編輯 " + u.name}
                aria-label={"編輯 " + u.name}
                key={i}
                onClick={() => ctx.person(i)}
              >
                <Face i={i} size={40} />
                {u.name}
              </button>
            ))}
          </div>
        </div>
        <div className="info"><Cloud size={18}/><div><b>AI 連線狀態</b><p>ChatGPT 協作已提供。{ctx.providers?.length?"已設定雲端模型："+ctx.providers.map(q=>providerNames[q]).join("、"):"尚未開通外部雲端 API，系統會使用免費裝置模型或 ChatGPT 協作。"}</p></div></div>
        <a className="textLink" href="https://github.com/Hsu-perDev/413736512-" target="_blank" rel="noopener noreferrer">GitHub 專案入口</a>
        <div className="prefBox">
          {(
            [
              ["labels", "顯示姓名標籤"],
              ["motion", "角色動畫"],
              ["sound", "操作音效"],
            ] as const
          ).map(([k, s]) => (
            <button
              key={k}
              type="button"
              aria-checked={settings[k]}
              role="switch"
              onClick={() => adjust({ ...settings, [k]: !settings[k] })}
            >
              {s}
              <span className="toggle" />
            </button>
          ))}
        </div>
        <div className="info">
          <Cloud size={20} />
          <div>
            <b>私人雲端辦公室</b>
            <p>
              使用 ChatGPT
              帳號同步任務、成果與團隊資料。顯示及音效偏好儲存在這台裝置。
            </p>
          </div>
        </div>
      </div>
      <Footer
        ctx={ctx}
        text="儲存設定"
        disabled={!v.me.trim() || !v.office.trim()}
      />
    </form>
  );
}
function TaskRow({ t, ctx }: { t: Job; ctx: Context }) {
  return (
    <button type="button" className="taskRow" onClick={() => ctx.visit(t.id)}>
      <Faces t={t} p={ctx.p} />
      <b>{t.title}</b>
      <Pill state={t.status} />
    </button>
  );
}
function download(t: Job) {
  const blob = new Blob([t.result], { type: "text/markdown;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download =
    t.title.replace(/[^a-z0-9\u3400-\u9fff_-]/gi, "_").slice(0, 55) + ".md";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2500);
}
function Detail({ ctx, t }: { ctx: Context; t: Job }) {
  const { p, act, busy, go, running, run, stop, progress, toast, localIssue } =
    ctx;
  const [area, show] = useState(""),
    [draft, write] = useState(""),
    [engine, select] = useState(t.mode),
    [copyText, manualCopy] = useState("");
  const current = activePerson(t),
    agent = p.people[current],
    pending = t.status === "active" || t.status === "waiting",
    islocal = running === t.id;
  const alter = (v: string) => {
    show(area === v ? "" : v);
    write("");
    select(t.mode);
  };
  async function copy(s: string) {
    try {
      await navigator.clipboard.writeText(s);
      toast("已複製到剪貼簿");
    } catch {
      manualCopy(s);
    }
  }
  function dispatch(op: string, other: object = {}) {
    void act({ op, id: t.id, rev: t.rev, ...other }, (r) => {
      if (op === "remove" || op === "approve") {
        go(null);
        toast(op === "remove" ? "任務已刪除" : "已核准，成果已歸檔");
        return;
      }
      show("");
      write("");
      if (op === "mode" && r.job) select(r.job.mode);
      if (op === "submit" && r.job?.status === "review") {
        ctx.ring();
        toast("已交件，等待審核");
      }
      if (op === "revise") toast("已退回修改");
      if (op === "note") toast("已加入任務紀錄");
    });
  }
  const submit = draft.trim();
  const prompt = copyTaskPrompt(t);
  const standalone =
    assignPrompt(t, p) +
    "\n任務內容\n" +
    t.brief +
    "\n" +
    t.notes
      .filter((n) => n.kind !== "event")
      .map((n) => (p.people[n.by]?.name || p.me) + "　" + n.text)
      .join("\n");
  const projectProgress = t.project && <div className="projectPreview">
          <div className="fieldhead"><b>專案進度</b><span>{pending?t.step:t.team.length}/{t.team.length} 完成</span></div>
          <div className="projectTrack"><i style={{width:((pending?t.step:t.team.length)/t.team.length*100)+"%"}}/></div>
          {t.team.map((i,n)=><div key={n} className={"projectStep "+(pending&&n===t.step?"stepCurrent":"")}><span className="stepNo">{n<t.step||!pending?<Check size={14}/>:n+1}</span><Face i={i} size={30}/><span><b>{p.people[i].name}</b><small>{n===0?"規劃與派工":n===t.team.length-1?"品質審核與整合":p.people[i].role}</small></span><em>{n<t.step||!pending?"已交件":n===t.step?"目前階段":"等待交接"}</em></div>)}
        </div>;
  return (
    <>
      <Header ctx={ctx} title={t.meeting ? "會議詳情" : t.project ? "專案工作台" : "任務詳情"} />
      <div className="body formstack">
        <div className="detailInfo">
          <div className="flexLine">
            <Pill state={t.status} />
            <Stamp num={t.created} />
          </div>
          <h2 className="jobTitle">{t.title}</h2>
          <div className="credit">
            {t.team.map((i, n) => (
              <span
                className={pending && n === t.step ? "current" : ""}
                key={n}
              >
                <Face i={i} size={27} />
                {p.people[i].name}
                {(n < t.step || !pending) && <Check size={14} />}
              </span>
            ))}
          </div>
        </div>
        {t.title !== t.brief && <div className="brief">{t.brief}</div>}
        {!pending&&projectProgress}
        {!pending&&(t.project||t.attachments?.length||projectDesigns(t).length) ? <ProjectOutputs job={t} prefs={p} onRefresh={ctx.sync} toast={toast}/> : null}
        {t.result && !pending && (
          <div>
            <div className="fieldhead">
              {t.meeting ? "會議紀錄" : "工作成果"}
              <div className="buttons">
                <button className="textLink" onClick={() => copy(t.result)}>
                  <Copy size={15} />
                  複製
                </button>
                <button className="textLink" onClick={() => download(t)}>
                  <Download size={15} />
                  下載
                </button>
              </div>
            </div>
            <article className="output"><Readable text={t.result}/></article>
          </div>
        )}
        {pending && (
          <div className="execution">
            <div className="fieldhead">
              <span>
                {agent.name} · {modes[t.mode]}
              </span>
              {!islocal && (
                <button className="textLink" onClick={() => alter("mode")}>
                  <Settings2 size={15} />
                  切換方式
                </button>
              )}
            </div>
            {area === "mode" ? (
              <>
                <Modes value={engine} onChange={select} />
                <div className="alignEnd">
                  <button className="ghost" onClick={() => show("")}>
                    取消
                  </button>
                  <button
                    className="primary"
                    disabled={busy || engine === t.mode}
                    onClick={() => dispatch("mode", { mode: engine })}
                  >
                    確認切換
                  </button>
                </div>
              </>
            ) : t.mode === "chat" ? (
              <>
                <p className="hint">
                  送出一次專案指令。ChatGPT 會完成團隊各階段的工作，將真正的交件、視覺與整合成果同步到這裡。
                </p>
                {localIssue.startsWith(t.id+"|")&&<p className="hint">{localIssue.slice(t.id.length+1)}</p>}
                <div className="buttons duo">
                  <a
                    target="_blank"
                    rel="noopener noreferrer"
                    className="primary"
                    href={
                      "https://chatgpt.com/?q=" + encodeURIComponent(prompt)
                    }
                  >
                    <MessageCircle size={18} />
                    啟動 ChatGPT 專案
                  </a>
                  <button className="secondary" onClick={() => copy(prompt)}>
                    <Copy size={16} />
                    複製指令
                  </button>
                </div>
                <details className="help">
                  <summary>沒有連接辦公室？</summary>
                  <p className="hint">
                    複製完整內容到慣用的 AI 工具，再把回覆貼到下方「手動交件」。
                  </p>
                  <button className="textLink" onClick={() => copy(standalone)}>
                    <Copy size={15} />
                    複製完整內容
                  </button>
                </details>
              </>
            ) : t.mode === "cloud" ? (
              <>
                {islocal ? <div className="working"><LoaderCircle size={18} className="spin"/>{progress}<button className="secondary" onClick={stop}>停止後續</button></div> : <>
                  <p className="hint">每次完成的階段會存入雲端。可從中斷的位置繼續。</p>
                  {localIssue.startsWith(t.id+"|") && <p className="warn">{localIssue.slice(t.id.length+1)}</p>}
                  <p className="hint">系統自動選擇可用模型，無需輸入金鑰。</p>
                  <button className="primary wide" disabled={busy||!!running||!!(t.lease&&t.lease.until>Date.now())} onClick={()=>run(t)}><Play size={16}/>{t.lease&&t.lease.until>Date.now()?"另一個請求正在執行":t.step?"繼續執行專案":"開始多模型 AI"}</button>
                </>}
              </>
            ) : t.mode === "local" ? (
              <>
                {islocal ? (
                  <div className="working">
                    <LoaderCircle size={18} className="spin" />
                    {progress}
                    <button className="secondary" onClick={stop}>
                      停止
                    </button>
                  </div>
                ) : (
                  <>
                    <p className="hint">{mdesc.local}</p>
                    {localIssue.startsWith(t.id + "|") && (
                      <p className="warn">
                        {localIssue.slice(t.id.length + 1)}
                      </p>
                    )}
                    <button
                      className="primary wide"
                      disabled={busy || !!running}
                      onClick={() => run(t)}
                    >
                      <Play size={16} />
                      {running ? "本機正在執行其他任務" : "繼續多模型 AI"}
                    </button>
                  </>
                )}
              </>
            ) : (
              <>
                <p className="hint">
                  請填入 {agent.name} 的工作內容。
                  {t.step < t.team.length - 1
                    ? "完成後將交給下一位成員。"
                    : "最後一位成員請提交整份成果。"}
                </p>
                {t.status === "waiting" && (
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() => dispatch("begin")}
                  >
                    <Play size={15} />
                    開始處理
                  </button>
                )}
              </>
            )}
            {!islocal && area !== "mode" && (
              <div className="assist">
                <button className="textLink" onClick={() => alter("submit")}>
                  <FilePenLine size={16} />
                  {t.mode === "manual" ? "填寫成果" : "手動交件"}
                </button>
                <button className="textLink" onClick={() => alter("note")}>
                  <MessageSquareText size={16} />
                  補充說明
                </button>
              </div>
            )}
          </div>
        )}
        {pending&&projectProgress}
        {pending&&(t.project||t.attachments?.length||projectDesigns(t).length) ? <ProjectOutputs job={t} prefs={p} onRefresh={ctx.sync} toast={toast}/> : null}
        {copyText && (
          <label className="field">
            請選取以下文字複製
            <textarea
              readOnly
              rows={4}
              onFocus={(e) => e.currentTarget.select()}
              value={copyText}
            />
            <button className="textLink" onClick={() => manualCopy("")}>
              收起
            </button>
          </label>
        )}
        {["note", "revise", "submit"].includes(area) && (
          <div className="formstack compact">
            <label className="field">
              {area === "note"
                ? "補充任務說明"
                : area === "revise"
                  ? "希望成員怎麼修改？"
                  : agent.name + " 的工作成果"}
              <textarea
                rows={5}
                maxLength={area === "submit" ? 20000 : 2500}
                placeholder={
                  area === "submit"
                    ? "在這裡輸入或貼上成果"
                    : "補充具體需求和細節…"
                }
                value={draft}
                onChange={(e) => write(e.target.value)}
              />
            </label>
            <div className="alignEnd">
              <button className="ghost" onClick={() => alter("")}>
                取消
              </button>
              <button
                className="primary"
                disabled={!submit || busy}
                onClick={() => dispatch(area, { text: submit, by: current })}
              >
                {area === "submit"
                  ? t.step === t.team.length - 1
                    ? "提交審核"
                    : "交接給下一位"
                  : area === "revise"
                    ? "送出修改需求"
                    : "加入說明"}
              </button>
            </div>
          </div>
        )}
        {t.notes.length > 0 && (
          <details className="notes" open={(pending&&!t.project) || undefined}>
            <summary>工作紀錄（{t.notes.length}）</summary>
            {t.notes.map((n, i) => (
              <div className="note" key={i}>
                <Face i={n.by < 0 ? 5 : n.by} size={30} />
                <div>
                  <div className="ownerName">
                    <b>{p.people[n.by]?.name || p.me}</b>{" "}
                    {n.kind === "step"
                      ? "階段交接"
                      : n.kind === "result"
                        ? "提交成果"
                        : n.kind === "revision"
                          ? "修改需求"
                          : n.kind === "comment"
                            ? "補充說明"
                            : ""}
                    <Stamp num={n.at} />
                  </div>
                  {n.kind === "result" ? (
                    <details>
                      <summary>查看當時成果</summary>
                      <p>{stripDesigns(n.text)}</p>
                    </details>
                  ) : (
                    <p>{stripDesigns(n.text)}</p>
                  )}
                </div>
              </div>
            ))}
          </details>
        )}
      </div>
      <div className="footer">
        {area === "remove" ? (
          <>
            <span className="deleteAsk">確定永久刪除？</span>
            <button className="ghost" onClick={() => alter("")}>
              取消
            </button>
            <button
              className="danger"
              disabled={busy}
              onClick={() => dispatch("remove")}
            >
              刪除
            </button>
          </>
        ) : (
          <>
            <button
              className="icon remove"
              aria-label="刪除任務"
              title="刪除任務"
              disabled={islocal || busy}
              onClick={() => alter("remove")}
            >
              <Trash2 size={18} />
            </button>
            {!pending && area !== "revise" && (
              <button
                className="secondary"
                onClick={() => {
                  alter("revise");
                  requestAnimationFrame(() =>
                    document
                      .querySelector<HTMLTextAreaElement>(
                        "dialog textarea:not([readonly])",
                      )
                      ?.focus(),
                  );
                }}
              >
                <RotateCcw size={16} />
                退回修改
              </button>
            )}
            {t.status === "review" && area !== "revise" ? (
              <button
                className="primary"
                disabled={busy}
                onClick={() => dispatch("approve")}
              >
                <Check size={17} />
                核准成果
              </button>
            ) : (
              <button className="secondary" onClick={() => go(null)}>
                關閉
              </button>
            )}
          </>
        )}
      </div>
    </>
  );
}
export function Panels({ ctx, mode }: Props & { mode: Overlay }) {
  if (mode === "new") return <NewJob ctx={ctx} />;
  if (mode === "person") return <Profile ctx={ctx} />;
  if (mode === "prefs") return <Settings ctx={ctx} />;
  if (mode === "task" && ctx.t) return <Detail ctx={ctx} t={ctx.t} />;
  const alerts = ctx.data.jobs.filter((q) => q.status === "review");
  return (
    <>
      <Header ctx={ctx} title={mode === "activity" ? "辦公室動態" : "通知"} />
      <div className="body">
        {mode === "activity" ? (
          <Feed big data={ctx.data} joined={ctx.joined} visit={ctx.visit} />
        ) : alerts.length ? (
          <>
            <div className="fieldhead">等待你審核的成果</div>
            {alerts.map((j) => (
              <TaskRow t={j} ctx={ctx} key={j.id} />
            ))}
          </>
        ) : (
          <div className="empty">
            <span className="emptyIcon">
              <Bell />
            </span>
            <h3>目前沒有待審核的成果</h3>
            <button className="textLink" onClick={() => ctx.changeTab(1)}>
              開啟任務看板
            </button>
          </div>
        )}
      </div>
    </>
  );
}
export function WorkBoard({ ctx, archive }: Props & { archive: boolean }) {
  const { p, data, create, visit } = ctx;
  const [text, filter] = useState(""),
    [index, select] = useState(-1);
  const list = data.jobs.filter(
    (j) =>
      (archive ? j.status === "done" || j.status === "review" || !!currentImages(j).length || !!projectDesigns(j).length : true) &&
      (index === -1 || j.team.includes(index)) &&
      [j.title, j.brief, j.result].some((t) =>
        t.toLowerCase().includes(text.toLowerCase().trim()),
      ),
  );
  const reset = () => {
    filter("");
    select(-1);
  };
  const active = text.trim() || index !== -1;
  const nothing = active
    ? "沒有符合的任務"
    : archive
      ? "目前還沒有交付成果"
      : "還沒有任務";
  return (
    <div className="workarea">
      <div className="boardTop">
        <h1>{archive ? "成果庫" : "專案看板"}</h1>
        <div className="searchTools">
          <label className="search">
            <Search size={18} />
            <input
              type="search"
              placeholder={archive ? "搜尋成果" : "搜尋任務"}
              aria-label="搜尋"
              value={text}
              onChange={(e) => filter(e.target.value)}
            />
          </label>
          <div className="sel">
            <select
              aria-label="依成員篩選"
              value={index}
              onChange={(e) => select(Number(e.target.value))}
            >
              <option value={-1}>全部成員</option>
              {p.people.map((u, i) => (
                <option key={i} value={i}>
                  {u.name}
                </option>
              ))}
            </select>
            <ChevronDown size={16} />
          </div>
        </div>
      </div>
      {!list.length ? (
        <section className="empty panel boardEmpty">
          <span className="emptyIcon">
            {active ? <Search /> : archive ? <FolderOpen /> : <ClipboardList />}
          </span>
          <h2>{nothing}</h2>
          <p>
            {active
              ? "試著調整搜尋條件。"
              : archive
                ? "已交付的圖片、設計及完整專案成果會顯示於此，等候核准或下載。"
                : "選擇成員並交代需求，就能在這裡查看進度與交接紀錄。"}
          </p>
          {active ? (
            <button className="secondary" onClick={reset}>
              清除篩選
            </button>
          ) : archive ? (
            <button className="secondary" onClick={() => ctx.changeTab(1)}>
              開啟任務看板
            </button>
          ) : (
            <button className="primary" onClick={() => create()}>
              <Plus size={17} />
              指派第一個任務
            </button>
          )}
        </section>
      ) : archive ? (
        <div className="archiveGrid">
          {list.map((t) => (
            <article className="panel archiveCard" key={t.id}>
              <button onClick={() => visit(t.id)}>
                {currentImages(t).length||projectDesigns(t).length?<ProjectThumb job={t}/>:<span className="fileIcon"><FileText /></span>}
                <h3>{t.title}</h3>
                <p>{short(stripDesigns(t.result)||t.brief,115)}</p><Pill state={t.status}/>
              </button>
              <div className="credit">
                <Faces t={t} p={p} />
                <Stamp num={t.updated} />
                <button
                  className="icon mini"
                  title="下載成果"
                  aria-label={"下載 " + t.title}
                  onClick={() => download(t)}
                >
                  <Download />
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="kanban">
          {(Object.keys(states) as Status[]).map((k) => {
            const tickets = list.filter((v) => v.status === k);
            return (
              <section key={k}>
                <div className="coltitle">
                  <Pill state={k} />
                  <span>{tickets.length}</span>
                </div>
                {tickets.map((j) => (
                  <button
                    key={j.id}
                    className="panel ticket"
                    onClick={() => visit(j.id)}
                  >
                    <small>
                      {j.meeting ? "團隊會議 · " : j.project?"AI 專案 · ":""}
                      {modes[j.mode]}
                    </small>
                    <h3>{j.title}</h3>
                    {j.title !== j.brief && <p>{j.brief}</p>}{j.project&&<div className="ticket-progress"><i style={{width:((j.status==="review"||j.status==="done"?1:j.step/j.team.length)*100)+"%"}}/><span>{j.status==="review"||j.status==="done"?j.team.length:j.step}/{j.team.length}</span></div>}
                    <div className="credit">
                      <Faces t={j} p={p} />
                      <Stamp num={j.updated} />
                    </div>
                  </button>
                ))}
                {!tickets.length && (
                  <p className="noslot">目前沒有{states[k]}的任務</p>
                )}
                {k === "waiting" && (
                  <button className="newTicket" onClick={() => create()}>
                    <Plus size={16} />
                    指派任務
                  </button>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

const meetingOrder = [1, 2, 0, 3, 4];
export function Meeting({ ctx }: Props) {
  const { data, p, act, busy, run, visit } = ctx;
  const [here, members] = useState([1, 2, 3, 4, 0]),
    [topic, ask] = useState(""),
    [mode, change] = useState<Mode>("chat");
  const [mounted, enter] = useState(false);
  const past = data.jobs.filter((t) => t.meeting);
  const choose = (i: number) =>
    members((prev) =>
      prev.includes(i)
        ? prev.filter((a) => a !== i)
        : [
            ...prev.filter((a) => a !== 0),
            i,
            ...(prev.includes(0) && i !== 0 ? [0] : []),
          ],
    );
  const max = mode === "local" ? 1300 : 6000;
  const start = (e: React.FormEvent) => {
    e.preventDefault();
    const brief = topic.trim();
    if (here.length < 2 || !brief || brief.length > max) return;
    void act(
      {
        op: "new",
        title: short(brief.split("\n")[0], 56),
        brief,
        team: here,
        mode,
        meeting: true,
      },
      (r) => {
        ask("");
        ctx.ring();
        visit(r.job!.id);
        if ((mode === "local" || mode === "cloud") && !ctx.running) void run(r.job!);
      },
    );
  };
  useEffect(() => {
    let alive = true;
    void Promise.all(
      [
        "hall",
        "table",
        ...meetingOrder.flatMap((i) => [
          "guest" + i,
          "go" + i + "-0",
          "go" + i + "-1",
        ]),
      ].map((src) => {
        const asset = new Image();
        asset.src = "/images/" + src + ".webp";
        return asset.decode().catch(() => {});
      }),
    ).then(() => {
      if (alive) enter(true);
    });
    return () => {
      alive = false;
    };
  }, []);
  return (
    <div className="meetPage">
      <div className="meetWrap">
        <div className="meetHead">
          <h1>會議室</h1>
          <span>
            <UsersRound size={17} /> {here.length} 人出席
          </span>
        </div>
        <div
          className={
            "boardroom " +
            (mounted && ctx.pref.motion ? "animated " : "") +
            (!mounted && ctx.pref.motion ? "preparing" : "")
          }
        >
          <img
            className="backdrop"
            alt="Loft 團隊會議室"
            src="/images/hall.webp"
          />
          {meetingOrder.map((i, n) => {
            const left = 50 + ((n - 2) * 1.902 * 100) / 13.108;
            return (
              here.includes(i) && (
                <div
                  key={i}
                  className="attendee"
                  style={
                    {
                      left: left + "%",
                      "--enter":
                        (n <= 2 ? -(left + 10) : 110 - left) / 0.21764 + "%",
                      "--wait": Math.abs(2 - n) * 0.33 + "s",
                      "--flip": n > 2 ? -1 : 1,
                    } as React.CSSProperties
                  }
                >
                  <div className="march">
                    <img src={"/images/go" + i + "-0.webp"} alt="" />
                    <img src={"/images/go" + i + "-1.webp"} alt="" />
                  </div>
                  <img
                    className="seated"
                    src={"/images/guest" + i + ".webp"}
                    alt={p.people[i].name}
                  />
                </div>
              )
            );
          })}
          <img className="table" src="/images/table.webp" alt="" />
          {meetingOrder.map((i, n) => (
            <button
              type="button"
              key={i}
              aria-pressed={here.includes(i)}
              style={{ left: 50 + ((n - 2) * 1.902 * 100) / 13.108 + "%" }}
              onClick={() => choose(i)}
              title={p.people[i].role}
            >
              <span>
                {here.includes(i) ? (
                  <i style={{ background: roster[i].color }} />
                ) : (
                  <Plus size={13} />
                )}
                {short(p.people[i].name, 7)}
              </span>
            </button>
          ))}
        </div>
        <form className="panel meetingForm" onSubmit={start}>
          <div className="fieldhead">
            <label htmlFor="topic">今天想討論什麼？</label>
            <button
              type="button"
              className="textLink"
              onClick={() =>
                ask(
                  "如何用 60 秒短片，讓大一新生看懂教育科技系在學什麼？請提出三個可拍攝的場景，整理成分鏡與工作分配。",
                )
              }
            >
              <Sparkles size={15} />
              帶入範例
            </button>
          </div>
          <textarea
            id="topic"
            rows={3}
            placeholder="輸入議題、背景和希望團隊做出的決定…"
            value={topic}
            maxLength={6000}
            onChange={(e) => ask(e.target.value)}
          />
          <div className="meetDetails">
            <p>
              {here.length >= 2
                ? "點選座位切換出席成員，最後由 " +
                  p.people[here[here.length - 1]].name +
                  " 整理會議紀錄。"
                : "請點選座位，邀請至少兩位出席。"}
            </p>
            <span className={topic.length > max ? "warn" : ""}>
              {topic.length} / {max}
            </span>
          </div>
          <div className="meetChoosing">
            <Modes value={mode} onChange={change} />
              {mode==="cloud"&&<p className="hint">系統自動選擇可用模型，無需輸入金鑰。</p>}
            <button
              className="primary"
              type="submit"
              disabled={
                busy ||
                !topic.trim() ||
                here.length < 2 ||
                topic.length > max ||
                !!((mode === "local" || mode==="cloud") && ctx.running)
              }
            >
              <UsersRound size={18} />
              召開會議
            </button>
          </div>
          {ctx.error && (
            <p role="alert" className="warn">
              {ctx.error}
            </p>
          )}
        </form>
        {past.length > 0 && (
          <section className="panel meetings">
            <h2>會議紀錄</h2>
            {past.map((j) => (
              <TaskRow t={j} ctx={ctx} key={j.id} />
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
