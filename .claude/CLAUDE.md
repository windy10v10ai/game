# CLAUDE.md

Windy10v10AI：PVE Dota 2 自定义游戏，10v10 对战、AI 对手、技能抽奖。真人玩家只在天辉，夜魇全是电脑：写逻辑与审查时按「只有天辉有真人」处理，不为双方都有真人的情况设计或报问题。游戏逻辑 VScripts 用 TypeScript 经 TSTL 编译为 Lua，UI 用 Panorama（React 16.14 + TypeScript，Webpack 构建），两层经 Custom Net Tables 与 Custom Game Events 通信。

## 语言与回复风格

代码、代码注释、提交信息、技术标识符用英文。对话语言与通用回复风格见用户全局约定。

写给用户看的内容（对话回复、review 报告、总结与说明文档），本项目另有：

- **少提代码名字**：先用中文说清它干什么，代码名只作补充；路径和命令照写。PR 正文与报告同样：先用白话说清关键系统是谁（哪个技能、哪件装备、玩家看到什么），图下一句话对照代码名，能用图就不用文字
- **提 issue / PR 先说是什么事**：先用一句中文说清它要做什么、对玩家有什么影响，编号只作链接附带，不单独写数字；列任务清单、表格、选项里同样适用
- **只讲要决策的**：汇报与审查结论里没问题的项不展开，只写可能有问题、需要用户决策的地方，每项写清是什么、对玩家的影响、建议
- **解释改动按固定顺序**：原来是什么 → 改成什么 → 代码要做的事 → 问题在哪 → 用户要做什么

**面向玩家的文字不用全角分号「；」**：本地化文案、更新日志（Release Note）、公告、游戏内提示，一律用「，」或「。」断句，并列内容拆成列表。用脚本批量改文案前先读 `game/resource/CLAUDE.md`，改完扫一遍有没有「；」。

代码注释、提交信息、本地化文案各按自己的规约。CLAUDE.md / SKILL.md 这类规则文档首要读者是模型，准确优先于通俗，字段名、API 名、路径写全。

## 常用命令

| 命令 | 用途 |
|---|---|
| `npm run start` | 启动 Dota 2 Tools 与 watch 编译 |
| `npm test` / `npm run lint` | jest / eslint（含图片与本地化检查） |
| `npm run prettier-check` | 格式检查（不含 Markdown），CI 会跑；第三方文件在 `.prettierignore` |
| `npm run build:vscripts` / `build:panorama` | 提交前查编译错误 |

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
- 新物品、新技能、新机制的效果先找原版 modifier 或 KV，最后才写 Lua modifier：Lua modifier 即使什么都不做也会拖慢全图每次伤害结算，在后期卡顿里随实例数累积。选型顺序与原因见 `src/vscripts/CLAUDE.md`「写技能、物品、modifier」
- 带持续性 buff 或永久属性的技能、物品（KV 实现也算），验收要跑性能基准，把每 tick 开销写进 PR：整件物品用 `--swapItems`，单个 modifier 用 `--itemModifiers`，命令、场景选择与判读见 `.claude/skills/dota-live-test/references/perf-bench.md`，报告按其中「报告格式」画修改前后对比图

## 修不修

玩家报的问题（反馈、issue）先定修不修，再定方案：

- 只修恶性或明显有问题的 bug（崩溃、卡死、没伤害、数值明显错、显示错），和玩家预期不同的表现当作机制
- 修法会让系统变复杂（动施法流程、防重复触发等）的细节问题不修
- 加强、加功能的建议，以及同一玩家反复提的要求，结合游戏设计判断，不照单改
- Dota 原版技能本来的行为不改，突破原版限制留给觉醒
- 蝴蝶效应、多重施法排除名单里的技能不触发是有意设计
- 从源头修：抽选不出英雄已有的技能，而不是在洗掉时补救；抽选技能本身失效时，KV 好修就修，不好修就移出抽选池
- 判断强弱看完整机制（如觉醒能否吃技能增强），不只看表面数值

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
- 切分支前的检查、worktree、小改动搭车、合并与清理 → `.claude/references/git-workflow.md`
- PR 标题尽量用英文，commit 用英文；issue 和 PR 正文的语言随用户习惯，不锁定。commit 是 ≤72 字符的单行标题，正文只写 `Co-Authored-By`
- PR base 固定 `develop`。PR 解决了 issue 描述的问题就写 `- Fixes #<id>`（行首带 `- `，GitHub 才会显示 issue 标题）；issue 里「方向」「建议」没全做、或另开了后续 issue 的，照样写 `Fixes`。只有 issue 本身拆成多步、本 PR 只做其中一步时才写 `#<id>`
- 只 stage 本次请求相关的文件，commit 前看 `git status`；当前分支不符合预期（如处于 `develop`/`main`）先请用户确认
- PR 做完（验收与验证都完成）就直接开正式，没做完的才开草稿，正文写明没做完什么；草稿一做完就转正式。审出要大改时 `gh pr ready <编号> --undo` 退回草稿，改完再转正式
- 合并只在用户给出指令时执行。例外是自动合并：按 `issue-impl` 做的 issue、玩家几乎不在意的小 bug 修复，按「写与审分开」审到通过再合入 `develop`，条件见 `.claude/references/git-workflow.md`「自动合并」。release PR 始终由用户审批
- **合并功能 PR（含用户在对话里说「合并」）前后，按 `issue-impl` 第 10 步清单走一遍**：先对照 issue 正文的「Release Note」节，合并后读一次 release PR 正文，一次改完「Release Note」（要写的，按 `release-note` 第 2 步把整个版本块重排压缩，不只追加一行）与「Checklist」（`GAME_VERSION` 已合入 `develop` 就勾上「更新游戏版本号」）两节。试玩、确认类事项留在功能 PR 的 Checklist 里确认，不抄进 release PR。用户当场调整了改动内容时，同步判断日志要不要增删条目，不靠「PR 描述里写了」当作已处理
- 开 PR 走 `create-pr` skill：纯内部改动（重构、构建、CI、文档、测试）自行跳过 Release Note，其余算出目标版本后问用户写不写，要写时调用 `release-note` 生成

