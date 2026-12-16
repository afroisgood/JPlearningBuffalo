# 上線設定步驟

照順序做完一次即可。全部在瀏覽器裡完成，不需要在自己電腦安裝任何東西。

## 1. 建立 Firebase 專案

1. 到 <https://console.firebase.google.com> →「建立專案」，名稱自訂（例如 `jplearning`）。Google Analytics 可以不開。
2. 左下角「升級」→ 選 **Blaze（即付即用）** 方案，綁定信用卡。
3. 到 Google Cloud 的「帳單 → 預算與快訊」設一個預算提醒（例如每月 US$5），超過會寄信通知。家庭使用量預期在免費額度內。

## 2. 開啟各項服務

在 Firebase console 左側選單：

1. **Authentication** →「開始使用」→ 登入方式 → 啟用 **Google**。
   再到 Authentication →「設定」→「授權網域」→ 新增 `afroisgood.github.io`。
2. **Firestore Database** →「建立資料庫」→ 位置選 **asia-east1（台灣）**→ 以「正式版模式」啟動。
3. **Storage** →「開始使用」→ 位置選 **asia-east1**。

> 後端程式設定在 asia-east1，Firestore 一定要選這個位置，否則分析功能不會觸發。

## 3. 取得網頁設定

專案設定（齒輪）→「一般」→ 下方「你的應用程式」→ 點 `</>` 新增網頁應用程式（不用勾 Hosting）。
畫面會出現一段 `firebaseConfig = { apiKey: ..., ... }`，把它填進 `web/src/firebase-config.js`，或直接貼給 Claude 代為填入。
這段設定不是密碼，可以公開。

## 4. 設定白名單

Firestore Database →「開始集合」：

| 集合 ID | 文件 ID | 欄位 |
|---|---|---|
| `allowlist` | 你的 Gmail（**全小寫**），例如 `someone@gmail.com` | `role`（string）= `admin` |

每多一個家人或學生，就在 `allowlist` 裡新增一份文件，文件 ID 是他的 Gmail，`role` = `member`。
刪除文件即取消權限。

（選用）每日上限：建立集合 `config`、文件 ID `settings`、欄位 `dailyLimit`（number），例如 `10`。沒設定時預設每人每天 10 張。

## 5. 取得 Claude API 金鑰

1. 到 <https://console.anthropic.com> 註冊並儲值（預付制）。
2. Settings → **Limits** 設每月花費上限（例如 US$30）。
3. API Keys →「Create Key」，複製金鑰（只會顯示一次）。**不要貼在聊天或程式碼裡**，下一步直接貼進終端機。

## 6. 部署後端（Google Cloud Shell）

1. 開啟 <https://shell.cloud.google.com>（用同一個 Google 帳號）。
2. 依序執行（把 `你的專案ID` 換成 Firebase 專案 ID，可在專案設定看到）：

```bash
git clone https://github.com/afroisgood/JPlearningBuffalo.git
cd JPlearningBuffalo
firebase login --no-localhost
```

```bash
npm --prefix functions ci
```

```bash
firebase functions:secrets:set ANTHROPIC_API_KEY --project 你的專案ID
```

（提示輸入時貼上 Claude API 金鑰。）

```bash
firebase deploy --only firestore,storage,functions --project 你的專案ID
```

若出現 `firebase: command not found`，先執行 `npm install -g firebase-tools`。
第一次部署會詢問是否啟用相關 Google Cloud API，選 Yes；若提到 Artifact Registry 清除政策，可輸入天數 1。

## 7. 發布網站（GitHub Pages）

1. GitHub repo → Settings → Pages → Source 選 **GitHub Actions**。
2. 程式合併到 `main` 分支後會自動建置並發布到：
   <https://afroisgood.github.io/JPlearningBuffalo/>

## 之後的維護

- **新增／移除使用者**：Firestore 的 `allowlist` 集合。
- **調整每日上限**：Firestore 的 `config/settings` → `dailyLimit`。
- **查看 AI 花費**：<https://console.anthropic.com> → Usage。
- **更新後端程式**：在 Cloud Shell 裡 `git pull` 後重跑第 6 步最後一個指令。

## 本機開發（選用）

使用 Firebase 模擬器，不會連到正式資料，也不會呼叫付費的 Claude API（使用假的分析結果）：

```bash
echo "FAKE_CLAUDE=1" > functions/.env.local
echo "ANTHROPIC_API_KEY=unused" > functions/.secret.local
npm --prefix functions ci && npm --prefix functions run build
firebase emulators:start --project demo-jplearning
```

另開一個終端機：

```bash
cd web && npm ci && npm run dev:emulators
```
