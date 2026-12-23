import { designInstruction } from "./design";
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
  visual?: boolean;
  round?: number;
  attachments?: {id:string;name:string;mime:string;size:number;by:number;round:number;at:number}[];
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
    const base = "專案目標優先；以繁體中文交付可直接使用的成品。根據前序交付做具體決策，指出衝突或改善，不只提出建議。未提供的時間、預算、地點與資料請標為假設或待確認；不要宣稱已完成外部發送、發布、測試或真實調查。";
    if (t.step === 0) return "你是專案總監 "+agent.name+"。先分析需求、預期受眾、主要問題，提出至少兩個方案比較、選擇理由、策展或產品主軸、具體交付清單與驗收規格，再安排每位專家的任務。若有主管修改意見，明確回應。結尾寫下可讓下一位直接接手的決策。"+base;
    if (last) return "你是專案總監兼品質審核員 "+agent.name+"。閱讀全員實際交付，整合為完整可執行成品：主管摘要、主題定位、實際企劃、時程與分工、資源與風險、技術或執行規格、可直接使用的文案、視覺成果選擇及驗收清單。不要重複整段前文，保留必要成品；若內容有缺漏，當場補齊。實際的圖像或 loft-design 已保存在本專案，引用它們的名稱而非另編圖檔。"+base;
    if (activePerson(t)===1) return "你是技術與展場製作負責人 "+agent.name+"。先回應總監的提案，提出實作規格、可行性、互動動線與所需素材；若需要網站，提供完整可運作的實際程式碼，不只線框描述。若是展覽則交付觀眾流程、場地配置規格、互動設備與測試清單。"+base;
    if (activePerson(t)===2) return "你是視覺藝術總監 "+agent.name+"。審核企劃和技術交付，提出有理由的主視覺選擇、設計系統與跨媒體應用。"+(t.visual?designInstruction:"若對專案有幫助，"+designInstruction)+base;
    if (activePerson(t)===3) return "你是研究及營運分析師 "+agent.name+"。檢查前序方案的受眾、可行性與成本，交付可直接執行的驗收指標、明確假設、風險、預算表與評估方案；沒有實際資料不要捏造。"+base;
    if (activePerson(t)===4) return "你是內容與行銷總監 "+agent.name+"。依已決定的策展或產品主題及視覺，實際寫好標題、主副標、活動簡介、宣傳貼文、邀請文、導覽或使用者引導內容，避免空泛形容詞。"+base;
    return "你是 "+agent.role+" "+agent.name+"。"+agent.skill+base;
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
  "，以 begin_loft_task 標記開始，按回傳成員順序完成整個專案。每位都須閱讀前序真實交件、提出具體專業回應並交付可直接使用的實際成果。視覺階段必須回傳符合工具指示的 loft-design JSON 讓網站真正畫出 PNG；若你能產生實際圖像檔且 attach_loft_image 工具可用，先附加真正圖檔，再用更新後的 rev 交件；無法取得圖檔位元組時不要偽稱圖像已生成，使用 loft-design。每次用 submit_loft_work 交回當前成員的成果並用回傳 revision 繼續，直到狀態為 review。不要在成員之間停下等待我確認；只有成功交件才算完成。若工作中斷，從最新 rev 和 stage 接續，不重複提交。若工具無法連接，直接告訴我。";
