# GAS 部署步驟
1. 開目標 Google 試算表，建隱藏範本分頁 `TEMPLATE`（表頭：座號、姓名、科目、分數、備註）。
2. 擴充功能 → Apps Script，貼入 `gas/Code.gs`。
3. 專案設定 → 指令碼屬性：`API_TOKEN`（必填）、`ALLOWED_SPREADSHEET_IDS`（建議）。
4. 部署 → 新增部署 → 網頁應用程式：執行身分 Me、存取權 Anyone。複製 /exec URL 填入前端。
5. 每次修改 Code.gs 都要「管理部署 → 建立新版本」，否則不生效。
