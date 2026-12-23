# Loft AI 辦公室

**[開啟私人 Loft AI 辦公室](https://loft-ai-studio-tw.zestyimpala16.chatgpt.site/)**

全自動 AI 專案工作區。五位成員負責六個階段：經理規劃、工程、視覺、分析、文案、經理整合與品質審核。模型可逐角色指定 OpenAI、Claude 或 Gemini；介面只有 ChatGPT 協作及多模型 AI 兩個執行方式。

## 主管巡視

點擊工作室內的主管公仔或「主管巡視」，即可沿中央走道查看五位成員。統計及任務連結來自真實的工作狀態，巡視動畫不會模擬工作成果。

## 安全性與執行

- 此公開版本僅包含程式碼、原創素材與測試，未包含私人任務、登入資訊或 API 金鑰。線上工作區保留私人權限。
- 多模型模式會自動選擇系統已設定的雲端供應商。部署者可設定後端 secrets：LOFT_OPENAI_KEY、LOFT_ANTHROPIC_KEY、LOFT_GEMINI_KEY。未設定雲端金鑰時，使用支援 WebGPU 的裝置執行 Qwen3 0.6B 及 Qwen2.5-Coder 0.5B；不支援或執行失敗時保留交件並切換 ChatGPT 協作。
- 模型以實際回傳文字交件，由專案經理整合 Markdown 成果。執行期間保持頁面開啟；中斷可從已保存的階段繼續。API 使用可能另外計費。
- 前端使用 React / Vinext，後端使用 Cloudflare Workers / D1。使用 ChatGPT Sites 供應的身分標頭；自行託管時必須實作可信任的登入與授權代理，禁止接受使用者自行偽造的身分標頭。GitHub Pages 無法執行此後端。

## 開發與測試

需要 Node.js 22.13 或更新版本。安裝套件後使用 npm run dev，設定自己的 D1 資料庫並執行 drizzle/0000_lyrical_scrambler.sql。正式部署前為 .openai/hosting.json 加入自己的 Sites project_id，或依獨立部署環境設定身分、資料庫和 secrets。

```sh
npm ci
node scripts/test-office.mjs
npx tsc --noEmit
npm run build
```

測試包含六階段流程、不同供應商 HTTP 格式（模擬回應）、跨使用者資料隔離、額度錯誤恢復與版本衝突。
