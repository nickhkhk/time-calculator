# 時間計算機（網頁版）

**網址：https://nickhkhk.github.io/time-calculator/**（GitHub Pages，`gh-pages` branch）
團隊共用嘅伺服器仍然喺 Netlify（`https://hk-time-calculator.netlify.app/api/team`，只准 GitHub 同 Netlify 網址呼叫）。
更新網站：將 `public/` 入面嘅檔案放入 `gh-pages` branch 再 push；伺服器有改先要 `netlify deploy --prod`。

iPhone 同 Android 都用得嘅網頁 App，iOS 風格（跟系統淺色／深色）。可以加到主畫面當 App 用。

## 功能
- **入超時紀錄**（開 App 第一頁）：睇到三個結餘（累積、有錢累積、訓練），揀一項 → 用數字鍵入時間或分鐘 → 按「加入」「扣鐘」或「放假」。日期預設今日，可以揀其他日子。
- **計算機**：加減乘除，有計算步驟。
- **時間計算**：`0830 + 1時20分` → 09:50；`0950 − 0830` → 1小時20分鐘。
- **睇超時紀錄**：50 日一個循環，顯示年份（例如 第 2 循環 · 2026/11/22 – 2027/1/10），按年份分組；可以「加入下一個循環」預先入未來日子。每日紀錄、四個結餘卡（累積、有錢累積、訓練、假期）。
- **設定**：年初（期初）結餘、循環起點、一日幾多小時、預先開幾多個未來循環；儲存與同步；匯入／匯出；外觀；PIN 鎖。

結轉規則：累積、訓練、假期結轉到下個循環；有錢累積每個循環完結清零。

## 團隊共用工作進度
設定 › 團隊共用工作進度：入團隊碼（最少 6 個字）同你嘅名 → 加入。入同一個碼嘅同事睇同改同一份「工作進度」同「工作進度（附加）」，每項會記低邊個幾時改。超時記錄唔共用。
伺服器：`netlify/functions/team.mts`（Netlify Function），資料存 Netlify Blobs（store `dsoa-teams`，key 係團隊碼嘅 SHA-256，唔存團隊碼原文）。同時有人改都唔會蓋走對方（有版本檢查）。只喺 Netlify 網址用得。

## 儲存
| 方式 | 點用 |
|---|---|
| 呢部機 | 自動。每次改動即刻存喺瀏覽器，並保留最多 12 個舊版本（設定 › 還原之前嘅版本）。 |
| Google Drive | 設定 › Google Drive › 登入自己嘅 Google 帳戶。資料存喺佢自己 Google Drive 嘅「時間計算機-超時記錄.json」，改動後自動上載；開 App 時自動攞最新。 |
| 手機／電腦檔案 | 設定 › 匯出（JSON 備份或 Excel CSV）。iPhone 揀「儲存到檔案」；Android 存去「下載」。設定 › 由檔案匯入 可以攞返。 |

兩部機用同一個 Google 帳戶就會同步；兩邊都改過又未同步，App 會問用邊個版本（另一個會留低做備份）。

## 第一次設定 Google 儲存（只做一次）
Google 要知道邊個網址可以用你嘅 App，所以要建立一個免費「用戶端 ID」：
1. 電腦開 https://console.cloud.google.com ，建立新專案。
2. API 和服務 › 程式庫 → 啟用 **Google Drive API**。
3. OAuth 同意畫面：揀「外部」，填 App 名同電郵；範圍加 `https://www.googleapis.com/auth/drive.file`；然後**發布應用程式**（呢個範圍屬非敏感，唔使 Google 審批）。
4. 憑證 › 建立憑證 › OAuth 用戶端 ID → 類型揀「網頁應用程式」。
   - 已授權的 JavaScript 來源：`https://nickhkhk.github.io`
   - 已授權的重新導向 URI：`https://nickhkhk.github.io/time-calculator/`（要同 App 網址一模一樣，包括最後個 `/`）
5. 將「用戶端 ID」貼入 `src/app.html` 頂部嘅 `GOOGLE_CLIENT_ID = ""`，再行 `python3 build.py`。
   （試用時亦可以直接貼喺 App 嘅 設定 › Google 設定（進階）。）

注意：直接開 `index.html` 檔案、或者喺 claude.ai 預覽入面，Google 登入用唔到；要用網址（GitHub Pages）開。

## 檔案結構
- `public/`：網站（`index.html`、`privacy.html`、圖示、manifest）
- `netlify/functions/team.mts`：團隊共用 API（`/api/team`）
- `netlify.toml`、`package.json`：Netlify 設定同依賴（`@netlify/blobs`、`@netlify/functions`）
- 發佈：喺呢個資料夾 `netlify deploy --prod`

## 檔案
（GitHub 只放網站檔案；`src/app.html`、`build.py` 同模組喺 Mac 嘅 `claude project/TimeCalculatorWeb` 同 `claude project/Modules`。）
- `index.html`：成個 App（由 `build.py` 砌出嚟，唔好直接改）
- `src/app.html`：App 本身嘅程式碼（改呢個）
- `build.py`：將 `src/app.html` 同 `../Modules` 入面三個網頁模組砌成 `index.html`
- `privacy.html`：私隱政策（Google 登入俾公眾用時要填）
- `netlify.toml`：Netlify 設定（唔使 build）
- `manifest.webmanifest`、`icon-192.png`、`icon-512.png`、`apple-touch-icon.png`：加到主畫面用嘅名同圖示

用到嘅模組：IOSWebUIKit（iOS 介面）、WebBackupKit（本機儲存／匯入匯出）、GoogleDriveSyncKit（Google Drive）。

## PIN
預設關閉，喺設定開。密碼 24624046，寫喺原始碼，只擋普通人，唔係真保安。

## 放上網（Netlify，全世界用得）
GitHub repo `nickhkhk/time-calculator` 已經有齊要嘅檔案（包括 `netlify.toml`、`privacy.html`）。第一次：
1. 去 https://app.netlify.com ，用 GitHub 登入。
2. Add new project → Import an existing project → GitHub → 揀 `time-calculator`。
3. Build command 留空，Publish directory 填 `.`（`netlify.toml` 已經設定好）→ Deploy。
4. Project configuration → Change project name，例如 `hk-time-calculator` → 網址變 `https://hk-time-calculator.netlify.app`。
之後每次推上 GitHub，Netlify 會自動更新。

用 Netlify 網址做 Google 儲存：喺 Google Cloud 嘅用戶端 ID 加：
- 已授權的 JavaScript 來源：`https://你個名.netlify.app`
- 已授權的重新導向 URI：`https://你個名.netlify.app/`
- OAuth 同意畫面：首頁 `https://你個名.netlify.app/`、私隱政策 `https://你個名.netlify.app/privacy.html`，然後「發布應用程式」。

GitHub Pages（Settings → Pages → Branch `main` / root）亦可以同時用，兩個網址都要喺 Google Cloud 登記。
