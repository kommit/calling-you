# 02 · 编剧 → 可玩 IR

把 story bible + 原文转成引擎可跑的 `content/game/ch12.json`。

## 输入

- 原文：`novels/calling-you.txt`
- Bible：`content/bible/story-bible.json`
- Schema：`pipeline/schemas/game-ir.schema.json`

## 输出

`content/game/ch12.json`

`playable_sections` 必须是 `[1, 2, 3, 4, 5]`。

## 主线（五节都要）

1. 教室孤独 → 图书馆想象白色手机 → 房间里把手机想清楚（巴格达咖啡屋铃声、液晶钟）
2. 一月早晨找手机、母亲、「虚构的钟」与墙上的钟同时指向 8:12
3. 巴士上别人的手机 → 脑内手机响起 *Calling You*
4. 接听真也 → 吓得挂断 → 下车后再接通，走路回家
5. 家里怀疑对方是幻想 → 乱拨号打不通 117 → 接通由美，听规则与时差
6. 真也再打来，约 1 小时时差 → 便利店用《少年星期天》互证
7. 频繁通话 → 决定见面 → 实体电话（脚趾、简单方法）→ 由美说「明天要加油」
8. 机场巴士（紫衣女孩、堵车、时差）→ 下车 → 车祸，真也留下 445
9. 医院废弃走廊：对一小时前的真也说话；撒谎或坦白都折回主线
10. 龙猫钥匙扣识破谎言 → 真也仍赴死
11. 雪中垃圾站打开 445，取出录音机；质问由美的时差
12. 数年后洗碗时接听，报上假名，终章揭晓

## 软分支（foldback）

- **Bad Ending**：巴士上永远不接脑内来电 → `refuse_call`
- **Bad Ending**：医院里藏起龙猫钥匙扣、指认紫衣女孩 → `ryoko_dies`
- 挂断后再接通 / 追问幻觉 / 便利店拒绝互证 / 医院里先说会死或说出自己的衣服：多两句后折回主线
- 真结局：`true_end`

## 地点

`classroom` / `library` / `ryoko_room` / `bus` / `home_living` / `convenience_store` / `airport_stop` / `hospital` / `junkyard` / `university`

## 事件类型

只用 schema 里的：`narration` `dialogue` `choice` `set_flag` `goto` `ending` `phone_ring` `phone_talk` `phone_hang` `checkpoint` `objective`

- 脑内通话一律 `phone_*`。
- 对白尽量带 `source_id`。
- `speaker` / `from` 必须是 bible 角色 id，或 `narrator`。
- 由美 = 未来凉子：**只允许出现在终章 `future_kitchen` 与 `true_end`**。此前不得剧透。

## 完成后

运行 `npm run validate`。通过后再交给引擎试玩。
