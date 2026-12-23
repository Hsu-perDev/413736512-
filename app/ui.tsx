"use client";
import React, { useState, useEffect, useRef, type CSSProperties } from "react";
import {
  roster,
  states,
  type Data,
  type Prefs,
  type Job,
  type Status,
} from "@/lib/team";
import { assignment, supervision, patrolStops } from "@/lib/supervisor";
export { assignment } from "@/lib/supervisor";
import {
  Users,
  Footprints,
  Play,
  Pause,
  ChevronRight,
  ShieldCheck,
  Activity,
  Sparkles,
  Minus,
  Plus,
  Scan,
  Tags,
  Sun,
  Moon,
  Sunset,
  Sunrise,
  UserRound,
  Heart,
  PanelRightClose,
  PanelRightOpen,
  ChevronDown,
  MessageSquare,
  Check,
  CheckCheck,
  ClipboardList,
  FileCheck2,
  RotateCcw,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
} from "lucide-react";
export type Overlay =
  | "new"
  | "person"
  | "prefs"
  | "task"
  | "activity"
  | "inbox"
  | "people"
  | "how";
export const short = (s: string, n = 24) =>
  s.length <= n ? s : s.slice(0, n) + "…";
export const pic = (i: number) => "/images/p" + i + ".webp";
export const dateAt = (a: number) =>
  new Date(a).toLocaleDateString("zh-TW", {
    timeZone: "Asia/Taipei",
    month: "numeric",
    day: "numeric",
  });
export const timeAt = (a: number) =>
  new Date(a).toLocaleTimeString("zh-TW", {
    timeZone: "Asia/Taipei",
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
  });
