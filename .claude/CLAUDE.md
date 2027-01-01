# CLAUDE.md

Windy10v10AI：PVE Dota 2 自定义游戏，10v10 对战、AI 对手、技能抽奖。真人玩家只在天辉，夜魇全是电脑：写逻辑与审查时按「只有天辉有真人」处理，不为双方都有真人的情况设计或报问题。游戏逻辑 VScripts 用 TypeScript 经 TSTL 编译为 Lua，UI 用 Panorama（React 16.14 + TypeScript，Webpack 构建），两层经 Custom Net Tables 与 Custom Game Events 通信。

## 语言与回复风格

代码、代码注释、提交信息、技术标识符用英文。对话语言与通用回复风格见用户全局约定。

写给用户看的内容（对话回复、review 报告、总结与说明文档），本项目另有：

- **少提代码名字**：先用中文说清它干什么，代码名只作补充；路径和命令照写。PR 正文与报告同样：先用白话说清关键系统是谁（哪个技能、哪件装备、玩家看到什么），图下一句话对照代码名，能用图就不用文字
- **提 issue / PR 先说是什么事**：先用一句中文说清它要做什么、对玩家有什么影响，编号只作链接附带，不单独写数字；列任务清单、表格、选项里同样适用
- **只讲要决策的**：汇报与审查结论里没问题的项不展开，只写可能有问题、需要用户决策的地方，每项写清是什么、对玩家的影响、建议

代码注释、提交信息、本地化文案各按自己的规约。面向玩家的文案（本地化、Release Note）只和用户对齐中文，英文、俄文按中文定稿直接翻译，不再给用户确认。CLAUDE.md / SKILL.md 这类规则文档首要读者是模型，准确优先于通俗，字段名、API 名、路径写全。

## 常用命令

| 命令 | 用途 |
|---|---|
| `npm run start` | 启动 Dota 2 Tools 与 watch 编译 |
| `npm test` / `npm run lint` | jest / eslint（含图片与本地化检查） |
| `npm run prettier-check` | 格式检查（不含 Markdown），CI 会跑；第三方文件在 `.prettierignore` |
| `npm run build:vscripts` / `build:panorama` | 提交前查编译错误，后者还会把全部界面编译进 `game/` |

## 目录导航

读写某目录下的文件时，该目录及上级目录的 `CLAUDE.md` 会自动加载：

| 目录 | 内容 |
|---|---|
| `src/` | 跨层契约：共享类型、Net Table / Custom Event |
| `src/vscripts/` | 游戏逻辑、模块单例、jest 测试、TSTL 陷阱 |
| `src/vscripts/ai/` | Bot AI 结构与陷阱 |
| `src/vscripts/api/` | 后端 API 调用与重试 |
| `src/panorama/` | React UI、两类 entry、Panorama 陷阱 |
| `src/panorama/react/hud_main/` | 中心化界面的页面拆分约定 |
| `game/scripts/npc/` | NPC KV：`#base` 结构、ID 号段、格式、查原版技能 |
| `game/itembuilds/` | 商店里的推荐出装：每行 4 个、新英雄要补文件 |
| `game/resource/` | 中英俄本地化规约、图标 png |
| `game/scripts/vscripts/` | TSTL 编译产物（自动生成，改 `src/vscripts/`）+ 少量遗留纯 Lua |
| `docs/reference/<version>/` | Dota 2 原版 KV 与说明文本快照 |
| `.claude/references/` | 根规则与多个 skill 共用的细则 |

**全局陷阱**：

- TypeScript 文件行尾用 LF
- 目录 `CLAUDE.md` 只在用 Read / Edit 工具读写该目录文件时自动加载，用 Bash / 脚本批量改文件不会触发：脚本改文案、KV 前先 Read 该目录的 `CLAUDE.md`
- prettier 只格式化本次改动的文件：仓库里有一批文件从没按 `.prettierrc` 格式化过，通配符 `prettier --write` 会混进几百行无关 diff。误跑后的还原方法见 `.claude/references/git-workflow.md`
- 检索代码默认跳过 `docs/reference/tenvten-*`（项目自身的历史快照，会混进过时匹配），用户要看或做版本对比时才查

**相关仓库**：官网（`web/`）与后端 API（`api/`）在本机 `../firebase`，用户已授权直接修改，动手前先读该仓库自己的 CLAUDE.md / AGENTS.md。

## Implementation Style

改动保持最小，用最简单的机制实现（DRY、KISS、YAGNI）：

- 复用一个字符串事件，而不是新增自定义事件
- 按需求还原到够用为止，不过度分析
- 布尔方法名用常见直接的动词，不重复所属类或文件已表达的语境：`CanCast` 优于 `IsEligible`、`CanUseGenericFallback`
- 多处需要同一逻辑（尤其要求口径一致的计算）时提取共享函数，避免只改一处产生口径分歧
- 新物品、新技能、新机制的效果先找原版 modifier 或 KV，最后才写 Lua modifier，选型顺序与原因见 `src/vscripts/CLAUDE.md`「写技能、物品、modifier」
- 带持续性 buff 或永久属性的技能、物品（KV 实现也算），验收要跑性能基准，把每 tick 开销写进 PR：整件物品用 `--swapItems`，单个 modifier 用 `--itemModifiers`，命令、场景选择与判读见 `.claude/skills/dota-live-test/references/perf-bench.md`，报告按其中「报告格式」画修改前后对比图。只用 `BaseClass` 继承原版物品、改数值和配方，没有 Lua 也没新增 modifier 的（如珍藏装备、克隆物品）跑的就是原版逻辑，不用跑

