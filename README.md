# Vibe Learning

想学什么，写一句话。AI 回答你的时候，会一边讲一边把背后的道理画成一张图：有哪几样东西、它们怎么连、背后是哪条规律。看懂了图，你就能自己往下推。

## 这一版是 DSH 版

这是 [vibe-learning](https://github.com/Tasihi89/vibe-learning) 的改编版：**把背后负责回答的 AI 从 Claude Code 换成了 DeepSeek Harness（DSH）**。网页、画图规则、学习记录、目录/地图/复述这些功能都和原版一样，改动只在「叫哪个 AI 来回答」这一处。

它在你自己的电脑上运行（Windows 优先，Mac 也能跑），用你自己的 DSH 模型和额度。

![首页：写一句想学的](docs/images/home.png)

![一步步翻的图：每页出一个变化，讲它的话就画在旁边](docs/images/step.png)

![翻到最后，整张图连起来](docs/images/answer.png)

## 能做什么

- **每个回答一张 AI 自己画的图**。图上写真名字（术语），每个跟一句大白话。讲的是有先后的事，图会一页一页翻：每页出一个变化，讲它的那句话就画在旁边，像老师在白板上边讲边画。
- **哪段没看懂，选中它接着问**。问答挂在旁边的备注里，备注还能展开成一整页，里面再选中再问。
- **记着你一路是怎么问下来的**。左边的目录、顶上的地图，重点的页可以标颜色。
- **复述**：想看看自己是不是真懂了，用自己的话讲一遍。AI 把你讲的画出来，和正确的对比，改掉想错的地方。改好的图可以收进首页的「思维模型」。
- **都在你自己的电脑上**：学习记录存在本机，提问用的是你自己的 DSH 模型和额度。

## 安装

需要：装好并登录了 **DeepSeek Harness（DSH）**，电脑上有 Node 18 以上。

1. 把仓库放到一个固定的文件夹，比如 `D:\Develop\JavaScript\vibe-learning-dsh`。
2. 在那个文件夹里打开终端，运行：

```
node setup.mjs
```

它会确认能找到 DSH、读得到模型凭证，在桌面上放一个「Vibe Learning」快捷方式，然后打开首页。

### 给 AI 看：帮用户安装时照这个做

1. 确认 `dsh` 命令可用（桌面版一般在 `<DSH安装目录>\resources\runtime\cli\bin\dsh.cmd`），并且用户已经在 DSH 里登录、配过模型。
2. 在仓库目录运行 `node setup.mjs`，把最后「装好了」那一段转告用户。
3. 如果报「找不到 dsh」或「没读到可用的 key」，让用户先在 DSH 里登录、在模型设置里选一次模型，再运行一次。

### 想自己启动（不用快捷方式）

```
node serve.mjs          启动服务并打开首页
node serve.mjs run      前台运行（看日志）
node serve.mjs stop     关掉服务
```

服务固定在 `127.0.0.1:4178`，数据在 `~/.vibe-learning/`。

## 怎么用

- **打开**：双击桌面上的「Vibe Learning」。
- **学**：在首页写一句想学的东西，按回车。有先后的事，图会分几页，点「下一步」往下翻。
- **追问**：哪一段没看懂，用鼠标选中它，点「问 AI」。
- **复述**：鼠标移到回答上，点右上角的复述图标，用自己的话讲一遍。

## 要知道的

- **花的是你 DSH 的模型额度**。每个回答都要认真想，一个回答一般要一两分钟，比平时聊天花得多。
- **学习记录**存在 `~/.vibe-learning/`，只在你的电脑上。
- **AI 能碰什么**：能上网查资料；只读得到每个学习项目自己的文件夹；只能往项目的 `files/` 里存东西。想让它读你电脑上别的文件，在 `~/.vibe-learning/settings.json` 里写 `{"readAnywhere": true}`。
- **用哪个模型**：默认用你在 DSH 里选的那个。想单独指定，在同一个 `settings.json` 里写 `{"provider": "tingyu-deepseek", "model": "deepseek-v4.1-flash"}`。
- 页面和回答都是中文。

## 更新和卸载

- **更新**：在这个文件夹里 `git pull`，再 `node setup.mjs`。学习记录不动。
- **卸载**：删掉桌面上的「Vibe Learning」快捷方式和这个文件夹。学习记录在 `~/.vibe-learning/`，要不要删你自己定。

## 想换成别的 AI

整个程序只有一处在调用 AI：`serve.mjs` 里的 `startAgent()`。这一版已经把它从 `claude -p` 换成了 `dsh headless`。想再换别家，改这一个函数就行，做法见 `AGENTS.md` 的「换成别的 AI」。

## 它是怎么运转的

```
浏览器里的页面  ⇄  serve.mjs（本机的小服务，127.0.0.1:4178）  ⇄  dsh headless（你自己的 DSH）
                         │
                  ~/.vibe-learning/<项目>/：问答、资料
```

页面把问题和这一页的来龙去脉发给本机的小服务，小服务调用你电脑上的 DSH，回答写完后传给页面，页面边收边画。回答的格式和画图的规矩在 `answer-spec.md`，设计为什么是现在这样在 `docs/design.md`，改它之前先读 `AGENTS.md`。

### 和原版的一处差别

原版用 Claude Code 的 `--include-partial-messages`，文字是**逐字**传回页面的，所以能「边讲边画」。DSH 的 `headless --json` 是**一段一段**给的：模型每走完一步才把这一段的文字整块交出来（这是 DSH 的有意设计，保证流里不会出现没落盘的内容）。所以这一版是文字整段出现、图随后画出来，不是逐字写。

## 协议

[MIT](LICENSE)。页面用到的开源库（marked、DOMPurify、KaTeX）和它们的协议见 [`vendor/`](vendor/README.md)。
