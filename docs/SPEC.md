# JPlearningBuffalo 日文學習筆記網站 — 需求規格

## 1. 目標

拍下日文學習筆記 → AI 自動辨識、整理、分析文法 → 自動產出複習內容（單字卡、測驗、錯題本）。
需用 Google 帳號登入，僅限白名單成員使用。

## 2. 已確認的決策

| 項目 | 決定 |
|---|---|
| 架構 | GitHub Pages（前端）+ Firebase（Auth / Firestore / Storage / Cloud Functions） |
| 登入 | Firebase Auth Google 登入，**白名單**（管理員可新增/移除 Gmail） |
| AI | Claude API，模型 **Sonnet 5.5**（`claude-sonnet-5-5`），經 Cloud Functions 呼叫，金鑰不進前端 |
| Firebase 方案 | Blaze（用量計費；家庭規模預期在免費額度內） |
| 用量控制 | 每人每日分析張數上限（預設 10 張，管理員可調）＋ Anthropic Console 每月花費上限 |
| 筆記類型 | 手寫筆記、課本/講義、白板/投影片 |
| 介面 | 繁體中文 / 日文可切換，RWD（手機與電腦皆可用） |
| 分類 | 依 JLPT 等級（N5–N1，AI 自動標註） |

## 3. 功能清單

### 3.1 登入與權限
- Google 登入；非白名單帳號登入後顯示「無權限」並登出。
- 白名單存在 Firestore `config/allowlist`，由管理員頁面維護。
- Firestore / Storage 安全規則：每人只能讀寫自己的資料。

### 3.2 上傳與分析
- 手機可直接開相機拍照或從相簿選擇；**一次可上傳多張照片**合併成一篇筆記。
- 上傳前自動縮圖（長邊約 1568px）以節省費用與流量。
- 也可以切到「打字輸入」，直接打或貼上文字筆記（最多 8000 字），一樣交給 AI 分析；一篇文字筆記算 1 張的每日額度，「原文」分頁顯示打的內容。
- AI 分析輸出（結構化 JSON）：
  1. **筆記文字化＋整理**：轉成可搜尋的文字並重新整理排版，與原圖並排對照。
  2. **文法點解說**：句型、意思、接續方式、例句、JLPT 等級。
  3. **單字表**：單字、讀音、中文意思、詞性、JLPT 等級；漢字附假名注音（ruby）。
  4. **錯誤訂正**：標出筆記中的錯字或文法錯誤並給正確寫法。
  5. **複習題目**：同一次呼叫一併產生，不另外計費。

### 3.3 筆記管理
- 筆記列表、搜尋（全文）、依 JLPT 等級篩選。
- 可編輯 AI 結果（修正辨識錯誤）、刪除筆記。

### 3.4 複習
- **單字卡＋間隔重複**（SM-2 演算法，依熟悉度安排下次複習日）。
- **自動出題測驗**：選擇題、填空、句子重組、中翻日。
- **每日複習清單**：首頁顯示今日待複習數量、學習進度、連續天數。
- **錯題本**：自動收錄答錯題目與弱點文法，可集中重練。

### 3.5 遊戲化（巴福柔）

吉祥物是黑狗「巴福柔」，依真實照片畫成頭像貼紙風（黑色短毛、寬頭、半折垂耳、咖啡色眼睛），會依情境換表情（待機、答對、答錯、過關、思考、太久沒來）。

- **學習路線**：首頁是一條路線，每篇筆記是一個單元，依上傳順序排列。單元內有三關：單字 → 文法 → 綜合測驗，過了前一關才解鎖下一關；各單元都可以直接開始。
- **題目來源**：全部用分析時已產生的單字、文法和練習題，不另外呼叫 AI。
  - 單字關：看假名選意思（只給假名，不靠漢字猜）、看中文選日文假名、選讀音、打字寫出讀音（平假名或羅馬拼音都可以）、例句填空（筆記例句裡挖掉單字，用打字作答），加一題讀音和意思配對。
  - 文法關：看意思選文法、用例句排列句子。
  - 綜合測驗：AI 出的選擇、填空、重組、中翻日（中翻日用詞語排列作答）。
  - 選擇題的錯誤選項從其他筆記挑，不夠時用內建的常見單字與文法。單字題優先用同詞性的字，讀音題會放容易混淆的讀音（濁音、長音、促音、拗音，例如 しゅくだい／しゅうくだい／じゅくだい）。
