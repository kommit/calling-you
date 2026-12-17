# 只有你听到 · Calling You

根据项目中的乙一同名短篇改编的单人互动小说，供个人体验。主页进入五章插画版，原 Phaser 走动版保留在 [prototype.html](prototype.html)。两个版本的存档相互独立。

## 游玩

在桌面浏览器中打开构建产物 `dist/只有你听到.html` 就能离线玩。所有插画、音乐、字体和原文均内嵌。若使用开发服务器，运行 `npm ci` 和 `npm run dev`，再打开终端给出的本机地址。

- 点击或按空格推进，出字时再点一次可显示整句。方向键选择，回车确认，Esc 返回。拨号与开锁也能直接使用数字键。
- 点击亮点调查。右上角可以暂停、手动存读档、调节声音与出字速度。自动阅读在需要玩家操作时暂停。
- 在对白下方查看本段原文与对话记录。回忆手册里可以重玩已解锁章节、看插画和听配乐。
- 每次推进会更新自动存档。三个手动存档独立保留。存档跟随浏览器及打开地址，移动离线文件、切换浏览器或端口后可能无法读到之前的进度。
- 有交通事故与离别情节。支线结局可直接回到关键选择。

## 改编

[剧情脚本](src/winter/story.ts) 对照 [原文](novels/calling-you.txt) 的行号编排。保留原作主线，两个分支结局沿用了项目原型的构想。来电铃声、三位拨号、部分对话和录音内容为游戏改编。机场事件采用原作巴士到站的 12:38，另一端的钟始终相差一小时。音乐使用五首原创器乐曲与三段可选铃声，未使用电影原声。游戏没有配音。

[资源清单](content/winter/manifest.json) 和 [ImageGen 提示词](content/winter/prompts.md) 记录了美术、音色和字体来源。音乐成品已入库。如需重新渲染，可用 Python 3、FluidSynth、FFmpeg 执行 `python scripts/score.py /path/to/FluidR3_GM.sf2`。

## 构建和验证

使用 Node.js 22.12 以上，浏览器测试默认读取 `/usr/bin/chromium`，可用 `CHROME` 指定其他安装位置。

```sh
npm ci
npm run build
GAME_URL="file://$PWD/dist/只有你听到.html" npm run test:winter
```

构建同时生成普通网站和单文件离线版。以开发服务器测试时，运行 `npm run dev` 后另开终端执行 `npm run test:winter`。用 `SIZE=390x844 PHYSICAL=1 npm run test:winter` 检查窄屏的控件位置。原型的数据和试玩检查分别为 `npm run validate`、`node scripts/smoke.mjs`。
