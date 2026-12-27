# 雲航脈衝｜浮島航線

原生 WebGL 橫向射擊遊戲。畫面由 WebGL 三角形與原創程式繪製素材組成，音效使用 Web Audio 合成。無外部素材、框架或安裝需求。

## 操作

- WASD / 方向鍵移動
- Space / J / Z 射擊，長按後放開發動蓄力
- L / Shift / C 使用 EMP
- P / Esc 暫停及繼續
- 觸控裝置可使用畫面方向鍵與射擊、EMP 按鈕

擊破敵機取得水晶，射擊水晶換色。連續拾取同色水晶提升武器等級。紅色散射、藍色貫穿、黃色追蹤。維修包恢復裝甲。航行至終點擊敗浮空要塞。

## 本機執行

在此目錄執行 `python3 -m http.server 8000`，然後開啟 http://localhost:8000/。瀏覽器優先使用 WebGL，無法建立 WebGL 畫布時自動切換 Canvas 2D 相容模式。

## 素材來源

所有飛行器、浮島、水晶、背景與粒子為 render.js 原創程序繪製。音效由 game.js 的 Web Audio 振盪器產生。玩法參考 https://zycayang.github.io/CloudRaiders/ ，程式與圖形獨立製作。
