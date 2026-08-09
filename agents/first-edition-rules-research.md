# 《Betrayal at House on the Hill》初版規則研究筆記

更新日期：2026-08-09  
用途：私人 LAN 原型的規則與資料建模參考，不是正式規則書重製。

## 研究結論摘要

- 以 2004 年初版為基準；第二版、第三版與 Widow's Walk 擴充內容不納入第一版 MVP。
- 遊戲分為 Haunt 前的探索階段與 Haunt 後的陣營／目標階段。
- 房屋由入口大廳開始，探索未配置的門時，依樓層牌堆抽取並放置房間牌；房間的門必須合法連接。
- 房間牌上的 Event、Item、Omen 圖示會導向對應牌堆；事件通常立即結算，物品／預兆通常由玩家保留並依牌面規則使用。
- 每次抽取預兆後進行 Haunt Roll；初版核心骰子為每顆顯示 0、1、2 點的特殊骰子。
- Haunt 觸發後，由 Haunt Table 依「觸發預兆 + 觸發房間」決定劇本；叛徒身份、叛徒目標與雙方秘密規則必須分開傳送。
- 初版有 12 名調查員、4 個主要屬性：Speed、Might、Sanity、Knowledge。角色初始值、軌道與能力須依初版角色卡保存。

## 與本專案已確認需求的對應

| 項目 | 初版規則依據 | 原型設計含義 |
|---|---|---|
| 玩家數 | 3–6 人 | 伺服器建立房間時先設定目標人數 |
| 房屋 | 固定房間牌組、按樓層抽取、隨機放置 | 伺服器保存房間節點、樓層、門方向與已探索狀態 |
| 回合 | 由當前角色依 Speed 移動並處理探索效果 | 伺服器鎖定 active player 與合法 action |
| 骰子 | 特殊骰子 0/1/2 | 客戶端只收到結果，亂數與判定在伺服器 |
| 屬性 | Speed、Might、Sanity、Knowledge | 屬性公開，除非特定卡牌／Haunt 規則要求保密 |
| 卡牌 | Event、Item、Omen 三個牌堆 | 公開卡牌放在公共資訊區；規則要求秘密的卡牌只給適用玩家 |
| Haunt | 預兆與房間組合決定劇本 | 伺服器保存秘密劇本狀態，按玩家權限過濾資料 |
| 斷線 | 初版桌遊沒有網路斷線概念 | 大廳保留角色 5 分鐘；遊戲中任一玩家斷線立即暫停 |

## 初版核心規則（摘要）

### 建置與探索

1. 將 Entrance Hall 作為起始區域；入口、Foyer、Grand Staircase 是起始結構中的不同房間。
2. 玩家在房屋內依回合順序移動。移動力主要由角色目前 Speed 決定。
3. 玩家從已探索房間的未探索門進入時，伺服器從符合樓層條件的牌堆抽取房間牌，旋轉至合法連接方向後放置。
4. 新房間第一次被發現時，依圖示抽取 Event、Item 或 Omen 卡並處理；進入已存在房間不重複觸發該房間的發現效果。
5. 某些房間具特殊跨樓層連接、轉移、屬性調整或一次性效果，不能只用一般相鄰節點規則取代。

### 卡牌

- Event：抽到後依卡牌指示立即處理，通常處理完成後回到事件牌堆底部。
- Item：放入玩家物品區，依牌面使用；可在規則允許時交易、丟棄或使用。
- Omen：通常也是持有中的物件／預兆，但每次抽取都會觸發 Haunt Roll；個別卡牌規則可能改變其持有或使用方式。
- 第一版 MVP 不必一次完成完整牌組，但所選 Haunt 需要的牌與互動必須完整支援。

### Haunt

每次抽到 Omen 後，伺服器執行一次 Haunt Roll。研究資料普遍描述為擲 6 顆 0/1/2 骰，將總和與當局已抽出的 Omen 數量比較；初版實作仍應以官方初版規則書與其勘誤為最後裁決。

Haunt 觸發後：

