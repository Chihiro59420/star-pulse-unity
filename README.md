# 雲航脈衝｜原生 WebGL 版本

[遊戲入口](https://chihiro59420.github.io/star-pulse-unity/) · [WebGL 原始碼](docs/README.md)

此版本使用原生 WebGL，無需 Unity 授權。下方保留原 Unity 原型說明。

# Star Pulse｜雲端奇兵：星辰脈衝

以 Unity 6 製作的橫向射擊原型。原創程式繪製的飛行器、浮島與音效皆在本機生成，無需第三方素材。

## 玩法

選擇單人或雙人與一種整備模組，穿越雲海並擊敗浮空要塞。擊破敵機取得水晶，射擊水晶可循環變色。連續拾取同色水晶提升武器等級，換色時重設等級。紅色為扇形連射，藍色可貫穿護盾與敵人，黃色會追蹤敵機。長按射擊後放開可施放蓄力攻擊。EMP 可清除敵方彈幕並傷害敵機。重型運輸艇掉落維修包。

| 操作 | 單人／1P | 2P |
| --- | --- | --- |
| 移動 | WASD，單人也可用方向鍵 | 方向鍵 |
| 射擊／蓄力 | Space 或 J，單人也可用 Z | Z |
| EMP | L、左 Shift，單人也可用 C | C |
| 暫停 | P 或 Esc | P 或 Esc |

## 使用 Unity

1. 使用 Unity Hub 開啟此資料夾，建議 Unity 6000.0.40f1。
2. 首次匯入時會建立 Assets/Scenes/Flight.unity。開啟該場景後按 Play。
3. 安裝對應版本的 WebGL Build Support 模組。
4. 從 Star Pulse > Build WebGL 建置至 Build/WebGL。
5. 將 Build/WebGL 內所有檔案放到靜態網站根目錄。以 HTTP 伺服器開啟 index.html，避免直接以 file:// 開啟。

## GitHub Pages

此儲存庫附有手動執行的 WebGL 工作流程。先在 Settings > Pages 將來源設為 GitHub Actions。依 GameCI 的 Unity 授權說明，在儲存庫 Actions secrets 設定 UNITY_LICENSE（授權檔內容）、UNITY_EMAIL 與 UNITY_PASSWORD，再於 Actions 執行 Build and deploy WebGL。請勿將授權或密碼寫入程式庫。若無法使用 GameCI 授權，改由本機已啟用的 Unity Editor 建置並部署。

成功部署後，以 Actions 的 deploy 工作顯示網址為準。預期專案頁面為 https://chihiro59420.github.io/star-pulse-unity/ 。

## 開發範圍

本作為單關原型，包含選單、整備、雙人本機操作、敵機波次、護盾、三色武器、蓄力、EMP、補給、Boss、暫停與結算。美術及音效由程式產生。WebGL 建置及瀏覽器實測須以實際 Unity 建置結果為準。
