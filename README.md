# 月白花徑 · Sakura Sprint

[開始遊戲](https://sion-rgb.github.io/sakura-sprint/) · [對照舊版人物](https://sion-rgb.github.io/sakura-sprint/?detail=classic) · [月白結設定圖](dist/yui-setting.png)

陪月白結沿月下櫻花河道奔跑，換線、跳過障礙、收集音符。在首頁選「細看月白結」可拖曳旋轉角色、切換臉部特寫或示範跑步。

新版保留原有 GLB、固定 UV、眼形與嘴線，載入後局部修順面頰與下巴。琴盒跟隨肩背，黑貓吊在側扣，袖帶、手腕與長髮會跟隨步伐擺動。遊戲與角色檢視共用同一套骨架，跑道遠鏡使用較少的三角面。

![月下花徑中的月白結](moonrise-review/portrait.jpg)

## 本機檢視

在專案目錄執行 `python -m http.server 5173 --bind 127.0.0.1`，開啟以下頁面。

- `http://localhost:5173/dist/` 開啟遊戲和角色展示。
- `http://localhost:5173/dist/?detail=classic` 關閉新版人物修飾與動作，保留新場景。
- `http://localhost:5173/dist/?eyes=original` 關閉眼部與嘴線補層。
- `http://localhost:5173/dist/?detail=published` 對照 `f411fe1` 的角色外觀。
- `selected-review/` 與 `repair-review/` 保存歷史模型截圖和早期修復對照。

方向鍵或 A、D 換道，空白鍵或 W 起跳，P 或 Esc 暫停。手機可用觸控按鈕。右上角的音樂按鈕控制《Sunny Hillside Dash》和音效。

## 保留與修改

- 原表面 838,905 頂點、1,013,358 三角面；位置與 UV 雜湊前後一致。
- 原 GLB 兩張內嵌影像在新匯出檔內逐位元相同。
- 17 根原有骨骼及 Idle / Run / Jump。遊戲載入時另加 10 根手腕、手指、袖帶與髮束輔助骨，保留腿部配重。
- 琴盒、背帶、黑貓均為獨立附件。
- 五官細修是獨立 `yui-eye-detail.glb`，只使用原設定圖的眼睛與短嘴線像素，固定 UV，貼合原眼窩及嘴部並掛於原 Head 骨。沒有重新生成五官、替換頭部或改動原眼形網格。
- 更新夜空、櫻花、河道倒影、石板路、街燈與障礙物，沿用遊戲規則和音樂。

## 驗證與限制

`node verify-moonrise.mjs` 檢查原模型與眼部檔案雜湊、固定 UV、局部面形變動範圍、骨骼配重、手腳反向擺動、髮束動態與吊飾扣點。`node validate-selected.mjs` 檢查原始 GLB 動作和腳底高度。瀏覽器中可由首頁對照設定圖，並查看正面、近鏡、側面及跑姿。

原始 GLB 約 66.8 MB。近鏡保留完整主體，只隱藏兩塊脫離瀏海的碎片。遠鏡索引 `dist/yui-chase-3f6ff47b.idx.gz` 可用 meshoptimizer 1.0.1 和 `node build-run-index.mjs` 重建。缺少索引或瀏覽器無法解壓縮時會保留近鏡精度。

原模型的衣袖、布料與部分髮束共用連續表面。局部貼圖仍可見模糊，快速擺臂時衣帶及髮尾可能重疊。臉部神情以原設定圖為準，近鏡仍有插畫與 3D 表現上的差異。

## 可編輯來源及重建

- `models/Yui-Selected-Source.glb`：逐位元保存的歷史原模型。
- `models/Yui-Selected-Rigged.blend`：封裝貼圖、適配骨架及配件的 Blender 5.1.2 原檔。
- `dist/yui-selected.glb`：原表面加骨架與附件。
- `dist/yui-eye-detail.glb`：可獨立移除的眼睛與短嘴線補層。
- `SELECTED-BASE.md`：來源及回歸記錄。

Blender 5.1.2 背景模式依序執行 `inspect-selected.py`、`segment-selected.py`、`build-selected.py`、`study-eye-detail.py`；再用 Python 執行 `stage-selected.py` 更新資產雜湊與快取版本，最後執行 Node 驗證。來源與附件均在本分支內。來源 Blend、分區暫存及眼部研究 Blend 可重建，不納入 Git。

正式 Pages 由 main 的 GitHub Actions 發布 `dist/`。
