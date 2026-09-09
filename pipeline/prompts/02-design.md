# 02 · 编剧 → 可玩 IR（本轮只输出第 1–2 节）

把 story bible + 原文转成引擎可跑的 `content/game/ch12.json`。

## 输入

- 原文：`novels/calling-you.txt`
- Bible：`content/bible/story-bible.json`
- Schema：`pipeline/schemas/game-ir.schema.json`

## 输出

`content/game/ch12.json`

`playable_sections` 必须是 `[1, 2]`。

## 本轮要覆盖的主线

1. 教室孤独 → 图书馆想象白色手机 → 房间里把手机想清楚（巴格达咖啡屋铃声、液晶钟）
2. 一月早晨找手机、母亲、「虚构的钟」与墙上的钟同时指向 8:12
3. 巴士上别人的手机 → 脑内手机响起 *Calling You*
4. 接听真也 → 吓得挂断 → 下车后再接通，走路回家
5. 家里怀疑对方是幻想 → 乱拨号打不通 117 → 接通由美，听规则与时差
6. 真也再打来，约 1 小时时差 → 便利店用《少年星期天》互证
7. 节末停在「开始频繁通话 / 期待来电」，**不赴约、不车祸、不揭由美身份**

## 软分支（foldback）

- **Bad Ending（必须有）**：巴士上永远不接脑内来电 → `endings.refuse_call`
- 挂断后再接通 / 追问是不是幻觉：多两句后折回主线
- 便利店拒绝互证：短犹豫后仍折回主线（本轮不要第二个 Bad Ending）

## 地点（本轮）

`classroom` / `library` / `ryoko_room` / `bus` / `home_living` / `convenience_store`

房间晚间与早晨可用同一 scene + flags，或拆两个 scene id，但 `location` 都指向 bible 里的房间。

## 事件类型

只用 schema 里的：`narration` `dialogue` `choice` `set_flag` `goto` `ending` `phone_ring` `phone_talk` `phone_hang` `checkpoint` `objective`

- 脑内通话一律 `phone_*`，不要写成普通 `dialogue` 冒充电话。
- 对白尽量带 `source_id`，且必须指向 bible 已有 excerpt。
- `speaker` / `from` 必须是 bible 角色 id，或 `narrator`。
- 推进用 hotspot 的 `requireFlags` / `hideIfFlags` / `once` / `to`。
- 关键节点写 `checkpoint`（至少：第二次接通真也之后、由美讲完规则之后）。

## 硬约束

- **禁止剧透由美 = 未来凉子**（IR 正文、选项、ending 文本都不许写）。
- **禁止**第 3–5 节可玩内容：机场、车祸、医院时间悖论、445、垃圾站录音机、数年后代接。
- 不写平行长线。不写战斗、背包、数值。
- 主线骨架按原作，不要新增改变结局的人物。
- 坐标 `x` `y` 用 0–1。玩家默认出生在场景下部。

## 完成后

运行 `npm run validate`。通过后再交给引擎试玩。