## 修不修

玩家报的问题（反馈、issue）先按 `.claude/references/fix-or-not.md` 定修不修，再定方案。

## 写与审分开

改代码的活（issue、小 bug 修复、帮贡献者的 PR 补修）都分执行者和审查者两个角色，循环到做好为止：

- 执行者写代码、自测、开 PR。审查者按 `review-pr`「自动模式」审，不能是写这份代码的会话，主对话自己写的派审查子代理审
- 审出有明确修法的问题（含玩法、性能）由执行者修，修完重新审，直到 PASS，不停下等用户。轮数上限与升级见 `issue-impl` 第 9 步
- 只有修不了、要动系统架构、或平衡取舍要用户拍板（加强还是削弱、改不改手感）才停下，写进 PR「待你决定」

## 注释规约

注释只写**为什么这样做**，能从代码读出来的不写（数值、字段名、行为会随代码演进，注释里的副本会过期）。写或改任何注释前读 `.claude/references/comment-style.md`：写什么、哪些整句删掉、写完自查的词表。

## Git

- 手上有未合并的 PR 时，文档、skill、注释、几行的 KV / 本地化修正这类小改动直接并进该 PR，不另切分支，判定见 `.claude/references/git-workflow.md`「小改动搭车」
- 其余改动的分支从最新 `develop` 切出，确定要写文件前先切好。issue 驱动命名 `feature/<issue-id>-<3–6 个英文小写单词>`（如 `feature/2411-web-link-refresh`），其他用 `fix/` `chore/` `docs/` 前缀
- commit 是 ≤72 字符的英文单行标题，正文只写 `Co-Authored-By`。PR 标题尽量用英文，base 固定 `develop`，issue 和 PR 正文的语言随用户习惯
- 只 stage 本次请求相关的文件，commit 前看 `git status`；当前分支不符合预期（如处于 `develop`/`main`）先请用户确认
- 合并只在用户给出指令时执行，自动合并的例外见 `git-workflow.md`「自动合并」，release PR 始终由用户审批。合并功能 PR（含用户在对话里说「合并」）前后按 `issue-impl` 第 10 步清单走一遍
- 开 PR 走 `create-pr` skill。切分支前的检查、worktree、合并与清理见 `git-workflow.md`

## 文档分工

用户纠正做法、发现文档与代码矛盾、或补充了新约定时，调用 `doc-update` skill 沉淀，作为完成改动的一部分。项目规则、流程、约定只写进项目文档，不写进自动记忆，个人偏好才归自动记忆。

## 节约用量

这些活派 SubAgent，主对话只收结论，用哪个模型按用户的全局约定，项目不指定。SubAgent 不继承上下文，提示里写全命令、判定标准和要带回的数字。

- 输出长或要等的命令：完整 `npm test`、对局、开销测试、日志统计
- 方案已定、跨 3 个以上文件的照方案改动
- 读日志判断现象、审查

留在主对话：设计取舍、L4（要判断力的设计与评估）、单文件小改、需要用户确认的步骤、几行输出就结束的命令（派 SubAgent 的冷启动成本更高）。

## Skill 交互

执行 skill 遇到不明确的决策点（目标文件多个候选、新建还是修正、原版技能信息有多个候选），用 `AskUserQuestion` 以选项菜单询问，每道问题单独一次调用，选项附简短说明。

设计稿在 artifact 里和用户讨论，定稿后按 `.claude/references/doc-writing.md`「设计 spec」挂到 issue（没有 issue 先开一个），直接实现，用户当次要求时才写正式 plan。改代码前用一条消息向用户确认这几项，确认后再动手：

- 工作位置：当前 checkout 有没有其他未提交改动或进行中的分支，在 worktree 改还是在主目录改（Dota 只加载主目录的 `game/`，要实机验证就在主目录）
- PR 拆分与上线顺序：跨仓库（`../firebase`）时各开什么 PR、谁先合并部署，后上线的一方先上时会不会出错
- 实机验证：要不要在 Dota Tools 实机验证、PR 要不要截图。要实机验证的，用户一确认开始改，第一步就起好 Dota 并要齐权限，再去改代码：用户确认完可能就离开，之后要自主做到最后。预计只跑脚本、不点窗口的也照样先要，见 `dota-live-test`「后台操作与全屏操作分开授权」
- 分工：哪些部分派 SubAgent（按「节约用量」），哪些留在主对话
- 留给用户确认的事项：列出来，写进 PR 的 Checklist

用户明确要求「不要停、自主做到最后」时，skill 自带的确认停顿点一律跳过，已有设计文档当作已拍板。不阻塞主线的待判断问题记下来写进 draft PR 的 Checklist；方案自相矛盾、无法安全判断时才停下。
