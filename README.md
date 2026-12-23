# 巴福柔日語線 JPlearningBuffalo

拍下日文學習筆記，AI（Claude）自動辨識、整理、分析文法與單字，並產生練習題。
使用 Google 帳號登入，只有白名單成員可以使用。

- 需求規格：[docs/SPEC.md](docs/SPEC.md)
- 上線設定步驟：[docs/SETUP.md](docs/SETUP.md)

## 目前功能

- Google 登入＋白名單
- 一篇筆記可以有照片、文字或兩者都有：照片拍照或從相簿上傳（最多 6 張，上傳前自動縮圖，HEIC 會先轉成 JPEG），文字最多 8000 字。照片每張算 1 張額度；只有文字算 1 張，跟照片一起送出的文字不另外計算
- AI 分析：整理筆記、文法解說、單字表（假名注音）、錯誤訂正、原文、練習題
- 筆記列表、JLPT 等級篩選、搜尋
- 每人每日分析張數上限
- 單字卡複習：分析完的單字與文法自動變成單字卡，依記憶曲線（間隔重複）安排複習
- 單字卡管理：搜尋、篩選、暫停或刪除卡片
- 學習路線（吉祥物巴福柔）：每篇筆記是一個單元，分單字、文法、綜合測驗三關，題目直接用分析結果產生
- 每關 3 顆愛心、經驗值、每日目標、連續天數
- 錯題本：闖關答錯的題目自動收錄，連續答對 2 次就移出
- 排行榜（自訂暱稱＋頭像，每週重新計算）、15 個徽章
- 骨頭商店：連勝保護、愛心補充、雙倍經驗卡、巴福柔服裝

## 架構

| 部分 | 技術 | 位置 |
|---|---|---|
| 網頁 | React + Vite，部署到 GitHub Pages | `web/` |
| 登入、資料、照片 | Firebase Auth / Firestore / Storage | `firestore.rules`、`storage.rules` |
| AI 分析 | Cloud Functions 呼叫 Claude API（Sonnet 5.5） | `functions/` |

分析流程：網頁上傳照片並存入打字的文字（`source` 為 `photo`、`text` 或 `mixed`）→ 筆記狀態設為 `queued` → Cloud Function 檢查白名單與每日上限 → 呼叫 Claude → 結果寫回筆記。
Claude API 金鑰只存在 Firebase 的 Secret Manager，不會出現在網頁。

## 開發

```bash
npm --prefix functions test
```

```bash
npm --prefix web test
```

```bash
npm --prefix web run build
```

用模擬器在本機跑完整流程：見 [docs/SETUP.md](docs/SETUP.md#本機開發選用)。
