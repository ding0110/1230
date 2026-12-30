# BlueTime 個人服務預約系統

簡潔藍白風格的個人服務預約網站，使用 Node.js 內建模組，不需要額外安裝 npm 套件。

## 功能
- 服務項目展示與價格
- 預約表單、時段選擇與避免重複預約
- 預約編號
- 管理員登入、查看預約、確認或取消
- Gemini AI 客服（設定 API Key 後啟用）
- RWD 手機版版面

## 本機啟動
1. 安裝 Node.js 18 或更新版本。
2. 在此資料夾開啟終端機。
3. 複製 `.env.example` 為 `.env`，設定 `ADMIN_PASSWORD`；如需 AI 功能再設定 `GEMINI_API_KEY`。
4. 執行 `npm start`。
5. 瀏覽 `http://localhost:3000`。

> Windows PowerShell 複製環境檔可執行：`Copy-Item .env.example .env`

## GitHub 上傳
- 上傳本資料夾內的檔案，不要上傳 `.env`。
- `.gitignore` 已排除 `.env`。

## Render 部署
- New → Web Service → 連接 GitHub Repository。
- Build Command：`npm install`
- Start Command：`npm start`
- Environment Variables：設定 `ADMIN_PASSWORD`；AI 功能另外設定 `GEMINI_API_KEY`、`GEMINI_MODEL`。

## 重要限制與安全提醒
- 這是學習／展示用 MVP，尚未達正式營運等級。管理員驗證目前為簡化版，正式使用前應改為安全的身分驗證、加上登入限制與 HTTPS。
- 預約資料目前存於 `data/bookings.json`。Render 免費服務的本機檔案不保證永久保存；正式部署前請改用 Firestore 或其他持久化資料庫。
- 請勿將真實客戶個資、密碼或 API Key 放進公開 GitHub Repository。Gemini API Key 僅應放在部署平台的環境變數中。
- Firebase 設定尚未連接；此版本沒有使用 Firestore。
