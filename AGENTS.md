# Vibe Learning（DSH 版）：给维护它的 AI 看

> **这一版是改编版**：原版 [Tasihi89/vibe-learning](https://github.com/Tasihi89/vibe-learning) 背后调的是 Claude Code；这一版换成 **DeepSeek Harness（DSH）**，并把安装/启动改成 Windows 优先。除了「叫哪个 AI」和安装脚本，其余都沿用原版。改之前先读下面「DSH 版改了哪几处」。

新开一个会话，先读这一页：产品是什么、怎么运转、改东西要守的规矩。给人看的说明在 `README.md`；页面和回答为什么是现在这样，在 `docs/design.md`。

**本机如果有 `local/` 文件夹**（不进 git），里面是维护者自己的笔记，先读 `local/NOTES.md`，它补充、也优先于这一页。

学习者用中文，回复也用中文，用大白话，少用缩写和行话。

## 一分钟了解

一个在自己电脑上运行的学习小产品。学习者在首页写一句想学的，AI 回答，每个回答配一张 AI 自己画的图（SVG），帮他在脑子里搭起模型；讲的是有先后的事，这张图分几页亮出来，边讲边画：每页出一个变化，讲它的话就画在图里、挨着它（`answer-spec.md`「一步步翻」）。回答里哪段没懂，选中它接着问，问答挂在旁边的备注里，备注还能展开成整页；左边的目录、顶上的地图记着一路是怎么问下来的。想检查自己懂没懂，点白框右上角的图标开一页复述，用自己的话讲，AI 把他讲的模型画出来、和正确的对比、改正；改好的图可以收进首页的「思维模型」。

```
浏览器里的页面  ⇄  serve.mjs（本机服务，127.0.0.1:4178）  ⇄  dsh headless（学习者自己的 DSH 和模型）
                         │
                  ~/.vibe-learning/<项目>/：topic.json、data/qa/<id>.json、files/
```

- **装**：把仓库放在一个固定目录，运行 `node setup.mjs`。它确认能找到 `dsh`、读得到 DSH 的模型凭证，在桌面放一个启动脚本（Windows 是 `.cmd`，Mac/Linux 是 `.command`），然后打开首页。没有 `install.sh` 了。
- **打开**：双击桌面上的「Vibe Learning」，或者 `node serve.mjs`，两者一样：服务没开就在后台开起来，再在浏览器里打开首页 `http://127.0.0.1:4178/`。服务一直开到关机。`node serve.mjs stop` 关掉，`node serve.mjs run` 前台运行。
- **开新项目**：首页写一句话 → `POST /api/new` 建好 `<项目>/topic.json`（带 `preparing`）→ 页面跳到 `/<项目>/?ask=<原话>`，自己开始回答这句话。同时服务在后台（`prepareTopic`）照 `topic-spec.md` 让 AI 起标题、写底稿、找资料、想几个接着问的问题，写回 `topic.json`；页面发现它变了，不刷新就换上新标题。
- **提问**：`template.html` 里的 `buildPrompt()` 把材料拼成一条消息：学习者是谁、项目、资料在哪、底稿、`answer-spec.md` 全文、这一页是怎么一路长出来的、这一页最近 5 个问答、是不是在备注卡片里问的、问题本身。发到 `/<项目>/api/ask`，服务用 `runAgent()` 起 `dsh headless --json`。回答是一行一个 JSON（文字块、图块），服务把整段文字转给页面，页面收完就画，写完存成 `data/qa/<id>.json`。
- **AI 能碰什么**：能上网查；默认只读得到这个项目的文件夹（工作目录）和 `sources` 里写的路径（`--add-dir`）；写只允许 `files/`；不给运行命令的工具。见 `serve.mjs` 的 `DSH_TOOLS`。
- **页面自己更新**：开着的页面每两秒问一次 `api/rev`。`template.html`、`home.html`、`answer-spec.md` 改了就刷新；`topic.json` 变了就重新取项目信息。

## DSH 版改了哪几处

改动集中，就这几处，别的地方和原版一样：

1. **`serve.mjs` 的 `startAgent()`**：从 `claude -p --output-format stream-json` 换成 `dsh headless --json`。调用方接口没变，还是 `{ prompt, cwd, tools, onDelta, onStatus }` → `{ done, kill }`。
2. **`serve.mjs` 的模型凭证**：DSH 桌面版把 key 存在 `~/.dsh/.credentials.yaml` 的 `refs` 里，命令行子进程默认读不到。`agentEnv()` 用 `readCredentialRefs()` 把它读出来注入子进程环境。
3. **`serve.mjs` 的 `headlessPatch()`**：**这是最容易出问题的一处，改之前一定要看。** `dsh headless` 用的是它自己的 profile（只有 `dsh-base` + `dsh-headless`），里面**没有任何 provider**，所以直接跑会报 `no API key for provider route`。解决办法是把用户桌面版 profile（`~/.dsh/profiles/desktop/cordis.patch.yml`）里 `llm-pi-ai` 的 `providers` 整段搬进一个临时 patch 文件，连同 `agent-default-model` 一起，用 `--patch` 交给 headless。这样用户在 DSH 里换模型、加 provider，这里自动跟着变。
4. **工具名与权限**：DSH 工具名是小写（`read` / `grep` / `glob` / `web_search` / `write`），`toolStatus()` 按小写匹配并兼容两套参数名。
5. **`setup.mjs` 重写**：原版是 Mac 专属（`/Applications`、`open`、.app 图标）。现在跨平台：找 `dsh`、读凭证、桌面放 `.cmd`（Windows）或 `.command`（Mac）。`install.sh`、`mac/make-app.mjs` 保留但不再使用。
6. **`serve.mjs` 打开浏览器**：加了 Windows 分支（`cmd /c start`）。

### 调 dsh 的参数顺序（容易踩）

```
dsh --profile headless [--patch <file>] headless --json --approval-policy never [--add-dir <dir>] <task>
```

- `--profile` / `--patch` 是**启动器参数**，必须写在 `headless` 子命令**前面**；写在后面会报 `unknown option`。
- `headless` **不接 `--model`**，模型由 patch 里的 `agent-default-model` 决定。
- 任务文本可以走参数，也可以从 stdin 读（`-`）。

### 事件格式（`dsh headless --json` 的 stdout，一行一个）

```
{"type":"session","sessionId":…,"cwd":…}
{"type":"status","phase":"turn_start"|"step_start"|"step_end"|"turn_end", …}
{"type":"thinking","text":…}          # 推理内容
{"type":"text","text":…}              # 一个 step 的整段文字
{"type":"tool_call","callId":…,"tool":"read","input":{…}}
{"type":"tool_result","callId":…,"status":"completed"|"error","result":…}
{"type":"final","sessionId":…,"reason":{…}|null,"text":…}
```

**重要**：`text` 是**按 step 整块**给的，不是逐字增量（DSH 有意只从持久化提交点投影，保证流里不出现没落盘的内容）。所以 `startAgent()` 把同一 step 的片段攒起来、`step_end` 再一次性交给页面，避免重复。这也意味着这一版无法「逐字写」，是整段出现。

## 换成别的 AI（Codex 等）

只有 `serve.mjs` 的 `startAgent()` 在调 AI：输入是一段文字（提示词），输出要在写的过程中交出文字（`onDelta`），查资料时报个状态（`onStatus`），最后给出全文。换成别的命令行 AI，改这一个函数，再照 `DSH_TOOLS` 的意思给它同样的权限（能上网、只读项目文件夹、只写 `files/`、不给运行命令）。画图的质量要实际问几个问题看看，回答格式在 `answer-spec.md`。

## 文件

| 文件 | 用途 |
|---|---|
| `SKILL.md` | Claude Code 的 skill：打开、我想学 X、更新、能读整台电脑、出问题、卸载 |
| `install.sh` | 安装和更新（Mac）：下载到 `~/.claude/skills/vibe-learning/`、找或下载 Node、运行 `setup.mjs` |
| `setup.mjs` | 装好以后做的事：检查 Claude Code、做图标、桌面快捷方式、打开首页，最后打印给用户的几句用法 |
| `serve.mjs` | 本机服务，也是命令行：`node serve.mjs` 打开首页，`node serve.mjs <项目>` 打开某个项目，`stop` 关掉，`run` 前台运行。首页、开新项目（后台开题）、学习页、存取问答、提问都在这里 |
| `render.mjs` | 现场把 `topic.json` 和回答格式填进 `template.html`；首页的项目列表；检查一个项目的数据格式 |
| `template.html` | 学习页，所有项目共用，不为某个项目改它。AI 画的 SVG 在这里清理（去掉脚本和外部资源、给 id 加前缀）后放进页面 |
| `home.html` | 首页：开新项目、学过的项目、收进来的思维模型 |
| `answer-spec.md` | 回答格式：页面上的 AI 每次都照它答 |
| `topic-spec.md` | 开题：新项目建好后，后台的 AI 照它起标题、写底稿、想接着问的问题 |
| `schema.md` | 数据目录、`topic.json`、`data/qa/` 的格式 |
| `check.mjs` | `node check.mjs <项目目录>`：查数据格式，再用无头 Chrome 打开学习页，宽屏、中等窗口、大屏、手机各一次，把各项交互都点一遍 |
| `e2e.mjs` | `node e2e.mjs <服务地址> <一句话> <截图目录>`：用 Chrome 调试协议按真实时间走一遍「首页写一句话 → 跳进新项目 → 等回答写完」，会真的花一次回答的额度 |
| `mac/make-app.mjs` | `node mac/make-app.mjs [文件夹]`：做「Vibe Learning.app」，点它等于运行 `node serve.mjs`。应用里记着 node、这个文件夹的位置和做的时候的 PATH；每次打开从登录 shell 里取代理设置交给 claude。名字不要改：改了，用户桌面上的快捷方式会失效 |
| `mac/icon.svg`、`mac/icon.icns` | 应用的图标。改了 `icon.svg`，用无头 Chrome 截成 1024 的透明 PNG，`sips` 缩成各个尺寸，`iconutil` 生成 `icon.icns`。图里不要自带阴影，系统会加 |
| `vendor/` | 页面用的开源库（marked、DOMPurify、KaTeX），服务从 `/_vendor/` 发给页面，不从 CDN 取 |
| `docs/design.md` | 设计记录 |
| `docs/learning-science.md` | 设计背后的研究证据 |
| `docs/images/` | `README.md` 里的截图 |

服务固定在 `127.0.0.1:4178`（`VIBE_LEARNING_PORT` 可改），数据目录 `~/.vibe-learning/`（`VIBE_LEARNING_HOME` 可改），见 `schema.md`。`serve.mjs`、`render.mjs` 改过以后再运行 `node serve.mjs`，会自动重启服务；`template.html`、`home.html`、`answer-spec.md` 改了不用重启，开着的页面两秒内自己刷新。

## 改东西

- 对页面有意见，改 `template.html`；要改回答格式，改 `answer-spec.md`；改了数据结构，同时改 `schema.md`。改完对每个项目跑 `check.mjs`，有新交互就在 `check.mjs` 里加一项检查，并确认改之前的版本过不了这项检查。
- 想要的是少。加功能前先问学习者；页面上不放操作说明类的文字。`docs/design.md` 里记着试过、去掉了的东西。
- 回答格式和发给 AI 的材料里，不写要不要读文件、要不要上网查，让它自己安排。
- 改了 `serve.mjs` 或 `render.mjs`，服务又正开着（`curl --noproxy '*' 127.0.0.1:4178/__vl` 有回应、`code` 和现在的文件对不上），改完重启一次：打开「Vibe Learning」应用（`open -a "Vibe Learning"`），它发现代码变了会自己重启。页面会自己刷新，服务不会。
- 只在本地提交 git，推送前问学习者。提交说明、代码注释、文档会公开，不写学习者个人的事和他的原话。
- 定下来的设计决定，写进 `docs/design.md`，写清原因。

## 数据

- 学习者的问答和资料，不改不删，除非他要求。改数据前先看清 `data/qa/` 里有哪些文件、各是什么时候写的，他可能刚在页面上问过。
- 他对回答不满意（看不懂、太简略、太白话）：先找 `answer-spec.md` 里是哪一条让回答变成这样，改它。要重画已有的回答时，先把项目的 `data/` 和 `topic.json` 复制到数据目录下的 `_backup/<日期时间>-<项目>/`，再按新格式改写 `blocks`，问题和时间不动。
- 重画被备注引用过的回答：别的问答的 `anchor.text` 是在这个回答里选中的原文，页面靠它找位置。重画后要在新回答里挑对应的那一段，改掉 `anchor` 的 `text`、`start`、`end`，再用 `check.mjs` 确认备注还对得上。

## 测试

- 截图只看得到静态画面，滚动、溢出、图有没有画出来靠 `check.mjs`。看效果用无头 Chrome 截图：`"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --screenshot=<文件> --window-size=1500,1000 --virtual-time-budget=6000 <地址>`。
- 要测真实的提问、开题，另起一个服务，用临时的数据目录和端口（`VIBE_LEARNING_HOME=<临时目录> VIBE_LEARNING_PORT=4188 node serve.mjs run`），测完删掉，别动学习者真实的数据。关这个测试服务用 `VIBE_LEARNING_PORT=4188 node serve.mjs stop`，不要用 `pkill -f "serve.mjs run"`：学习者自己的服务也是这条命令，会被一起关掉。
- 测安装：`VIBE_LEARNING_SOURCE=<本地文件夹> VIBE_LEARNING_DIR=<临时目录>/skill VIBE_LEARNING_HOME=<临时目录>/data VIBE_LEARNING_APP_DIR=<临时目录>/apps VIBE_LEARNING_DESKTOP=<临时目录>/desktop VIBE_LEARNING_NO_OPEN=1 bash install.sh`，不碰真的「应用程序」、桌面和 skill。
- 在 Claude Code 的 Bash 里测服务时，`curl` 加 `--noproxy '*'`，不然本机请求可能被转给代理。
