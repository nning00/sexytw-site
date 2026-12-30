# sexytw.cc

獨立新網站的前台、後台、Cloudflare Worker 部署設定與人物資料同步程式。

## 結構

- `app/`：網站前台、後台與 API
- `components/`：共用版面及後台表單
- `lib/`：Supabase、SEO、圖片與同步共用邏輯
- `scripts/edc-profile-sync.mjs`：公開資料同步程式
- `.github/workflows/profile-sync.yml`：僅保留手動入口；六小時 Cron 已停止。不要為了驗證網站觸發同步。
- `.github/workflows/controlled-release.yml`：受控發布 Cloudflare Worker，原 deploy-worker 工作已鎖定。
- `wrangler.jsonc`：獨立 Cloudflare Worker 設定

### 公開目錄核對

文章、分類、地區或服務上下架後，執行 `node scripts/audit-sitemap.mjs --compare-core`。只讀取本站兩份 Sitemap，不重送搜尋引擎。
主檔每次以資料庫版本確認可見性；核心檔是部署時的靜態快照，不含人物、隱私權和條款頁。
若 `stale`（核心已過期）、`missing`（核心遺漏）非零或查核失敗，先比對已公開且指向自身 canonical 的正式網址，再維護 `worker/sitemap-core.xml` 並依受控流程發布。不要從未驗證的清單自動覆寫。

## 本機建置

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm build
```

## 環境設定

公開設定請參考 `.env.example`。以下資料必須使用 Cloudflare Secrets 與 GitHub Actions Secrets，禁止寫進原始碼：

- `SUPABASE_SERVICE_ROLE_KEY`
- `PROFILE_SYNC_SECRET`
- `INDEXNOW_KEY`

正式網域為 `https://sexytw.cc`。使用獨立東京 Supabase 專案 `lsxrpubpbnshlqnnddgu`，不得設定原站資料庫或同步密鑰。
