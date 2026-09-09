# novels/

把要改编的原文放在这里。当前 POC 使用：

- `calling-you.txt` — 乙一《只有你听到——calling you》

流水线：

1. 按 `pipeline/prompts/01-analyze.md` 从全文写出 `content/bible/story-bible.json`
2. 按 `pipeline/prompts/02-design.md` 写出第 1–2 节 `content/game/ch12.json`
3. `npm run validate`
4. `npm run dev`
