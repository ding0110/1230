# BlueTime 個人服務預約網站

藍白色、響應式個人服務預約網站，使用 Node.js 內建模組，不需額外安裝 npm 套件。

## 功能
- 個人服務項目、價格、服務時間可編輯
- 選擇日期與時段，檢查已預約時段及服務時間重疊
- 建立預約編號，預約資料儲存在 `data/bookings.json`
- 管理員登入後可查看、確認或取消預約
- Gemini AI 預約諮詢助理（API Key 僅放在伺服器環境變數）
- 手機與電腦版響應式畫面

## 啟動方式（Windows）
1. 安裝 Node.js 18 或更新版本。
2. 解壓縮專案，使用 VS Code 開啟資料夾。
3. 將 `.env.example` 複製一份並命名為 `.env`。
4. 編輯 `.env`，填入你新建立的 Gemini API Key，以及自訂管理員密碼。
5. 開啟終端機，執行：
   ```bash
   node --env-file=.env server.js
   ```
6. 瀏覽器開啟 `http://localhost:3000`。

若你的 Node.js 版本不支援 `--env-file`，可在 PowerShell 先設定環境變數：
```powershell
$env:GEMINI_API_KEY="你的新 API Key"
$env:ADMIN_PASSWORD="你自行設定的管理員密碼"
node server.js
```

## 修改服務
編輯 `public/config.js`：
- `brand`：網站名稱
- `owner`：服務提供者名稱
- `services`：服務名稱、分鐘數、價格、說明
- `times`：每日可預約時段

修改後重新整理網頁即可。

## Gemini API
網站透過伺服器呼叫 Gemini `generateContent` REST API。請將 API Key 放在 `.env` 的 `GEMINI_API_KEY`，不要放進 `public/` 資料夾或前端 JavaScript。
請勿使用已經公開貼出的舊 Key；請先在 Google AI Studio 撤銷，再建立新的 Key。

## 上線前注意
這是可在本機測試的入門版。正式公開前，請加上 HTTPS、資料庫備份、管理員登入限速與更完整的帳號驗證；不要把測試用 JSON 檔當作正式營運資料庫。請先使用測試資料，避免收集不必要的個人資訊。
