# Loft AI 辦公室

**[開啟私人 Loft AI 辦公室](https://loft-ai-studio-tw.zestyimpala16.chatgpt.site/)**

## 專案工作台

- 以已連接的 ChatGPT 為免金鑰引擎，從企劃、技術、視覺、營運、文案到總監品質審核，自動接續每個正式交件。可直接請 ChatGPT 建立專案。
- 視覺設計師可交付結構化 loft-design，網站將模型指定的文字、圖形、色彩與版面真正繪製成 PNG，也支援 AI 生圖或主管上傳的 PNG/JPEG/WebP 私人 R2 圖檔。
- 成果庫可查看各階段交件、圖像預覽、審核退回、完整成果 ZIP。主管公仔可在辦公室巡視實際作業狀態。
- 雲端模型在伺服器有合法金鑰時才會執行。沒有金鑰則使用 ChatGPT 協作，不用小型裝置模型充當大型專案的預設引擎。

## 安全與開發

公開版只有原始程式碼與原創素材；任務、帳號、金鑰與圖片附件保持私人。展覽示例為虛構的 AI 生圖，不是使用者的專案紀錄。

使用 D1（DB）儲存工作紀錄、R2（BUCKET）儲存實際圖片，並由 Sites 身分驗證隔離帳號。執行 `node scripts/test-office.mjs` 檢查真實的操作、MCP、模型交接、附件權限、視覺規格與 ZIP 匯出；執行 `node node_modules/typescript/bin/tsc --noEmit` 做型別檢查。

3D 辦公室原始 Blender 場景：`art/loft.py`。視覺作品由安全的 Canvas 圖案產生器渲染，不執行模型生成的 HTML 或 JS。