1. 以觸發的 Omen 與觸發房間查 Haunt Table。
2. 依該 Haunt 的 Traitor Tableau／指定條件決定叛徒。
3. 叛徒只取得自己的秘密目標與規則。
4. 倖存者只取得自己的目標與規則。
5. 伺服器公開 Haunt 已觸發與遊戲階段變更，但不公開不該看到的內容。

## 初版資料清單（建模起點）

### 調查員

初版角色名單為 12 名，對應 6 個顏色／棋子組合：

- Darrin “Flash” Williams
- Ox Bellows
- Belladina Zostra
- Vivian Lopez
- Peter Akimoto
- Brandon Jaspers
- Zoe Ingstrom
- Missy Dubourde
- Reginald Rhinehardt
- Josiah Longfellow
- Heather Granville
- Jenny LeClerc

每名角色需要保存：角色名稱、顏色／識別色、初始四屬性、各屬性的軌道值、角色卡特殊能力，以及初版角色卡所標示的其他限制。

### 房間

- 需要至少分為 Ground、Upper、Basement 三個樓層牌堆。
- 每張房間需要保存：唯一 ID、名稱、可放置樓層、門方向、卡牌圖示、特殊規則、跨樓層／特殊連接。
- 初版盒裝資料常見的盤點為 44 張房間牌，另有 Entrance Hall 起始牌；不同資料來源可能把起始結構或重印版本的牌數算入方式不同，實作前需用同一份初版清單核對。

### 卡牌

- 三個牌堆：Event、Item、Omen。
- 需要保存：卡牌 ID、名稱、類型、公開摘要、完整規則資料、是否持有、是否可交易、是否需要私密顯示、結算所需輸入與結果。
- 初版整體卡牌常見盤點約為 80 張；來源對各牌堆數量有差異，第一版不應直接以網路摘要當作最終數字。

### Haunt

- 初版包含 50 個 Haunt 劇本。
- 每個劇本至少需要：觸發索引、叛徒判定、叛徒私密規則、倖存者私密規則、公開設定、回合規則、勝利條件、結束條件與需要的 token／怪物／卡牌。
- MVP 只實作一個初版官方 Haunt，但資料模型應保留未來加入其他 Haunt 的擴充點。

## 遊戲狀態應保存的規則資料

- 房間設定：目標玩家數、玩家連線、玩家編號、重連 Token、角色隊列、角色分配、5 分鐘大廳替補期限。
- 地圖：所有已放置房間、樓層、座標／節點連接、門方向、已觸發的房間發現效果。
- 玩家：角色、位置、四屬性、物品／預兆、狀態、目前是否斷線。
- 牌堆：Event／Item／Omen 的洗牌結果、目前位置、已抽牌、事件回牌底規則。
- 回合：隨機產生且固定至遊戲結束的回合順序、目前玩家、剩餘移動力、目前 action／resolution、待玩家確認的互動。
- Haunt：是否觸發、觸發 Omen、觸發房間、Haunt ID、叛徒玩家 ID、秘密資料權限、怪物與特殊 token。
- 暫停：暫停原因（斷線／伺服器控制台）、所有玩家連線狀態、是否允許自動恢復。

## 目前應避免的錯誤假設

1. 不要把第二版或第三版的房間、卡牌、角色資料混入初版。
2. 不要把完整卡牌文字、官方劇本全文或規則書全文直接放入專案；後續應使用合法取得的資料、簡短規則摘要與自有結構化欄位。
3. 不要以一般六面骰取代 0/1/2 特殊骰，除非明確記錄為原型簡化。
4. 不要把角色屬性一律視為秘密；目前需求是公開，除非規則另有約束。
5. 不要在遊戲開始後允許新玩家取代角色；遊戲中的斷線會立即造成全局暫停，原玩家重新連線後才能繼續。

## 待核對資料

以下資料在網路來源間有版本、重印或敘述差異，實作前需以可確認的初版規則書／勘誤及專案採用的初版資料表做最後核對：

