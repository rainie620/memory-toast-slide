# Memory Toast Slide

記憶吐司製作過程的分享簡報（10 頁）。靜態 HTML 投影片，1920 × 1080。

## 結構

```
.
├── index.html        # 主投影片
├── working.css       # 投影片頁面樣式
├── harness.css       # 共用元件樣式
├── deck-stage.js     # 投影片引擎
├── deck-ui.js        # 選單 / 抽屜 / PDF 匯出
├── deck-ui.css       # 選單 / 抽屜樣式
└── assets/           # 螢幕截圖與 logo
```

## 操作

- 鍵盤 `←` / `→` 翻頁
- `M` 開啟側邊選單
- `P` 匯出 PDF
- `D` 畫筆工具

## 字型

- **標題與內文**：Chiron GoRound TC（Google Fonts）
- **英文 tag / 數字**：JetBrains Mono / Inter

## 部署

純靜態頁，可直接部署到 Vercel、Netlify、GitHub Pages。
