"use client";
import React, { useEffect, useRef, useState } from "react";
import {
  Speech,
  Armchair,
  Columns3,
  FolderClosed,
  Plus,
  Bell,
  Settings,
  AlertCircle,
  LoaderCircle,
  CloudAlert,
} from "lucide-react";
import { OfficeView, Face, type Overlay } from "./ui";
import {
  defaultPrefs,
  type Data,
  type Job,
  type Prefs,
  activePerson,
} from "@/lib/team";
import { initialCloud, type Provider, providerNames } from "@/lib/cloud";
import { writeLocal, stopLocal, localAvailable, localModelName } from "@/lib/local";
import { WorkBoard, Panels, Meeting } from "./panels";

const initial: Data = { prefs: defaultPrefs, jobs: [] };
const nav = [
  { title: "辦公室", Icon: Armchair },
  { title: "任務看板", Icon: Columns3 },
  { title: "成果庫", Icon: FolderClosed },
  { title: "會議室", Icon: Speech },
];
async function getData() {
  const r = await fetch("/api/desk", { cache: "no-store" });
  if (!r.ok) throw Error("無法連上辦公室");
  return (await r.json()) as Data;
}
type Patch = { job?: Job; prefs?: Prefs; removed?: string };
export default function Page() {
  const [data, set] = useState<Data>(initial),
    [ok, connected] = useState<boolean | null>(null),
    [joined, at] = useState(0),
    [tab, switchTab] = useState(0),
    [overlay, open] = useState<Overlay | null>(null),
    [idx, choose] = useState(0),
    [selected, setJob] = useState(""),
    [from, setFrom] = useState<number[]>([0]),
    [seed, setSeed] = useState(""),
    [notice, say] = useState(""),
    [busy, saving] = useState(false),
    [error, alert] = useState(""),
    [running, working] = useState(""),
    [progress, report] = useState(""),
    [localIssue, issue] = useState(""),
    [pref, sPref] = useState({ labels: true, sound: false, motion: true }),
    [providers, setProviders] = useState<Provider[]|null>(null);
  const counter = useRef(0),
    toastTime = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    modal = useRef<HTMLDialogElement>(null),
    abort = useRef<AbortController | null>(null),
    audio = useRef<AudioContext | null>(null);
  const p = data.prefs,
    t = data.jobs.find((j) => j.id === selected),
    alerts = data.jobs.filter((j) => j.status === "review");
  const toast = (s: string) => {
    say(s);
    clearTimeout(toastTime.current);
    toastTime.current = setTimeout(() => say(""), 3200);
  };
  const ring = (force = false) => {
    if (!pref.sound && !force) return;
    try {
      const ac = audio.current ?? new AudioContext();
      audio.current = ac;
      void ac.resume();
      [623, 794].forEach((v, i) => {
        const o = ac.createOscillator(),
          g = ac.createGain();
        o.frequency.value = v;
        o.connect(g);
        g.connect(ac.destination);
        const a = ac.currentTime + i * 0.072;
        g.gain.setValueAtTime(0.045, a);
        g.gain.exponentialRampToValueAtTime(0.0001, a + 0.19);
        o.start(a);
        o.stop(a + 0.2);
      });
    } catch {}
  };
  function prefSet(k: keyof typeof pref, b: boolean) {
    sPref((q) => {
      const next = { ...q, [k]: b };
      try {
        localStorage.setItem("loft-prefs", JSON.stringify(next));
      } catch {}
      return next;
    });
    if (k === "sound" && b) ring(true);
  }
  async function sync() {
    const n = ++counter.current;
    try {
      const d = await getData();
      if (counter.current !== n) return;
      set(d);
      connected(true);
    } catch {
      if (counter.current === n) connected(false);
    }
  }
  useEffect(() => {
    at(Date.now());
    try {
      const val = localStorage.getItem("loft-prefs");
      if (val) sPref((q) => ({ ...q, ...JSON.parse(val) }));
      else if (matchMedia("(prefers-reduced-motion: reduce)").matches)
        sPref((q) => ({ ...q, motion: false }));
    } catch {}
    void sync();
    void fetch("/api/cloud",{cache:"no-store"}).then(r=>r.ok?r.json():Promise.reject()).then(d=>setProviders((d as {providers:Provider[]}).providers)).catch(()=>setProviders(null));
    const ping = () => {
      if (document.visibilityState === "visible") void sync();
    };
    const h = setInterval(ping, 18000);
    document.addEventListener("visibilitychange", ping);
    return () => {
      clearInterval(h);
      document.removeEventListener("visibilitychange", ping);
      clearTimeout(toastTime.current);
    };
  }, []);
  useEffect(() => {
    if (overlay) {
      if (!modal.current?.open) modal.current?.showModal();
      document.body.style.overflow = "hidden";
    } else {
      modal.current?.close();
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [overlay]);
  useEffect(() => {
    if (overlay === "task" && selected && !t && !busy) {
      go(null);
      toast("此任務已移除。");
    }
  }, [overlay, selected, t, busy]);
  function go(q: Overlay | null) {
    alert("");
    open(q);
    modal.current?.querySelector(".body")?.scrollTo(0, 0);
  }
  function person(i: number) {
    choose(i);
    go("person");
  }
  function visit(id: string) {
    setJob(id);
    go("task");
  }
  function create(i?: number, example = "") {
    setFrom(typeof i === "number" ? [i] : [0]);
    setSeed(example);
    go("new");
  }
  function changeTab(i: number) {
    go(null);
    switchTab(i);
    window.scrollTo({ top: 0 });
  }
  async function commit(action: Record<string, unknown>) {
    ++counter.current;
    const r = await fetch("/api/desk", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-loft-action": "1" },
      body: JSON.stringify(action),
    });
    const d = (await r.json()) as Patch & { error?: string };
    if (!r.ok) {
      if (r.status === 409) void sync();
      throw Error(d.error || "這次未能儲存，請重試。");
    }
    ++counter.current;
    set((q) => ({
      prefs: d.prefs || q.prefs,
      jobs: d.job
        ? [d.job, ...q.jobs.filter((v) => v.id !== d.job?.id)]
        : d.removed
          ? q.jobs.filter((v) => v.id !== d.removed)
          : q.jobs,
    }));
    connected(true);
    return d;
  }
  async function act(a: Record<string, unknown>, after?: (d: Patch) => void) {
    if (busy) return;
    alert("");
    saving(true);
    try {
      const d = await commit(a);
      after?.(d);
    } catch (e) {
      alert(
        e instanceof Error && !(e instanceof TypeError)
          ? e.message
          : "同步失敗，請檢查網路後重試。",
      );
    } finally {
      saving(false);
    }
  }
  async function run(j: Job) {
    if (abort.current) return;
    const controller = new AbortController();
    abort.current = controller;
    working(j.id);
    issue("");
    report("正在準備…");
    try {
      if (j.mode === "cloud") {
        const r=await fetch("/api/cloud",{cache:"no-store",signal:controller.signal});
        if(!r.ok)throw Error("目前無法確認雲端模型連線，請稍後再試。");
        const {providers: available}=await r.json() as {providers:Provider[]};
        setProviders(available);
        if(available.length){
          let task=j;
          while((task.status==="waiting"||task.status==="active")&&!controller.signal.aborted){
            const by=activePerson(task), preferred=initialCloud.roles[by], provider=available.includes(preferred)?preferred:available[by%available.length];
            report((task.step+1)+"/"+task.team.length+" · "+p.people[by].name+" · "+providerNames[provider]);
            const r=await fetch("/api/cloud",{method:"POST",headers:{"Content-Type":"application/json","x-loft-action":"1"},body:JSON.stringify({id:task.id,rev:task.rev}),signal:controller.signal});
            const d=await r.json() as {job?:Job;error?:string};
            if(!r.ok||!d.job)throw Error(d.error||"模型執行失敗。");
            task=d.job;
            ++counter.current;
            set(q=>({...q,jobs:[task,...q.jobs.filter(x=>x.id!==task.id)]}));
          }
          if(task.status==="review"){toast("專案完整成果已交付，請審核");ring();}
          return;
        }
        // No paid credentials are installed. Automatically use two supported device models
        // or route to ChatGPT while preserving the project and its completed phases.
        if(j.brief.length>1300 || !(await localAvailable())){
          if(controller.signal.aborted)return;
          await commit({op:"mode",id:j.id,rev:j.rev,mode:"chat"});
          const msg="這台裝置不適合執行本機模型，已保留專案並切換至 ChatGPT。按下方「開始 ChatGPT 團隊」即可接續。";
          issue(j.id+"|"+msg);toast("已切換至 ChatGPT 協作");return;
        }
        if(controller.signal.aborted)return;
        j=(await commit({op:"mode",id:j.id,rev:j.rev,mode:"local"})).job!;
      }
      if (j.brief.length > 1300)
        throw Error("本機模型一次最多處理 1,300 字，請改用 ChatGPT 協作。");
      let task = (await commit({ op: "begin", id: j.id, rev: j.rev })).job!;
      while (task.status === "active" && !controller.signal.aborted) {
        const text = await writeLocal(task, p, (message)=>report((task.step+1)+"/"+task.team.length+" · "+p.people[activePerson(task)].name+" · "+message), controller.signal);
        if (controller.signal.aborted) break;
        task = (
          await commit({
            op: "submit",
            id: j.id,
            rev: task.rev,
            text,
            by: activePerson(task),
            source: localModelName(task),
          })
        ).job!;
      }
      if (task.status === "review") {
        toast("工作已完成，請審核成果");
        ring();
      } else throw Error("已停止執行");
    } catch (e) {
      const msg = controller.signal.aborted
        ? "已停止後續執行，已送出的 API 請求可能仍會完成。"
        : e instanceof Error && /[\u3400-\u9FFF]/.test(e.message)
          ? e.message
          : "本機模型載入失敗，請確認網路、可用記憶體，或改用 ChatGPT 協作。";
      issue(j.id + "|" + msg);
      toast(msg);
      if (j.mode === "cloud") { void sync(); }
      try {
        const current = (await getData()).jobs.find((x) => x.id === j.id);
        if (current?.mode === "local" && (current.status === "active"||current.status==="waiting"))
          await commit({
            op: "mode",
            id: j.id,
            rev: current.rev,
            mode: controller.signal.aborted ? "local" : "chat",
          });
      } catch {}
    } finally {
      abort.current = null;
      working("");
      report("");
    }
  }
  const stop = () => {
    abort.current?.abort();
    stopLocal();
  };
  const ctx = {
    error,
    data,
    p,
    t,
    go,
    idx,
    person,
    visit,
    create,
    from,
    seed,
    busy,
    act,
    joined,
    pref,
    prefSet,
    toast,
    ring,
    changeTab,
    run,
    running,
    stop,
    progress,
    localIssue,
    providers,
  };
  return (
    <main>
      <header className="top">
        <button
          className="brand"
          aria-label="Loft AI 首頁"
          onClick={() => changeTab(0)}
        >
          <img src="/logo.webp" alt="" />
          <strong>
            Loft<span> AI</span>
          </strong>
        </button>
        <nav>
          {[0, 3, 1, 2].map((i) => {
            const { title, Icon } = nav[i];
            return (
              <button
                key={i}
                aria-current={tab === i ? "page" : undefined}
                className={tab === i ? "chosen" : ""}
                onClick={() => changeTab(i)}
              >
                <Icon />
                <span>{title}</span>
              </button>
            );
          })}
        </nav>
        <div className="actions">
          <button className="primary add" onClick={() => create()}>
            <Plus size={20} />
            指派任務
          </button>
          <span className="vbar" />
          <button
            title="通知"
            aria-label="通知"
            onClick={() => go("inbox")}
            className="icon notify"
          >
            <Bell />
            {alerts.length > 0 && <i />}
          </button>
          <button
            title="設定"
            aria-label="設定"
            className="icon settings"
            onClick={() => go("prefs")}
          >
            <Settings />
          </button>
          <button
            title="我的辦公室設定"
            onClick={() => go("prefs")}
            className="profile"
            aria-label="個人資料"
          >
            <Face size={39} i={5} />
          </button>
        </div>
      </header>
      {tab === 0 ? (
        <OfficeView
          d={data}
          joined={joined}
          go={go}
          person={person}
          visit={visit}
          labels={pref.labels}
          showLabels={(b) => prefSet("labels", b)}
          sound={pref.sound}
          setSound={(b) => prefSet("sound", b)}
          motion={pref.motion}
          ring={() => ring()}
        />
      ) : tab === 3 ? (
        <Meeting ctx={ctx} />
      ) : (
        <WorkBoard key={tab} ctx={ctx} archive={tab === 2} />
      )}
      {ok === false && (
        <button className="offline" onClick={() => sync()}>
          <CloudAlert size={18} />
          尚未同步，按此重試
        </button>
      )}
      {running && overlay !== "task" && (
        <button className="ongoing" onClick={() => visit(running)}>
          <LoaderCircle className="spin" size={16} />
          {progress}
        </button>
      )}
      <dialog
        ref={modal}
        onCancel={(e) => {
          e.preventDefault();
          if (!busy) go(null);
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget && !busy) go(null);
        }}
        aria-label="辦公室操作"
        className={overlay === "task" ? "detail" : ""}
      >
        {overlay && (
          <div className="dialogInner">
            <Panels
              key={
                overlay +
                (overlay === "task"
                  ? selected
                  : overlay === "person"
                    ? idx
                    : "")
              }
              mode={overlay}
              ctx={ctx}
            />
            {error && (
              <div className="err" role="alert">
                <AlertCircle size={17} />
                {error}
              </div>
            )}
            {notice && (
              <div role="status" className="floatingMsg">
                {notice}
              </div>
            )}
          </div>
        )}
      </dialog>
      {notice && !overlay && (
        <div role="status" className="floatingMsg">
          {notice}
        </div>
      )}
    </main>
  );
}
