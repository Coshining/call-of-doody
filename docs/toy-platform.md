# B站 Toy 平台技术调研

本文整理 B站 Toy（网页互动内容发布平台）的定位、技术形态、包体限制、SDK 能力与发布流程，作为本项目在 Toy 上落地开发的参考。

> 标注说明：文中「已核实」来自 Toy 官方 GitHub 仓库（`github.com/bilibili/toy`）及官方 SDK 文档；「待复核」来自前期调研，具体以线上官方文档和创作中心最新规则为准。

## 1. 平台定位

Toy 是 B 站的网页互动内容发布平台：开发者把网页作品打包上传后，发布为站内可直接体验的互动程序。内容形态包括小游戏、小工具，以及「可玩、可测、可用、可看」的轻量互动作品。

它不是 B 站小游戏平台（见「与 B站小游戏的区别」）。

## 2. 技术形态与上传

- 上传物是一个 **ZIP** 包，包根目录（或唯一一级子目录）必须有 `index.html` 作为入口。
- 技术栈为 Web 技术：HTML、CSS、JavaScript、Canvas、WebGL/WebGL2（可配合 Three.js）、WebAudio、WebWorker、WASM 等。
- 通过 PC 端创作中心上传、更新、预览。
- SDK 会自动注入 `window.toy`，无需额外初始化；云端能力依赖父容器 RPC。`isSupport` 返回支持不等于已登录或握手成功，登录态需按接口返回单独判断。

## 3. 包体与内容限制（已核实）

- **入口 `index.html`：解压后体积硬上限 1MB**。超过则 `create` / `update` / `preview` 均被拒绝，报错码 `307000`。
  - 注意是「解压后体积」，压缩包再小也不影响这条判断。
  - 仅限入口这一个文件；包内其他 HTML 文档无 1MB 硬上限，但单文档 ≥12MB 会触发 WARN（能发但加载慢）。
- **整包 ZIP：50MB** 为常规上限，更大体积需在创作者设置里单独申请。
- **文件后缀白名单**：只允许白名单内的静态资源后缀，可执行文件与后端脚本会被自动过滤。
- **站外链接禁止**：作品内不得出现跳转站外的链接。
- **外部资源权限收紧**：外链 CDN、外部字体、外部统计、外部接口等默认受限并逐步收敛，不建议依赖。

## 4. 路径与路由（已核实）

- 页面运行在 `/toy/<slug>/` 子路径下，因此资源引用必须用**相对路径**；根绝对路径（`/xxx`）会导致白屏、404 或链接错乱。
- **hash 路由可用，history 路由会 404**。建议单页状态机配合 hash 路由，或不用路由。
- 页内锚点 `href="#section"` 已支持。
- 发布地址的 `slug` 一经确定不可修改；更新时在原管理页上传新 ZIP，保留原地址，重新走审核。

## 5. SDK 能力（window.toy）

### 5.1 排行榜（已核实）

- `submitScore({ board?, score })`：提交绝对分数，非增量。返回该榜位历史最高分。
  - `board`：榜位，固定 1~5，含义由作品自定义（如金币榜、关卡榜），缺省为 1。
  - `score`：整数，范围 `-16777216 ~ 16777215`（即 `-2^24 ~ 2^24-1`）。
  - 服务端只保留该用户在对应榜位的历史最高分，本次分数低于历史最高不会覆盖。
  - 需要登录；重复提交不覆盖成绩但消耗请求额度。
- `getRankList({ board?, period?, limit? })`：读取榜单。
  - `period`：`all` / `month` / `week` / `day`，默认 `all`。
  - `limit`：最多 100 条。
  - 返回 `rank`、`score`、`nickname`、`avatar`，游客可读。
- `getMyRank({ board?, period? })`：读取个人名次，返回 `ranked`、`rank`、`score`，需登录，是否上榜要看 `ranked`。
- 同分时先达成者排在前面；榜单按分数从高到低排列。

### 5.2 云存档（已核实）

- `getCloudStorage(keys?)` / `setCloudStorage(字典)` / `removeCloudStorage(keys)`。
- 私有存档，按当前玩家隔离，不会自动迁移到共享存档。
- key 由字母、数字、下划线、连字符组成，长度 1~128；`__` 前缀为平台保留，开发者不要使用。
- 单个 value 不超过 **1024 UTF-8 字节**，最多 **128 个 key**。
- 批量优先：一次 `setCloudStorage` 带多个键值对、一次 `getCloudStorage` 带多个 key，避免循环逐 key 调用。

### 5.3 共享存档（已核实）

- `getSharedStorage(storageId, keys?)` / `setSharedStorage(...)` / `removeSharedStorage(storageId, keys)`。
- 通过 `storageId` 标识一份全站共享数据，所有玩家可读同一份。
- `removeSharedStorage` 只删除当前玩家自己的值，不影响其他玩家；创建者在创作中心删除整个存档才会让所有玩家都取不到。
- 私有云存档的数据不会自动迁移到共享存档。

### 5.4 用户信息（已核实）

- `getUserProfile()`：返回 `nickname`、`avatar`，可选 `toyOpenId`。
- `toyOpenId` 不作为房间身份凭证使用。

### 5.5 频率限制（已核实）

- 上述云存档、共享存档、排行榜接口都有限流，触发时 SDK reject，错误 `type: 'http_error'`、`code: 307044`（请求过于频繁）。
- 建议：云存储当存档不当内存，只在结算、过关、页面隐藏等关键节点落盘；读结果本地缓存、不轮询；排行榜按事件提交一次；失败用指数退避重试并给玩家提示。

### 5.6 其他能力（待复核）

以下为前期调研所得，具体 API 名与用法以官方 SDK 文档为准：

- 视频互动（如三连解锁等）。
- 结果卡与分享。
- 站内跳转。
- 关注 / 粉丝身份读取。
- 外部服务访问（用于联机、自建后端；正式联机需单独开通「外部服务访问 / 自有 API」权限）。

## 6. 安全与审核关注点

- 默认不开放外部网络 / 联机，需要单独申请权限；未申请权限前不要依赖 XHR / WebSocket 直连外部服务。
- 社区常见自检项（非官方铁律，但有利于过审）：避免 `eval` / `new Function` / `document.write` / `atob` / `webdriver`；UGC 能力避免 `textarea`、`contenteditable`、文件上传、摄像头、麦克风。
- 发布前建议对照官方仓库 `skills/toy/references/content-checklist.md` 做一次内容预检，重点看绝对路径、hash/history 路由、构建产物与源码、封面、slug 等高频坑。

## 7. 分发入口

- 视频详情页下方挂载。
- Toy 广场。
- 搜索结果页的「AI 创作」Toy Tab。
- 「每周必玩」等运营位。

## 8. 发布与流量机制（待复核）

- 发布权限：千粉以上 UP 主可自助申请，其余提交审核。
- 核心流量路径：视频绑定 Toy 后申请推流。
- 其他入口：Toy 广场、每周必玩、官号联投（需 UP 主 ≥4 级且 ≥1000 粉）、AI 创造公开赛 / 每周推流扶持。

## 9. 与 B站小游戏的区别

B站小游戏（`miniapp.bilibili.com/small-game-doc`）是另一套体系，支持 Cocos、Laya、Egret、Unity 等导出的小游戏格式。Toy 与之不同，只接受 Web 技术打包的作品，规划时不要混用。

## 10. 参考链接

- 官方仓库：`https://github.com/bilibili/toy`
- 官方内容自检清单：`https://github.com/bilibili/toy/blob/main/skills/toy/references/content-checklist.md`
