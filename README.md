# 分組系統

老師建立活動與組別，學生用 Google 或 Email 登入後自己選組。

- 前端：React + Vite + React Router
- 後端：Firebase（Authentication、Firestore、Hosting）
- 部署：推送到 GitHub `main` 分支 → GitHub Actions 自動編譯並部署到 GitHub Pages

> 這是一個**獨立的系統**，請建立新的 Firebase 專案，不要和其他系統共用。

---

## 功能

**登入**
- Google 登入
- Email + 密碼註冊、登入、忘記密碼
- Email 註冊後必須點驗證信才能使用

**老師（活動建立者）**
- 建立活動：名稱、說明、選組截止時間、一次產生 N 組
- 6 碼活動代碼、邀請連結、QR Code（可全螢幕投影）
- 新增、批次新增、改名、調整人數上限、刪除組別（組內有人時不能刪除）
- 即時看到各組名單與人數統計
- 手動把學生移到別組、移出活動
- 鎖定／重新開放選組
- 自動補位：把未選組的人隨機分進還有名額的組
- 匯出 CSV 名單（Excel 可以直接開，不會亂碼）
- 刪除活動

**學生**
- 掃 QR Code 或輸入代碼加入活動，第一次加入時填寫姓名和學號
- 看到各組剩餘名額與成員，自己選組
- 截止前可以換組、退出組別
- 截止或老師鎖定後只能查看

**安全性**
- 最後一個名額由 Firestore 交易處理，兩人同時搶不會超收
- Firestore 安全規則限制：只有老師能管理活動；學生只能改自己的選組，而且人數必須同步、不能超過上限、截止後不能改

---

## 一、建立 Firebase 專案

1. 到 [Firebase 主控台](https://console.firebase.google.com/) →「新增專案」，例如命名 `group-system`
2. 專案設定 →「您的應用程式」→ 新增 **網頁應用程式**（`</>` 圖示），複製 `firebaseConfig` 的值
3. **Authentication** →「開始使用」→ 登入方式：
   - 啟用 **Google**
   - 啟用 **電子郵件/密碼**
4. Authentication → 設定 →「授權網域」：預設已有 `localhost` 和 `你的專案.web.app`；如果之後綁自訂網域，要加進來
5. （選用）Authentication → 範本：可以修改驗證信、重設密碼信的寄件者名稱與內容
6. **Firestore Database** →「建立資料庫」→ 選 **正式版模式**，位置建議 `asia-east1`（台灣）

## 二、本機開發

需要 Node.js 20 以上。

```bash
npm install
cp .env.example .env.local   # 填入第一步複製的 firebaseConfig
npm run dev                  # 開啟 http://localhost:5173
```

## 三、部署安全規則

安全規則一定要部署，否則資料庫在正式版模式下會拒絕所有讀寫。

```bash
npm install -g firebase-tools
firebase login
# 把 .firebaserc 裡的 your-firebase-project-id 改成你的專案 ID
firebase deploy --only firestore:rules
```

之後每次修改 `firestore.rules` 都要重新執行這行。

## 四、部署到 GitHub Pages

不要把原始碼直接當網頁上傳，GitHub 會自動幫你編譯後再發布。

1. 把**整個專案資料夾**推到 GitHub repo（要包含 `.github` 資料夾，但 `node_modules` 和 `.env.local` 不用上傳）
2. repo → **Settings → Secrets and variables → Actions** → New repository secret，新增以下 6 個（值同 `.env.local`）：
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
3. repo → **Settings → Pages** → Build and deployment 的 Source 選 **GitHub Actions**
4. Firebase 主控台 → Authentication → 設定 → **授權網域** → 新增 `你的帳號.github.io`（不用加路徑）
5. 推送到 `main` 分支，或到 **Actions** 分頁手動執行「Deploy to GitHub Pages」，完成後網址是 `https://你的帳號.github.io/repo名稱/`

網址格式會像 `https://你的帳號.github.io/repo名稱/#/join/ABC123`（中間有 `#`），這是為了讓 GitHub Pages 能正確處理 QR Code 連結和重新整理。

---

## 資料結構（Firestore）

```
users/{uid}
  name, studentId, email, provider, createdAt
  joined/{activityId}          我參加的活動（首頁列表用）
    title, joinedAt

joinCodes/{code}                活動代碼對照表
  activityId, ownerId

activities/{activityId}
  title, description, ownerId, ownerName, joinCode,
  status ('open' | 'locked'), deadline (Timestamp | null), createdAt

  groups/{groupId}
    name, capacity, memberCount, order

  members/{uid}
    uid, name, studentId, email, groupId (null = 未選組), joinedAt, updatedAt
```

## 頁面

| 網址 | 說明 |
|---|---|
| `/login` | Google 登入、Email 登入／註冊、忘記密碼 |
| `/verify-email` | Email 驗證提示 |
| `/` | 首頁：輸入代碼加入、我建立的活動、我參加的活動 |
| `/profile` | 個人資料（姓名、學號） |
| `/new` | 建立活動 |
| `/join/:code` | 加入活動（QR Code 連到這裡） |
| `/a/:id` | 學生選組頁 |
| `/a/:id/manage` | 老師管理頁 |

## 專案結構

```
src/
  firebase.js          Firebase 初始化
  AuthContext.jsx      登入狀態、個人資料
  App.jsx              路由
  lib/db.js            所有資料庫操作（建立活動、選組交易、自動補位、匯出）
  lib/hooks.js         即時監聽活動資料
  lib/errors.js        錯誤訊息中文化
  components/          版面、登入保護、載入中
  pages/               各頁面
firestore.rules        安全規則
```