## 文档分工

用户纠正做法、发现文档与代码矛盾、或补充了新约定时，调用 `doc-update` skill 沉淀，作为完成改动的一部分。去处按作用范围就近选：

| 内容 | 去处 |
|---|---|
| 只在某一层成立的规则 | 该层的 `CLAUDE.md` |
| 某个模块的结构与用户拍板的决定 | 该模块的 `README.md` |
| 某类任务的流程与决策 | 对应 `SKILL.md`；只有部分分支用到的放该 skill 的 `references/` |
| 根规则或多个 skill 共用的细则 | `.claude/references/` |
| 真正跨全项目、每次都要用的规则 | 本文件 |
| 设计稿、测量报告、说明页 | 讨论用 artifact，定稿挂到 issue 的 artifact，见 `.claude/references/doc-writing.md`「设计 spec」「issue artifact」 |
| 进度、验证结论 | issue / PR |

项目规则、流程、约定只写进上表的文档，不写进自动记忆；个人偏好才归自动记忆。

README 还是 `CLAUDE.md`：违反它是「这次改动做错了」进 `CLAUDE.md`，是「系统的结构变了」进 README。写 README、spec、issue 的细则见 `.claude/references/doc-writing.md`。

新增、删除或改名 skill 与 `CLAUDE.md` 时，同步根 `AGENTS.md` 的对照表（Codex 不会自动加载子目录 `CLAUDE.md`，也不认 Claude 的 skill 机制）。

## 节约用量

下表的活派 SubAgent，按档位选模型，主对话只收结论。档位对应哪个模型看用户的全局约定，没有约定时按字面理解：最强档是该家推理最强的一档，主力档是日常写代码的主力，最便宜档是最快最便宜的一档。SubAgent 不继承上下文，提示里写全命令、判定标准和要带回的数字。

| 活 | 档位 |
|---|---|
| 输出长或要等的命令：完整 `npm test`、对局、开销测试、日志统计 | 最便宜档 |
| 方案已定、跨 3 个以上文件的照方案改动 | 主力档 |
| 读日志判断现象、审查，或最便宜档反复卡住 | 主力档 |

留在主对话（最强档）：设计取舍、L4（要判断力的设计与评估）、单文件小改、需要用户确认的步骤、几行输出就结束的命令（派 SubAgent 的冷启动成本更高）。

## Skill 交互

执行 skill 遇到不明确的决策点（目标文件多个候选、新建还是修正、原版技能信息有多个候选），用 `AskUserQuestion` 以选项菜单询问，每道问题单独一次调用，选项附简短说明。

brainstorming 的设计稿在 artifact 里和用户讨论，不写 `docs/superpowers/specs/`；用户定稿后按 `.claude/references/doc-writing.md`「设计 spec」挂到 issue（没有 issue 先开一个），**不调用 writing-plans**，直接实现；用户当次要求时才写正式 plan。改代码前先用一条消息向用户确认需要用户拍板的几项，确认后再动手：

- 工作位置：当前 checkout 有没有其他未提交改动或进行中的分支，在 worktree 改还是在主目录改（Dota 只加载主目录的 `game/`，要实机验证就在主目录）
- PR 拆分与上线顺序：跨仓库（`../firebase`）时各开什么 PR、谁先合并部署，后上线的一方先上时会不会出错
- 实机验证：要不要在 Dota Tools 实机验证、PR 要不要截图。要截图或操作 Dota 窗口时，在这一步就把 Dota 起起来，`request_access` 一次授权「Dota 2」「Steam」与 `dota2.exe`（`dota2.exe` 进程要在运行才能申请；`textinputhost.exe` 被策略永久拒绝，无需申请，被挡时见 `dota-live-test`；授权弹窗只有用户本人能点，用户说要离开时在离开前问齐，要点击或按键的还要一并问 `request_full_control`，见 `dota-live-test`「后台操作与全屏操作分开授权」）
- 分工：哪些部分派 SubAgent、各用什么 `model`（按「节约用量」表），哪些留在主对话
- 留给用户确认的事项：列出来，写进 PR 的 Checklist

用户明确要求「不要停、自主做到最后」时，skill 自带的确认停顿点一律跳过，已有设计文档当作已拍板。不阻塞主线的待判断问题记下来写进 draft PR 的 Checklist；方案自相矛盾、无法安全判断时才停下。
