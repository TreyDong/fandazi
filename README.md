# 饭搭子

公司内部的吃饭推荐站。外卖、到店吃、部门聚餐都能用，每家店和每条评价都来自真正吃过的同事。AI 读取站内数据，帮你挑店、给饭局出主意。

远端：[TreyDong/fandazi](https://github.com/TreyDong/fandazi)

## 功能

| 模块 | 做什么 |
| --- | --- |
| 今天吃什么 | 选怎么吃（外卖 / 到店 / 聚餐）、现在的状态（想吃辣、加班续命、月底了、想试新的……）、人均预算，点「帮我挑」发一叠店铺卡片：左滑换一家，右滑「就它了」（也可以点按钮），卡片上有 AI 理由、口碑和必点菜。滑完自动再发一叠，不重复；「就它了」会记一次吃过。 |
| 命运转盘 | 按当前条件取最多 8 家口碑不差的店来转。 |
| 店铺 | 图片卡片墙，搜索、按场景和口味标签筛选，按口碑 / 本周热度 / 价格排序；同事自己加店并上传封面（JPG/PNG/WebP/GIF，5MB 内，存在 `data/uploads/`）。 |
| 评价 | 只有三档：闭眼冲 / 还行 / 踩雷，加推荐菜（或踩雷菜）、人均、场合、一句话。「我也吃过」一键 +1。 |
| 饭局 | 发起聚餐（人数、预算、注意事项），大家提名、投票，发起人拍板；可以让 AI 按人数和预算再补几家候选。 |
| 问饭搭子 | 和 AI 聊。回答只能引用站内的店和同事评价，店名可点开。可以带着某个饭局来问。 |
| 口味搭子 | 按你和同事对同一批店的评价算出最合拍的人，列出 ta 闭眼冲而你还没吃过的店。 |
| 榜单 | 本周热吃榜、踩雷预警。 |

## AI 怎么用平台数据

服务端先按条件和关键词给店打分（口碑做了贝叶斯平滑、状态标签、本周热度、你最近吃没吃过、预算与人数），取前 14 家，再补 6 家口碑店，把每家压成一行事实（菜系、人均、闭眼冲 / 还行 / 踩雷数、必点菜、最近 3 条同事原话、你吃过几次）放进系统提示词。模型只能推荐这些店，用 `[[店铺ID]]` 标记，前端渲染成链接。

没配模型或模型出错时，自动退回口碑规则排序，页面会写明这次是谁出的票。

模型接口按 OpenAI 兼容的 `/chat/completions` 调用（非流式用于挑店，流式用于对话），公司内部模型需要支持这个格式；只用到文本，不依赖函数调用。

## 技术栈

- 前端：Vite + React 19 + Tailwind 4 + shadcn/ui（Base UI），wouter 路由，motion 做卡片滑动，Geist + 苹方
- 视觉规则：中性灰底 + 白卡片 + 唯一强调色黄色 `#FFD23F`；可点控件全药丸，输入框 12px，卡片 22px 以上圆角；深色模式主按钮换成黄色。token 在 `src/index.css`
- 演示封面：`server/seed-covers/` 是用 FLUX 生成的 12 张示意图，只给演示数据用
- 后端：Hono（Node），`node:sqlite` 单文件数据库，Node 24 直接运行 TypeScript，无编译步骤
- 共享类型与词表：`src/shared/`

```
server/
  index.ts   路由（店铺、评价、动态、榜单、挑店、对话、饭局）和静态文件
  domain.ts  聚合统计、排序打分、口味搭子
  ai.ts      模型调用、把平台数据拼成上下文
  auth.ts    身份适配（dev / remote）
  db.ts      表结构
  seed.ts    演示数据
src/
  pages/     今天吃什么、店铺、店铺详情、加店、饭局、饭局详情、问饭搭子
  components/ 小票、转盘、卡片、评价表单
```

## 本地开发

```bash
pnpm install
cp .env.example .env   # 可不建，默认 dev 登录、无 AI
pnpm dev               # 后端 :8787，前端 :5173（/api 代理到后端）
```

首次打开填一个花名即可。空库会写入 12 家店的演示数据，`SEED_DEMO=0` 关闭。

检查：`pnpm typecheck`、`pnpm lint`、`pnpm build`。

## 部署到公司内网

```bash
cp .env.example .env   # 填身份接口和模型
docker compose up -d --build
```

数据在 `./data/fandazi.db`，备份这个文件即可。不用 Docker 时：`pnpm install && pnpm build && pnpm start`（Node ≥ 22.18）。

### 接公司身份接口

设 `AUTH_MODE=remote`。每个请求，服务端把浏览器带来的 `cookie` / `authorization`（`AUTH_FORWARD_HEADERS` 可改）原样转给 `AUTH_VERIFY_URL`：

- 返回 2xx 和 JSON：按 `AUTH_FIELD_ID` / `AUTH_FIELD_NAME` / `AUTH_FIELD_DEPT`（支持 `data.user.id` 这种路径）取出用户，自动建档；结果缓存 `AUTH_CACHE_SECONDS` 秒。
- 返回 401 / 403：视为未登录，前端跳到 `AUTH_LOGIN_URL`。

要让 cookie 能带过来，饭搭子需要和公司登录系统同域（或同一父域）部署。如果身份接口是别的形式（比如回调换 token），改 `server/auth.ts` 的 `remoteUser` 一个函数即可。

### 接公司模型

填 `AI_BASE_URL`（到 `/v1` 为止）、`AI_API_KEY`、`AI_MODEL`；网关需要额外请求头时用 `AI_EXTRA_HEADERS`。

## 当前状态

MVP，可运行。已验证：类型检查、构建、生产模式启动，dev 与 remote 两种身份模式（用模拟身份接口），AI 挑店、饭局补候选、流式对话（用模拟的 OpenAI 兼容接口），浅色 / 深色 / 手机宽度截图。

未做：真实公司身份接口与模型的联调、Docker 镜像实际构建（开发机未装 Docker）、图片上传、管理员删改内容、通知（饭局拍板后推送到企业 IM）。
