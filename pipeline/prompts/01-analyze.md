# 01 · 小说分析 → Story Bible

把整部原文解析成 `content/bible/story-bible.json`。本步**读全文**（含第 3–5 节），但游戏里的剧透由下一设计步控制。

## 输入

- 原文：`novels/calling-you.txt`（与仓库根目录 `CALLING_YOU.txt` 相同）
- Schema：`pipeline/schemas/story-bible.schema.json`

## 输出

单一文件：`content/bible/story-bible.json`

## 必填内容

- `characters`：至少 凉子 `ryoko`、野崎真也 `shinya`、由美 `yumi`、母亲 `mother`
  - `player` 必须是 `ryoko`
  - 由美必须 `spoiler: true`，关系写明她是未来的凉子（只存在于 bible，供设计步参考）
- `locations`：教室、图书馆、凉子房间、巴士、家中客厅/被炉、便利店；后文地点也要收录（机场巴士站、医院废弃走廊、雪中垃圾站），并给 `palette`（floor / wall / accent 十六进制色）
- `items`：白色脑内手机、宣传单、手表、少年星期天、龙猫钥匙扣、淡紫色外套、录音机、密码锁 445
- `timeline`：按原作 5 节各写若干 beat
- `phone_rules`：默念才传到对方；旁人听不见；号码隐藏；打不通现实 117/报警；可能有时差
- `secrets`：由美 = 未来凉子，`reveal_section: 5`
- `source_excerpts`：为后续 IR 的 `source_id` 准备原文片段。第 1–2 节尽量摘全可引用句；第 3–5 节可少摘，但不要编造原文

## 硬约束

- 不要改写人物动机或结局。
- 不要把由美写成「另一个无关的大学生」——bible 必须记录真相。
- 摘录 `text` 必须来自原文，允许轻微标点整理，禁止扩写。
- 色板偏冬天、冷清、绘本插画风，不要鲜艳赛博风。