- 12 名角色的完整初始屬性軌道與特殊能力。
- 44 張房間牌的完整名稱、樓層、門方向與特殊效果。
- Event、Item、Omen 三個牌堆的精確卡牌清單與 MVP 子集。
- 初版 Haunt Table 與指定官方 Haunt 的正式編號、叛徒判定及勝利條件。
- 初版官方勘誤對房間放置、Haunt Roll、戰鬥與卡牌互動的修正。

## 本輪規則核對：探索房間後的移動

初版／第二版脈絡的規則摘要指出：玩家進入未探索門、放置合法房間後，若該房間需要抽 Event、Item 或 Omen 卡，抽卡會使玩家停止本回合剩餘移動；卡牌與房間效果必須先結算，玩家仍可依規則執行該回合的其他 action。這與第三版「發現新房間即整個回合結束」的明確改動不同，因此 MVP 不應直接套用第三版的結束回合規則。

對原型的採用原則：伺服器先完成房間放置，再依房間圖示抽牌與結算；若有抽牌，鎖定剩餘移動，但是否仍能執行其他 action 由初版規則／該卡牌決定。

## 來源

1. [規則書 PDF 鏡像（文件名含 Rulebook I）](https://www.sutherlandshire.nsw.gov.au/__data/assets/pdf_file/0024/77910/Betrayal-at-House-on-the-Hill-rulebook-compressed.pdf) — 可查閱房間與卡牌流程，但搜尋結果明確顯示包含第三版「重要變更」，不可直接視為初版權威來源。
2. [Hasbro／Avalon Hill 官方說明書 PDF](https://www.hasbro.com/common/documents/60D52426B94D40B98A9E78EE4DD8BF94/38E7C8028AA2455CBE6D25E68FF9C18E.pdf) — 官方規則與元件交叉參考；需注意文件版本標示。
3. [BoardGame StackExchange：抽卡後是否停止移動](https://boardgames.stackexchange.com/questions/34070/does-drawing-a-card-still-end-your-movement-after-the-haunt-has-begun) — 引用規則書中的移動原則，非官方來源。
4. [RPGnet 初版時期規則評論](https://www.rpg.net/reviews/archive/10/10991.phtml) — 初版探索、抽卡與停止移動的交叉參考，非官方來源。
5. [The RuleBook：Betrayal at House on the Hill rules overview](https://therulebook.com/board-games/betrayal-at-house-on-the-hill/) — 規則摘要與元件數量交叉參考，非官方來源。
6. [Betrayal at House on the Hill Characters category](https://betrayalathoth.fandom.com/wiki/Category%3ACharacters) — 角色名稱與顏色／棋子配對交叉參考，非官方來源。
7. [Betrayal at House on the Hill Rooms](https://betrayalathoth.fandom.com/wiki/Rooms) — 房間資料索引交叉參考；頁面混合不同版本，不能直接當作初版資料表。
8. [Wikipedia：Betrayal at House on the Hill](https://en.wikipedia.org/wiki/Betrayal_at_House_on_the_Hill) — 版本年份與整體遊戲流程背景交叉參考，非規則權威來源。

## 研究限制

目前網路可公開取得的資料混合了初版、第二版與第三版，且完整角色軌道、卡牌內容與 Haunt 文字通常不是可靠的官方結構化資料。這份筆記先固定規則邊界與資料模型方向；在開始實作前，應先建立一份版本標記明確的初版資料表，逐項通過規則核對。

## MVP Haunt 候選推薦

目前推薦初版 Haunt #1「The Mummy Walks」作為第一個可玩劇本候選。原因是：觸發條件集中在單一 Omen 與少數房間；核心目標容易轉成伺服器狀態（Mummy、Girl、Sarcophagus、Book、Knowledge Roll tokens）；特殊元件數量相對有限；同時仍涵蓋叛徒、怪物移動、特殊戰鬥、私密目標與雙方不同勝利條件。

候選限制：公開網路資料常把初版與第二版條目混合，正式實作前仍需以初版勘誤確認 Haunt #1 的觸發房間、角色／叛徒判定、怪物屬性、必要卡牌與勝利條件。推薦是架構評估結果，不代表已複製官方劇本全文。