- **愛心**：每關 3 顆，答錯扣一顆，答錯的題目會在這關最後再出現一次；扣完要重來，隨時可以再挑戰。
- **經驗值**：過關 +10，全對（沒扣愛心）再 +5；單字卡每張 +1；錯題本答對每題 +2。
- **每日目標**：10 / 20 / 30 / 50 XP 可選，預設 20。有學習就算進連續天數。
- **錯題本**：關卡中答錯的題目自動收進來；每次練習 10 題，不扣愛心，同一題連續答對 2 次就移出。刪除筆記時一併刪除。
- **排行榜**：先取暱稱（1–12 字）和頭像底色才會加入，不顯示 Google 名稱和 Email。分「本週」（週一 00:00 台灣時間重新計算）和「累積」。
- **骨頭**：第一次過關 +3（全對再 +2）、重玩 +1、錯題本練完一輪 +1、達成每日目標 +5、每個徽章 +10～100。
- **商店**：連勝保護 20（最多 2 個，漏掉一天自動用掉）、愛心補充 15（最多 3 個，愛心用完時補滿繼續）、雙倍經驗卡 25（15 分鐘）、巴福柔服裝 30～120（帽子和配件各穿一件，排行榜頭像也會顯示）。
- **徽章**：15 個，例如第一關、完美過關、單元完成、連續 3/7/30 天、累積 XP、百張單字卡、錯題剋星、筆記收藏家。
- **限制**：經驗值和骨頭由網頁直接寫入自己的資料，懂程式的成員可以改自己的分數；家人／學生使用可以接受，若要防作弊需改由 Cloud Functions 計分。

## 4. 資料結構（Firestore 草案）

```
config/allowlist            { emails: [...], admins: [...], dailyLimit: 10 }
users/{uid}                 { streak, lastStudyDate, dailyGoal, xp, xpDay, xpToday,
                              xpWeekKey, xpWeek, lessons: { [noteId]: { [level]: { done, perfect, count } } },
                              bones, inventory: { streakFreeze, heartRefill }, doubleXpUntil, owned, outfit: { hat, acc },
                              nickname, avatarColor, badges: { [id]: date }, stats, freezeUsed }
leaderboard/{uid}           { nickname, avatarColor, outfit, xp, xpWeek, xpWeekKey, streak, lastStudyDate }
users/{uid}/usage/{date}    { count }
users/{uid}/notes/{noteId}  { title, images: [storagePath], createdAt, jlptLevels: [],
                              transcript, organized, grammar: [...], vocab: [...],
                              corrections: [...] }
users/{uid}/cards/{cardId}  { noteId, type: vocab|grammar, front, back, reading,
                              ease, interval, due, reps }
users/{uid}/mistakes/{qId}  { question, noteId, noteTitle, wrongCount, correctStreak, lastWrongAt }
```

Storage：`users/{uid}/notes/{noteId}/{n}.jpg`

## 5. 費用估算（2026-12 價格）

Sonnet 5.5：輸入 US$2 / 百萬 tokens、輸出 US$10 / 百萬 tokens。

| 項目 | 估計 |
|---|---|
| 每張照片 tokens | 輸入約 4,000（圖片約 2,500 + 指示約 1,500）、輸出約 5,000 |
| 每張照片費用 | 約 US$0.06（≈ NT$2） |
| 每月 450 張（5 人 × 每天 3 張） | 約 US$26 |
| 上限情境（5 人 × 每天 10 張 × 30 天） | 約 US$90 |
| Firebase | 家庭規模預期 US$0（Functions、Firestore、Storage 均在免費額度內） |

以上為估算，實際依照片大小與筆記內容長短浮動。上線後可從 Anthropic Console 查實際用量。

## 6. 開發階段

1. **MVP**（已完成）：Google 登入＋白名單、拍照上傳（多張）、AI 分析、筆記列表/詳情、JLPT 篩選。
2. **複習**：單字卡間隔重複、每日複習清單（已完成）。
3. **遊戲化（巴福柔）第一批**（已完成）：學習路線、關卡（單字／文法／綜合測驗）、愛心、經驗值與每日目標、錯題本。
4. **遊戲化第二批**（已完成）：排行榜（自訂暱稱＋頭像）、成就徽章、骨頭商店（連勝保護、巴福柔服裝、愛心補充、雙倍經驗）。
5. **完善**：繁中/日文介面切換、管理員頁（白名單、每日上限）、全文搜尋、編輯筆記。

## 7. 需要你準備的東西

- [ ] 一個 Firebase 專案（新建或沿用既有），並升級 Blaze 方案、設預算提醒
- [ ] 在 Firebase Auth 啟用 Google 登入，並把 `afroisgood.github.io` 加入授權網域
- [ ] Anthropic API 金鑰（console.anthropic.com），用 `firebase functions:secrets:set ANTHROPIC_API_KEY` 存入，**不要貼在聊天或程式碼裡**
- [ ] 管理員 Gmail 與白名單成員名單
- [ ] GitHub Pages 開啟（Settings → Pages）
