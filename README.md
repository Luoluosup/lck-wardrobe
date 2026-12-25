# LCK 同款衣櫃

LCK 選手日常穿搭的同款網站。資料都在 Notion「同款資料庫」，這個儲存庫只負責把它變成網頁。

## 怎麼更新

- **自動**：每天台灣時間 03:00，GitHub Actions 會到 Notion 抓最新資料和圖片，重建網站。
- **立即更新**：到 Actions →「更新衣櫃網站」→ Run workflow。
- 只有狀態是「已完成」的項目會上網站；「待審核」「待查找」和沒填狀態的都不會。把狀態改成「已完成」，下次更新就會出現。
- 購買連結不會放上網站。

## 檔案

- `site/`：網頁本身（index.html、style.css、app.js）
- `site/og.jpg`：分享連結時的預覽圖
- `tools/notion_sync.py`：從 Notion API 抓資料、下載圖片、產生 `data.json` 和 `img/`
- `tools/build.py`：大廳顯示哪些選手、順序（`LOBBY_ROWS`），以及從 Notion 匯出檔重建的備用方式
- `extra/<名稱>/`：Notion 頁面裡沒有、手動補的圖片（`item-1.jpg` 單品圖、`src-1.jpg` 來源圖）

## 需要的設定

- Repository secret `NOTION_TOKEN`：Notion 整合的金鑰，整合要先加到「同款資料庫」的連線裡。
- Settings → Pages → Source 選 **GitHub Actions**。
