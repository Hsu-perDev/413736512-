export const roster = [
  {
    name: "Mia",
    role: "專案經理",
    skill: "把目標拆成時程、分工和驗收項目，優先找出會拖慢計畫的環節。",
    example: "為畢業展覽排一份四週籌備時程，列出各週分工和驗收重點。",
    tint: "#d8f0e2",
    color: "#139770",
    pos: [57.5966, 40.6165, 11.55],
  },
  {
    name: "Leo",
    role: "軟體工程師",
    skill: "規劃互動網站、撰寫程式範例，並且提供測試步驟與除錯方向。",
    example: "寫一個單檔 HTML 課堂抽籤器，支援貼上名單和不重複抽取。",
    tint: "#dbedf9",
    color: "#447ce1",
    pos: [24.7193, 45.5949, 10.1],
  },
  {
    name: "Nina",
    role: "視覺設計師",
    skill: "根據主題設計視覺方向、配色、版面、字體與圖像製作說明。",
    example: "幫校園攝影展設計一款有底片質感的主視覺，附色碼和海報排版。",
    tint: "#ffe5e4",
    color: "#ed677d",
    pos: [36.5628, 61.6316, 10.4],
  },
  {
    name: "Kai",
    role: "數據分析師",
    skill: "分析已提供的數據、指出資料限制，整理出能支持決策的發現。",
    example:
      "三場社課報名人數為 32、28、31 人，出席 25、22、28 人。算出席率並比較。",
    tint: "#ffebcd",
    color: "#e79527",
    pos: [73.9092, 49.8991, 10.1],
  },
  {
    name: "Zoe",
    role: "文案企劃",
    skill: "為指定受眾撰寫社群貼文、短影音腳本、採訪題綱和正式文稿。",
    example:
      "寫一篇 120 字的學生攝影社招募貼文，讓只會手機拍照的新生也想報名。",
    tint: "#eae4ff",
    color: "#9467dd",
    pos: [61.7452, 64.1222, 10.0],
  },
];
export const defaultPrefs = {
  office: "我的辦公室",
  me: "我",
  people: roster.map(({ name, role, skill }) => ({ name, role, skill })),
  rev: 0,
};
export type Prefs = typeof defaultPrefs;
export const states = {
  waiting: "待處理",
  active: "進行中",
  review: "待審核",
  done: "已完成",
};
export type Status = keyof typeof states;
export type Note = {
  at: number;
  by: number;
  text: string;
  kind: "input" | "step" | "result" | "revision" | "event" | "comment";
};
export type Job = {
  id: string;
  rev: number;
  created: number;
  updated: number;
  title: string;
  brief: string;
  meeting?: boolean;
  project?: boolean;
  lease?: { id: string; until: number };
  team: number[];
  mode: "chat" | "local" | "manual" | "cloud";
  status: Status;
  notes: Note[];
  result: string;
  step: number;
};
export type Data = { prefs: Prefs; jobs: Job[] };
export type Person = Prefs["people"][number];
export const modes = {
  chat: "ChatGPT 協作",
  cloud: "多模型 AI",
  local: "多模型 AI（裝置）",
  manual: "手動記錄",
};
export function activePerson(t: Job) {
  return t.team[Math.min(t.step, t.team.length - 1)];
}
export function nextRole(t: Job, p: Prefs) {
  return p.people[activePerson(t)];
}
export function assignPrompt(t: Job, p: Prefs) {
  const last = t.step >= t.team.length - 1,
    agent = nextRole(t, p);
  if (t.project) {
    if (t.step === 0) return "你是專案經理 " + agent.name + "。閱讀專案目標，列出具體交付規格、四位專家的可執行任務與驗收條件。按照團隊職責分配，標示不適用的工作，不能虛構完成進度。用繁體中文交付分工計畫，讓每位專家清楚知道自己應做什麼。";
    if (last) return "你是專案經理兼品質審核員 " + agent.name + "。將所有專家實際交件整合為一份可直接使用、完整且符合目標的成果，檢查矛盾、缺漏、可行性，補齊內容。以實際成品為主，結尾簡列驗收結果及尚未驗證的事項。若需要程式碼提供完整程式碼、若需文案提供成稿；不要只寫建議或聲稱已發布、寄送、實際測試。使用繁體中文。";
    return "你是專案團隊的 " + agent.role + " " + agent.name + "。" + agent.skill + "。依第一位經理的分工與專案目標，直接完成屬於你的工作，交付可以讓下一位成員使用的實際內容。若該角色確實不適用，簡短說明原因並協助找出缺漏。不要假裝執行外部操作。以繁體中文完成。";
  }
  if (t.meeting)
    return (
      "你正在參加工作會議，以" +
      agent.role +
      " " +
      agent.name +
      "的身份發言。" +
      agent.skill +
      (last
        ? "請整合參與者的內容，用繁體中文交付一份會議紀錄，包括共識、仍需確認的問題、行動項目與建議分工。"
        : "針對議題提出你的專業觀察和可行做法，直接用繁體中文發言，限 180 字內。") +
      "勿假裝已經執行任何外部操作。"
    );
  return (
    "你是" +
    agent.role +
    " " +
    agent.name +
    "。" +
    agent.skill +
    "請用繁體中文直接交付工作成果。" +
    (last
      ? "整合前面成員的意見，完成可直接使用的成品。"
      : "完成你職責內的部分，將具體內容交接給下一位成員。") +
    "不要冒稱已使用外部服務或代為發布。"
  );
}
export const projectTeam = [0, 1, 2, 3, 4, 0];
export const copyTaskPrompt = (t: Job) =>
  "請使用「Loft AI 辦公室」的 get_loft_task 工具開啟任務 " +
  t.id +
  "，以 begin_loft_task 標記開始，按成員順序完成工作。每次用 submit_loft_work 交回當前成員的成果，再讀取下一位的指示，直到狀態為 review。不要在成員之間停下等待我確認；只有成功交件後才停止。若無法連接工具，請直接告訴我。";