export function Stamp({ num }: { num: number }) {
  return (
    <time dateTime={new Date(num).toISOString()}>
      {dateAt(num)}　{timeAt(num)}
    </time>
  );
}
export function Face({
  i,
  size = 46,
  dot = false,
}: {
  i: number;
  size?: number;
  dot?: boolean;
}) {
  return (
    <span
      className="face"
      style={
        {
          "--diam": size + "px",
          background: roster[i]?.tint || "#ffdf9c",
        } as CSSProperties
      }
    >
      <img src={pic(i)} alt="" draggable={false} />
      {dot && <i />}
    </span>
  );
}
export function Faces({ t, p }: { t: Job; p: Prefs }) {
  return (
    <span
      className="faces"
      title={t.team.map((i) => p.people[i].name).join("、")}
    >
      {[...new Set(t.team)].map((i) => (
        <Face key={i} i={i} size={28} />
      ))}
    </span>
  );
}
export function Pill({ state }: { state: Status }) {
  return (
    <span className={"state " + state}>
      <span />
      {states[state]}
    </span>
  );
}
export function memberStatus(k: string) {
  return k === "idle"
    ? "待命中"
    : k === "active"
      ? "工作中"
      : k === "waiting"
        ? "等待中"
        : "已交件";
}
export function Team({
  data,
  open,
  focus,
  highlight,
  hide,
}: {
  data: Data;
  open: (i: number) => void;
  focus: number;
  highlight: (i: number) => void;
  hide?: () => void;
}) {
  return (
    <section className="panel staff">
      <div className="sectionTitle">
        <h2>
          <Users />
          團隊成員
        </h2>
        <span className="count">{data.prefs.people.length}</span>
        {hide && (
          <button
            title="收合側欄"
            aria-label="收合側欄"
            className="icon mini collapse"
            onClick={hide}
          >
            <PanelRightClose />
          </button>
        )}
      </div>
      <div className="roster">
        {data.prefs.people.map((u, i) => {
          const { kind, current } = assignment(data, i);
          return (
            <button
              key={i}
              className={"member " + (focus === i ? "hot" : "")}
              onMouseEnter={() => highlight(i)}
              onMouseLeave={() => highlight(-1)}
              onFocus={() => highlight(i)}
              onBlur={() => highlight(-1)}
              onClick={() => open(i)}
            >
              <Face i={i} size={46} />
              <span className="memberDesc">
                <b>{u.name}</b>
                <small>{u.role}</small>
              </span>
              <span className={"presence " + kind} title={current?.title}>
                <i />
                {memberStatus(kind)}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
export function feedItems(data: Data, joined: number) {
  const { jobs, prefs: p } = data;
  const rows = jobs.flatMap((j) => [
    {
      at: j.created,
      icon: ClipboardList,
      line: (
        <>
          <b>{p.me}</b> 指派了「{short(j.title, 12)}」
        </>
      ),
      id: j.id,
      color: "blue",
    },
    ...j.notes.map((n) => ({
      at: n.at,
      icon:
        n.kind === "result"
          ? FileCheck2
          : n.kind === "revision"
            ? RotateCcw
            : n.kind === "step"
              ? CheckCheck
              : n.kind === "event"
                ? Check
                : MessageSquare,
      line: (
        <>
          <b>{p.people[n.by]?.name || p.me}</b>{" "}
          {n.kind === "event"
            ? n.text
            : n.kind === "revision"
              ? "退回修改"
              : n.kind === "step"
                ? "完成交接"
                : n.kind === "result"
                  ? "提交成果"
                  : "補充說明"}{" "}
          · {short(j.title, 12)}
        </>
      ),
      id: j.id,
      color: n.kind === "result" ? "peach" : "green",
    })),
  ]);
  if (!jobs.length && joined)
    rows.push(
      {
        at: joined,
        icon: Sparkles,
        line: (
          <>
            <b>AI 團隊</b> 已全員到齊
          </>
        ),
        id: "",
        color: "green",
      },
      {
        at: joined,
        icon: UserRound,
        line: (
          <>
            <b>{p.me}</b> 進入了辦公室
          </>
        ),
        id: "",
        color: "blue",
      },
    );
  return rows.sort((a, b) => b.at - a.at);
}
export function Feed({
  data,
  joined,
  big = false,
  show,
  visit,
}: {
  data: Data;
  joined: number;
  big?: boolean;
  show?: () => void;
  visit: (id: string) => void;
}) {
  const rows = feedItems(data, joined);
  return (
    <section className={big ? "allFeed" : "panel feed"}>
      {!big && (
        <div className="sectionTitle">
          <h2>
            <Activity />
            即時動態
          </h2>
          <button className="textLink" onClick={show}>
            查看全部
          </button>
        </div>
      )}
      <div className="timeline">
        {rows.slice(0, big ? 1000 : 3).map((r, i) => {
          const Icon = r.icon;
          const content = (
            <>
              <span className={"eventic " + r.color}>
                <Icon size={15} />
              </span>
              <span className="evline">{r.line}</span>
              <time>
                {big ? dateAt(r.at) + " " : ""}
                {timeAt(r.at)}
              </time>
            </>
          );
          return r.id ? (
            <button className="logrow" key={i} onClick={() => visit(r.id)}>
              {content}
            </button>
          ) : (
            <div key={i} className="logrow">
              {content}
            </div>
          );
        })}
      </div>
    </section>
  );
}
export function Clock() {
  const [now, set] = useState(0);
  useEffect(() => {
    set(Date.now());
    const h = setInterval(() => set(Date.now()), 10000);
    return () => clearInterval(h);
  }, []);
  const a = new Date(now + 28800000);
  const hr = a.getUTCHours(),
    I = hr < 5 || hr >= 19 ? Moon : hr < 7 ? Sunrise : hr > 16 ? Sunset : Sun;
  return (
    <div
      className="clock"
      style={{ visibility: now ? "visible" : "hidden" }}
      title="台北時間"
    >
      <I size={17} className={I === Moon ? "night" : "day"} />
      <span>
        {a.getUTCMonth() + 1} 月 {a.getUTCDate()} 日　週
        {"日一二三四五六"[a.getUTCDay()]}
      </span>
      <em />
      {timeAt(now)}
    </div>
  );
}
type Point = { x: number; y: number };
type OfficeProps = {
  d: Data;
  joined: number;
  go: (v: Overlay) => void;
  person: (i: number) => void;
  visit: (id: string) => void;
  labels: boolean;
  showLabels: (b: boolean) => void;
  sound: boolean;
  setSound: (b: boolean) => void;
  motion: boolean;
  ring: () => void;
};
export function OfficeView({
  d,
  joined,
  go,
  person,
  visit,
  labels,
  showLabels,
  sound,
  setSound,
  motion,
  ring,
}: OfficeProps) {
  const [focus, hot] = useState(-1),
    [z, zoom] = useState(1),
    [pos, move] = useState({ x: 0, y: 0 }),
    [hidden, hide] = useState(false),
    [full, setFull] = useState(false),
    [pat, pet] = useState(false),
    [drag, grab] = useState(false);
  const [patrol, setPatrol] = useState(false);
  const [stop, setStop] = useState(0);
  const [inspecting, setInspecting] = useState(false);
  const [walking, setWalking] = useState(false);
  const [direction, setDirection] = useState(1);
  const previousStop = useRef(0);
  const checkpoint = patrolStops[stop];
  const observed = assignment(d, checkpoint.member);
  const counts = supervision(d);
  const nextStop = () => {
    setInspecting(true);
    setStop(n => (n + 1) % patrolStops.length);
  };
  const togglePatrol = () => {
    if (patrol) { setPatrol(false); return; }
    setPatrol(true);
    nextStop();
  };
  useEffect(() => {
    if (!patrol) return;
    const timer = window.setInterval(nextStop, 4900);
    return () => window.clearInterval(timer);
  }, [patrol]);
  useEffect(() => {
    if (previousStop.current === stop) { if (!motion) setWalking(false); return; }
    setDirection(patrolStops[stop].x >= patrolStops[previousStop.current].x ? -1 : 1);
    previousStop.current = stop;
    if (!motion) { setWalking(false); return; }
    setWalking(true);
    const timer = window.setTimeout(() => setWalking(false), 1350);
    return () => window.clearTimeout(timer);
  }, [stop, motion]);
  const pointers = useRef(new Map<number, Point>()),
    start = useRef({ x: 0, y: 0, dist: 0, z: 1 }),
    stage = useRef<HTMLDivElement>(null),
    ptimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const reset = () => {
    zoom(1);
    move({ x: 0, y: 0 });
  };
  const change = (q: number) => {
    const t = Math.min(2.4, Math.max(0.7, Math.round(q * 100) / 100));
    zoom(t);
    if (t <= 1) move({ x: 0, y: 0 });
  };
  const distance = () => {
    const a = [...pointers.current.values()];
    return a.length === 2 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0;
  };
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest("button") || e.button !== 0) return;
    if (z <= 1 && e.pointerType !== "touch") return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    start.current = {
      x: e.clientX - pos.x,
      y: e.clientY - pos.y,
      dist: distance(),
      z,
    };
    if (z > 1 || pointers.current.size > 1) {
      e.currentTarget.setPointerCapture(e.pointerId);
      grab(true);
    }
  };
  const moving = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (distance() && start.current.dist) {
      change((start.current.z * distance()) / start.current.dist);
      return;
    }
    if (z <= 1 || !drag || start.current.dist) return;
    const kx = (stage.current?.offsetWidth || 400) * (z - 0.8) * 0.43,
      ky = (stage.current?.offsetHeight || 400) * (z - 0.8) * 0.43;
    move({
      x: Math.min(kx, Math.max(-kx, e.clientX - start.current.x)),
      y: Math.min(ky, Math.max(-ky, e.clientY - start.current.y)),
    });
  };
  const up = (e: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) grab(false);
  };
  useEffect(() => {
    const exit = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setFull(false);
        reset();
      }
    };
    window.addEventListener("keydown", exit);
    return () => {
      window.removeEventListener("keydown", exit);
      clearTimeout(ptimer.current);
    };
  }, []);
  const spotlight = (i: number) => {
    hot(-1);
    person(i);
  };
  return (
    <div
      className={
        "office " +
        (hidden ? "hiddenbar " : "") +
        (full ? "focusmode " : "") +
        (motion ? "" : "still")
      }
    >
      <div
        ref={stage}
        className={"stage " + (drag ? "dragging" : z > 1 ? "draggable" : "")}
        onPointerDown={down}
        onPointerMove={moving}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerLeave={up}
        onDoubleClick={(e) => {
          if (!(e.target as Element).closest("button")) reset();
        }}
      >
        <div className="corner">
          <button
            className="worktitle"
            onClick={() => go("prefs")}
            title="辦公室設定"
          >
            <h1>{d.prefs.office}</h1>
            <ChevronDown size={18} />
          </button>
          <Clock />
        </div>
        <div
          className="world"
          style={
            {
              transform:
                "translate(" + pos.x + "px," + pos.y + "px) scale(" + z + ")",
              "--z": z,
            } as CSSProperties
          }
        >
          <img
            className="room"
            src="/images/studio.webp"
            fetchPriority="high"
            alt="有木地板、大窗、沙發與五個工作座位的 Loft 辦公室"
            draggable={false}
          />
          {roster.map(({ pos: [x, y, dy], color }, i) => {
            const p = d.prefs.people[i],
              { kind, current } = assignment(d, i);
            return (
              <React.Fragment key={i}>
                <div
                  style={
                    {
                      left: x + "%",
                      top: y + "%",
                      zIndex: Math.round(y + 12),
                      "--delay": -1.61 * i + "s",
                    } as CSSProperties
                  }
                  className={
                    "actor a" + i + " " + kind + ((focus === i || (inspecting && checkpoint.member === i)) ? " hot" : "")
                  }
                >
                  <img
                    src={"/images/char" + i + "-0.webp"}
                    alt=""
                    draggable={false}
                  />
                  <img
                    className="blink"
                    src={"/images/char" + i + "-1.webp"}
                    alt=""
                    draggable={false}
                  />
                </div>
                <button
                  className={
                    "hit hit" + i + " " + kind + ((focus === i || (inspecting && checkpoint.member === i)) ? " hot" : "")
                  }
                  style={
                    {
                      left: x + "%",
                      top: y - dy + "%",
                      "--color": color,
                    } as CSSProperties
                  }
                  title={current ? current.title : p.role}
                  aria-label={
                    p.name + "，" + p.role + "，" + memberStatus(kind)
                  }
                  onMouseEnter={() => hot(i)}
                  onMouseLeave={() => hot(-1)}
                  onFocus={() => hot(i)}
                  onBlur={() => hot(-1)}
                  onClick={() => spotlight(i)}
                >
                  {(labels || focus === i || kind === "active" || (inspecting && checkpoint.member === i)) && (
                    <span className="tag">
                      <i />
                      {short(p.name, 9)}
                      {kind === "active" && <span className="dots">···</span>}
                    </span>
                  )}
                </button>
              </React.Fragment>
            );
          })}
          <button
            className={"owner-actor " + (walking && motion ? "walking" : "")}
            style={{ left: checkpoint.x + "%", top: checkpoint.y + "%", zIndex: Math.round(checkpoint.y), "--facing": direction } as CSSProperties}
            title={patrol ? "停止主管巡視" : "開始主管巡視"}
            aria-label={d.prefs.me + "，辦公室主管，" + (patrol ? "停止巡視" : "開始巡視")}
            aria-pressed={patrol}
            onClick={togglePatrol}
          >
            <span className="owner-shadow" /><span className="owner-hit" />
            <img className="owner-idle" src="/images/owner-idle.webp" alt="" draggable={false} />
            <img className="owner-stride" src="/images/owner-walk.webp" alt="" draggable={false} />
            <img className="owner-step" src="/images/owner-step.webp" alt="" draggable={false} />
            <span className="owner-tag"><ShieldCheck size={13} />{short(d.prefs.me, 8)}・主管</span>
          </button>
          <button
            className="cat"
            aria-label="摸摸辦公室的貓"
            onClick={() => {
              pet(true);
              clearTimeout(ptimer.current);
              ptimer.current = setTimeout(() => pet(false), 2100);
              ring();
            }}
          >
            {pat ? (
              <span className="purr">
                <Heart size={18} fill="#f47161" stroke="none" /> 呼嚕嚕
              </span>
            ) : (
              <span className="zzz">
                z<sup>z</sup>
              </span>
            )}
          </button>
        </div>
        <div className="tools">
          <div className="group">
            <button
              className="icon"
              title="縮小"
              aria-label="縮小"
              onClick={() => change(z - 0.15)}
              disabled={z <= 0.7}
            >
              <Minus />
            </button>
            <button className="pct" onClick={reset} title="重設縮放">
              {Math.round(z * 100)}%
            </button>
            <button
              className="icon"
              title="放大"
              aria-label="放大"
              onClick={() => change(z + 0.15)}
              disabled={z >= 2.4}
            >
              <Plus />
            </button>
            <span className="vbar" />
            <button
              className="icon"
              aria-label="重設視角"
              title="重設視角"
              onClick={reset}
            >
              <Scan />
            </button>
          </div>
          <div className="group">
            <button
              className={"icon " + (labels ? "lit" : "")}
              aria-label="顯示姓名"
              title="切換姓名標籤"
              aria-pressed={labels}
              onClick={() => showLabels(!labels)}
            >
              <Tags />
            </button>
            <button
              className="icon"
              title={sound ? "關閉音效" : "開啟音效"}
              aria-label="音效"
              aria-pressed={sound}
              onClick={() => setSound(!sound)}
            >
              {sound ? <Volume2 /> : <VolumeX />}
            </button>
          </div>
        </div>
        <div className="patrol-dock">
          <button className={"patrol-toggle " + (patrol ? "on" : "")} onClick={togglePatrol} aria-pressed={patrol}>
            {patrol ? <Pause size={15} /> : <Footprints size={17} />}
            {patrol ? "停止巡視" : "主管巡視"}
          </button>
          {inspecting && (
            <button className="patrol-now" onClick={() => observed.current ? visit(observed.current!.id) : person(checkpoint.member)} title="查看巡視對象的實際任務">
              <span>{d.prefs.people[checkpoint.member].name}・{memberStatus(observed.kind)}</span>
              <ChevronRight size={14} />
            </button>
          )}
        </div>
        <div className="tools right">
          <div className="group">
            <button
              className="icon"
              title={full ? "返回辦公室" : "專注檢視"}
              aria-label={full ? "返回辦公室" : "專注檢視"}
              onClick={() => {
                setFull(!full);
                reset();
              }}
            >
              {full ? <Minimize /> : <Maximize />}
            </button>
          </div>
        </div>
        {hidden && !full && (
          <button
            className="showpanel panel icon"
            aria-label="展開側欄"
            title="展開側欄"
            onClick={() => hide(false)}
          >
            <PanelRightOpen />
          </button>
        )}
      </div>
      <aside className="sidebar">
        <section className="panel supervisor-panel" aria-label="主管巡視">
          <div className="supervisor-title">
            <Face i={5} size={40} />
            <div><h2>{d.prefs.me}・主管</h2><span>{patrol ? "正在巡視工作室" : "隨時掌握團隊進度"}</span></div>
            <span className={"supervisor-presence " + (patrol ? "on" : "")}><i />{patrol ? "巡視中" : "待命"}</span>
          </div>
          <div className="supervisor-counts">
            {([["active","工作中"],["waiting","等待中"],["review","待審核"],["idle","待命"]] as const).map(([key,label]) => (
              <div key={key} className={key}><b>{counts[key]}</b><span>{label}</span></div>
            ))}
          </div>
          {inspecting && (
            <button className="supervisor-observed" onClick={() => observed.current ? visit(observed.current!.id) : person(checkpoint.member)}>
              <Face i={checkpoint.member} size={31} />
              <span><b>{d.prefs.people[checkpoint.member].name}・{memberStatus(observed.kind)}</b>
              <small>{observed.current ? short(observed.current.title, 25) : "目前無未完成任務"}</small></span>
              <ChevronRight size={16} />
            </button>
          )}
          <div className="supervisor-actions">
            <button className="supervisor-start" onClick={togglePatrol} aria-pressed={patrol}>{patrol ? <Pause size={15} /> : <Play size={15} />}{patrol ? "停止巡視" : "開始巡視"}</button>
            <button className="supervisor-next" onClick={nextStop}>巡視下一位 <ChevronRight size={15} /></button>
          </div>
        </section>
        {d.jobs.filter(j=>j.project&&j.status!=="done").slice(0,1).map(j=><button className="panel office-project" key={j.id} onClick={()=>visit(j.id)}><div className="office-project-head"><ClipboardList size={18}/><b>進行中的專案</b><Pill state={j.status}/></div><strong>{short(j.title,28)}</strong><div className="projectTrack"><i style={{width:((j.status==="review"?1:j.step/j.team.length)*100)+"%"}}/></div><small>{j.status==="review"?"完整成果已交付，等候審核":d.prefs.people[j.team[Math.min(j.step,j.team.length-1)]].name+"・當前階段"}<span>{j.status==="review"?j.team.length:j.step}/{j.team.length}</span></small></button>)}
        <Team
          data={d}
          open={spotlight}
          focus={focus}
          highlight={hot}
          hide={() => hide(true)}
        />
        <Feed
          data={d}
          visit={visit}
          joined={joined}
          show={() => go("activity")}
        />
      </aside>
    </div>
  );
}
