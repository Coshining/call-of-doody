# TapTap 小游戏平台技术调研

本文整理 TapTap 小游戏的定位、技术形态、包体限制、SDK 能力、资质审核、分发与变现规则，作为本项目在 TapTap 平台落地开发的参考。

> 标注说明：文中「已核实」来自 TapTap 小游戏官方开发者文档（`developer.taptap.cn/minigameapidoc`，2026-12 检索）；「第三方」为行业报告或媒体数据，仅作规模参考；「待复核」需以最新开发者后台、官方文档和平台客服为准。

## 1. 平台定位

- TapTap 小游戏是 TapTap 平台推出的即点即玩游戏形态，玩家无需下载安装完整客户端即可开玩，并与 TapTap 社区深度联动（已核实）。
- 覆盖 Android、iOS、PC（Windows / macOS）多端宿主，PC 端是正式支持的运行环境，不只是移动端附赠（已核实）。
- 三种接入形态（已核实）：
  - UrhoX（TapTap 制造）：基于 Lua 的跨端原生引擎。
  - H5 小游戏：基于标准 Web 技术栈，适合已有 H5 项目快速上架。
  - 引擎包体：Unity、Cocos、Laya、Egret，接近原生性能，支持分包和底层设备能力。
- 分发同时享受 TapTap 传统游戏资源（首页推荐、排行榜、编辑推荐、搜索直达）和小游戏专属资源（独立「玩游戏 / 即点即玩」专区、跨端曝光、算法冷启动、流量互导、桌面快捷方式、社交裂变、平台活动）（已核实）。
- 平台用户以高意愿核心玩家为主，评分、评价和口碑对推荐权重影响大（已核实）。
- 规模参考（第三方）：据媒体引用心动公司年报数据，2025 年 TapTap 平均月活约 4497 万（待复核）。

## 2. 技术形态与接入方式（已核实）

### 2.1 H5 小游戏（本项目最值得优先评估）

- 标准 Web 技术栈：可使用 `window`、`document`、Canvas、WebGL、WebAudio、Fetch、WebSocket 等浏览器能力。
- 宿主会在页面加载阶段自动注入全局 `tap` 对象（`window.tap`），无需额外引入外部 SDK。
- 入口文件为根目录 `index.html`，所有静态资源建议使用相对路径，避免写死绝对域名或根路径。
- 本地浏览器开发时可用轻量 Mock 层模拟 `tap.*`，便于玩法独立运行。
- 与 Toy 的关系：同样是 Web 技术栈，核心逻辑和渲染代码有较高复用空间；但 Toy 注入 `window.toy`，TapTap 注入 `window.tap`，需要做平台适配层，且发布包结构与审核流程不同。

### 2.2 UrhoX（TapTap 制造）

- Lua 跨端原生引擎，支持 Android、iOS、PC。
- 已支持登录、激励视频、评价引导、流量互导、桌面快捷方式、好友关系、排行榜、成就、多人联机、TapDB。
- 暂未开放虚拟支付，云存档（TapCloudSave）暂未接入。

### 2.3 Unity / Cocos / Laya / Egret

- 使用 JS/TS 运行时或 Unity C# SDK，导出小游戏包（含 `game.js`、`game.json`），通过 TapTap 打包工具生成小游戏 `.zip`。
- H5 包体与引擎小游戏包体属于不同上传通道，不能混用接口或跨通道重复开通。
- 引擎包体才支持移动端底层硬件、蓝牙、TCP/UDP、离线模式、分包加载等原生运行时能力；H5 走标准 Web 资源加载与网络协议。

### 2.4 H5 能力边界（已核实）

| 能力 | H5 支持情况 | 注意事项 |
| --- | --- | --- |
| 登录态 | Android / iOS / PC 全支持 | `tap.login` 换 code，服务端走 code2Session |
| 激励视频 | Android / iOS / PC 全支持 | 唯一支持的广告类型 |
| Banner / 插屏 / 原生模板 | 不支持 | PC H5 调用非激励广告返回 errno=100 |
| 虚拟支付 IAP | 不支持 | 仅 Unity 引擎开放，H5 不要展示支付入口 |
| 排行榜 / 成就 / 云存档 / 多人联机 | 全端支持 | 与 JS 引擎 API 签名一致 |
| 评价引导 | 全端支持 | 主动强引导 + 宿主自动弱引导 |
| 流量互导 | 全端支持 | 单会话成功 1 次，最多 4 款同厂商游戏 |
| 桌面快捷方式 | Android / Windows 支持 | iOS 跳 Safari 手动添加且无系统检测；macOS 不支持 |
| 分享面板 | 三端支持 | 分享模板需后台配置并审核 |
| 好友关系 TapRelation | Android / iOS 支持 | PC H5 暂不支持，需降级 |
| TapDB 数据分析 | Android / iOS 支持 | PC H5 暂不支持，需方法存在性判断 |
| 蓝牙 / TCP / UDP / 分包 / 离线模式 | 不支持 | 走标准 Web 能力 |

## 3. 包体与上传限制

### 3.1 包体大小（存在官方口径差异，需复核）

- TapTap 开发概览页写明「目前限制整包大小不超过 60M」。
- TapTap 小游戏审核规范 5.2.2 写明「小游戏包体大小限制为 20MB 以下」，原文针对 TapTap 打包工具生成的 zip。
- H5 通道的实际大小上限以后台和 `@taptap/cli` 上传校验为准；建议首版按不超过 20MB 做预算，资源紧张时优先压缩首屏。

### 3.2 H5 打包与上传（已核实）

- 入口为根目录 `index.html`，静态资源使用相对路径。
- 首屏关键资源与后续关卡资源拆分，图片压缩、按需加载，提升点击到首帧的启动率。
- 上传工具：`@taptap/cli`（命令名 `taptap-cli`），要求 Node.js 16 及以上。
- 登录授权：`taptap-cli auth login`、`taptap-cli auth status`、`taptap-cli identity list-games`。
- 上传示例：`taptap-cli package upload --app-id <appId> --file ./dist/minigame-v1.0.0.zip --version 1.0.0`。
- 版本号必须为 `x.y.z` 三段整数且严格递增，不可与已上线或审核中的版本号重复。
- 上传后用 `taptap-cli package status --app-id <appId>` 查询解析状态和自测入口。
- 横竖屏与安全区：监听 `resize`，适配移动端刘海屏、底部安全区和 PC 窗口尺寸，避免核心交互按钮被右上角宿主胶囊菜单遮挡。

## 4. SDK 能力（window.tap / tap.*）

### 4.1 登录态（已核实）

- 客户端调用 `tap.login()` 获取临时登录凭证 code，传给开发者服务器。
- 服务端调用 `code2Session` 换取 `openid`、`unionid`、`session_key`。
- `tap.checkSession()` 检查登录态；`session_key` 只能保存在服务端，不能下发客户端。
- 全端回调字段统一为 `errno + errMsg`。

### 4.2 排行榜 TapLeaderboard（已核实）

- 在开发者中心「游戏服务 -> 游戏排行」创建榜单，配置排序方式（降序/升序）、重置周期（日/周/月/永久）、计算方式（推荐保留历史最高分）、测试白名单。
- 通过 `tap.getLeaderboardManager()` 获取管理器。
- 常用接口：`submitScores`（一次 1 至 5 条）、`openLeaderboard`（打开原生排行榜 UI）、`loadLeaderboardScores`（用 `continuationToken` 分页）、`loadCurrentPlayerLeaderboardScore`。
- 支持 Android、iOS、PC Windows/macOS；UrhoX、H5、Unity、Cocos、Laya、Egret 均支持。
- 好友榜 `collection: "friends"` 需提前声明好友关系隐私权限；PC H5 不支持好友关系。

### 4.3 云存档 TapCloudSave（已核实）

- 通过 `tap.getCloudSaveManager()` 和 `tap.getFileSystemManager()` 使用。
- 双层存储：先写入本地文件系统（`tapfile://`，推荐 `tap.env.USER_DATA_PATH`），再调用 `createArchive`、`updateArchive` 同步云端。
- 其他接口：`getArchiveList`、`getArchiveData`、`getArchiveCover`、`deleteArchive`、`writeFile`、`readFile`。
- 限制：单个存档最大 10MB；每分钟最多上传 1 次；存档名不能含空格或中文；服务端业务错误码 400000 至 400009，三端一致。
- 支持 Android、iOS、PC Windows/macOS；UrhoX 暂未接入。

### 4.4 广告变现（已核实）

- H5、UrhoX 和 PC 端仅支持激励视频；Banner、插屏、原生模板仅 Android/iOS 的引擎包体支持。
- H5 创建激励视频：`tap.createRewardedVideoAd({})`，无需传 `adUnitId`；Cocos/Laya/Egret/Unity 仍需传广告位 ID。
- 只有 `onClose` 回调中 `isEnded === true` 才发放奖励；`show()` 失败可 `load()` 后重试。
- iOS 的 `errCode` 为字符串，Android/PC 为数字，建议统一 `Number(...)` 后判断。
- 激励视频组件为单例，整个小游戏生命周期内复用。
- 广告接入需在开发者中心「商店 -> 小游戏广告」申请开通；H5 和 UrhoX 无需传 `adUnitId`。

### 4.5 支付（已核实）

- 虚拟支付（IAP）当前仅 Unity 引擎正式开放，支持 Android、iOS、PC Windows/macOS。
- H5、UrhoX、Cocos、Laya、Egret 暂未开放 IAP，H5 游戏不要展示任何支付入口。
- 接入 IAP 必须有《网络游戏出版物号核发单》（版号），并申请开通权限、完成企业财务认证。
- 支付模式：TapTap 点券（1 元 = 10 点券）或直购；跨模式切换有 180 天冷却期。
- iOS 直购单件商品限 1 至 7000 元，首次直购触发 Apple 年龄声明校验（DAR）；未成年人按防沉迷规则限额。
- 必须通过服务端异步回调或查单结果发货，并对重复通知做幂等处理。

### 4.6 社交、评价与增长能力（已核实）

- 分享面板：三端支持，自定义分享文案需在后台或 CLI 创建并审核通过。
- 好友关系 TapRelation：Android/iOS 支持，PC H5 暂不支持；拉取好友列表或好友榜前需声明隐私权限并获用户授权。
- 多人联机 TapOnlineBattle：全端全引擎支持（含 H5）；`SendCustomMessage` 与 `UpdateRoomProperties` 共享每秒 15 次限制。
- 评价引导：`tap.requestReview` 主动强引导，单会话最多成功 1 次，已评价自动拦截，约 1 秒防抖；宿主还会自动展示弱引导，无需代码接入。
- 流量互导：`tap.navigateToMiniProgram`，单会话最多成功展示 1 次，最多展示 4 款同厂商已上架小游戏，PC 端支持。
- 桌面快捷方式：`tap.createHomeScreenWidget`、`tap.hasHomeScreenWidgetAndPinned`；Android 支持检测，iOS 跳 Safari 手动添加且无系统级检测，Windows 支持，macOS 返回 1518006。
- 成就系统 TapAchievement：全端全引擎支持。
- TapDB：Android/iOS 全引擎支持；PC H5 不支持，调用前需做降级。
- 其他：游戏推荐弹窗、游戏内打开另一款小游戏、返回来源小游戏、流量互导数据看板等。

## 5. 资质、备案与审核

### 5.1 开发者入驻（已核实）

- 注册开发者：只需 TapTap 账号和基础厂商信息，无需审核，但只能创建最多 2 个未发布游戏，不能提交审核，游戏和厂商不对玩家展示。
- 认证开发者：个人或企业主体，需提交身份或营业执照、认证公函等材料，审核约 2 个工作日；只有认证开发者才能上线运营。
- 厂商名称不得使用低俗烂梗、擦边内容、占位符；个人开发者不得使用企业名称。

### 5.2 小游戏前置备案（已核实）

- 所有计划在中国大陆上架的 TapTap 小游戏（含 UrhoX、H5、Unity、Cocos、Laya、Egret）上线前都必须完成小游戏前置备案，整合了原小游戏备案与 ICP 核准流程。
- 入口：开发者中心「商店 -> 小游戏管理 -> 小游戏资质 -> 小游戏前置备案」。
- 流程：填写核准资料 -> 电子化核验 -> 提交审核。
- 材料：开发者认证、小游戏包体、软件著作权人、游戏内容介绍说明（有版号可直接上传版号）、小游戏负责人信息、身份核验材料、补充材料（授权书、不涉及前置审批承诺书等）。
- 电子化核验：运营负责人用微信或支付宝扫码，预计约 10 分钟。
- 时效：全程预计 20 个工作日；初审预计 12 至 16 个工作日；工信部短信核验需在收到后 24 小时内完成。
- 通过后可查看服务核准号、主办单位名称、服务名称。

### 5.3 资质与物料（已核实）

- 资质：软著、ICP 核准信息；内购必须有版号，无版号不得含内购；授权链需完整、独家、可追溯。
- 实名认证与防沉迷：需真实有效接入，限制未成年人时长与付费。
- 信息标识：需在界面中增加适龄提示及防沉迷说明。
- 宣发物料：
  - 横版宣传图 1920×1080，2MB 以内，1 张，图片上只能有游戏名称或 LOGO。
  - 方形宣传图 1440×1440，2MB 以内，1 张，图片上只能有游戏名称或 LOGO。
  - 实机截图不低于 1280×720，单张 2MB 以内，至少 3 张。
  - 实机录屏 1 个，横版 16:9 且不低于 1280×720，或竖版 9:16 且不低于 720×1280，500MB 以内，H.264/H.265。
  - 未按要求配置物料将无法通过审核或受到分发流量限制。

### 5.4 内容与审核红线（已核实）

- 必须符合中国法律法规；不得含涉政、涉赌、暴力血腥、色情低俗、宗教民族仇恨、侵权、同人、破解盗版等内容。
- 内容规范明确禁止「猎奇、自残、虐待动物或真实刑具相关的玩法」，以及低俗文案、挑逗性音效、性暗示、过度恐怖或引人不适内容。
- 禁止简单网站页面打包、套用模板、核心功能依赖第三方应用或跳转网页、同质化或重复上传。
- 禁止赌博、博彩、实物奖励、现金奖励、网赚玩法；抽奖需公示概率和保底规则。
- UGC：自定义文本需自行实现内容过滤；禁止开放用户自定义图片上传。
- 广告：不得模仿系统通知、强制展示、捆绑下载、无法关闭；广告需标明「广告」。
- 首次启动体验：首次启动 60 秒内或 1 个关卡内不设置任何广告；首次启动 120 秒内或 3 个关卡内不设置超过 1 条会强制中断游戏进程的全屏广告。
- 评价：禁止好评返利、诱导高分、自绘假评分拦截；违规将面临评价折叠、评分屏蔽或流量限权。
- 分享：禁止强制分享才能继续、虚假中奖、骚扰式反复弹窗邀请。
- 隐私：首次收集数据前需弹窗明示并允许拒绝；仅收集必要信息；拒绝授权后不得阻断核心玩法；HTTPS 传输；第三方 SDK 需在隐私协议中列明。

### 5.5 本作题材风险

- TapTap 内容规范明确禁止猎奇玩法和引人不适内容，审核规范也禁止低俗、色情、血腥暴力内容；排泄物主题和「屎命召唤」谐音名存在被判定猎奇或低俗的风险。
- TapTap 用户以核心玩家为主，对恶搞、独立游戏的接受度可能高于大众平台，但审核仍以书面规范为准，不能把社区口味当作过审依据。
- 建议：强卡通化、非写实、彩色化、表情化；避免真实排泄物特写、恶心音效、脏话、性暗示；准备替代名称与宣传口径，并在投入前通过工单或对接运营确认题材边界。

## 6. 分发与流量（已核实）

- 共享资源：首页推荐、排行榜、编辑推荐、搜索直达。
- 小游戏专属：独立「玩游戏 / 即点即玩」专区、iOS 与 PC 端即点即玩曝光、算法推荐、跨端优势。
- 新游冷启动：2024 年 1 月 1 日及以后首次上线的小游戏，首次开放预约和首次开放游玩各获得一次为期 3 天的首页推荐曝光倾斜；按曝光转化率动态调整；版本更新、重复发布或切换启动模式不再享受。
- 站内资源：今日游戏、排行榜、分类标签、预约里程碑、活动与公告、详情页标签。
- REP 流量置换平台：通过带来新增、举办站内活动、软著授权等方式获得流量资源。
- 软著授权：最高可获 1.2 万元专项流量包奖励。
- 平台活动：定期提供站内流量、开发扶持基金、站外投放曝光等奖励。
- 评价增长：真实高分评价和活跃口碑影响首页推荐权重、点击转化率和长线自然流量。
- 社交裂变：分享卡片、好友关系、好友排行榜、组队邀请；分享面板全端支持，好友关系 PC H5 不支持。
- 流量互导：同厂商多款已上架小游戏可在游戏内互相推荐，单会话成功 1 次，最多展示 4 款。
- 桌面快捷方式：Android、iOS、Windows 回流；macOS 不支持。

## 7. 变现（已核实）

### 7.1 IAA 广告变现

- 通过 Dirichlet 广告联盟和开发者中心广告能力接入；采用 Bidding + Waterfall 混合竞价，已支持穿山甲、优量汇等主流广告网络。
- 平台零分成：开发者获得 100% 现金分成，个人开发者与企业主体均可接入。
- H5、UrhoX、PC 端仅支持激励视频；插屏、Banner、原生模板仅 Android/iOS 的引擎包体支持。
- 补量政策：合规接入的变现流量，每产生 1 元广告变现可折算配套约 4 至 6 个 TapTap 首页推荐曝光，D+1 自动结算补量。
- 结算：每月 28 日更新上月广告结算收益；最低提现门槛 100 元；申请提现后约 7 个工作日到账；个人主体预扣预缴个税，企业按结算流程开票打款。
- 运营红线：激励视频必须用户主动点击，看完立即发奖；插屏只在关卡或结算自然停顿点，间隔不低于 2 分钟；广告加载失败需平滑跳过。

### 7.2 IAP 内购变现

- 仅 Unity 引擎开放，H5、UrhoX、Cocos、Laya、Egret 暂不支持。
- 必须有版号，并完成企业财务认证。
- 支持 TapTap 点券和直购两种收银台模式；支持 Android、iOS、PC。
- 商品需后台创建并提审，通常 1 至 3 个工作日；价格按人民币录入。
- 服务端异步发货，必须幂等；支持沙箱测试账号和 CLI 就绪检查。

### 7.3 对 H5 项目的结论

- H5 项目在 TapTap 只能走 IAA，不能做内购；激励视频是唯一广告形态。
- 对《屎命召唤》这类轻量搞怪游戏，IAA 足够支撑复活、加时、双倍产量、皮肤解锁等变现点，且平台零分成、个人开发者可接入。

## 8. 发布流程（已核实）

1. 注册 TapTap 开发者账号，完成认证开发者入驻（约 2 个工作日）。
2. 创建小游戏，完善游戏资料、简介、图标、宣传图、截图、录屏等物料。
3. 准备软著、ICP 核准材料、负责人信息等，提交小游戏前置备案（约 20 个工作日，建议最早启动）。
4. 使用 `@taptap/cli` 上传 H5 或引擎包体，获取自测入口。
5. 开发版自测：手机 TapTap 扫码、PC TapTap 客户端开发入口、VS Code TapTap MiniGame Debugger、Chrome DevTools、Safari 或 vConsole。
6. 在开发者中心选择版本，点击「提审」，补全未发布版本信息，按目标平台（Android / iOS / PC）选择正式上线并提交审核。
7. 审核通过后按设定时间上线；审核中不可编辑，可撤销；审核失败可修改后重新提交。
8. 上线后通过数据看板、评价运营、REP、平台活动、流量互导、桌面快捷方式持续获量与留存。

## 9. 对本项目《屎命召唤》的对接建议

- 技术路线优先级：TapTap H5 是 Toy 之后改造成本最低的平台。核心玩法、渲染和资源可复用 Web 版本，只需增加 `window.tap` 适配层和 H5 打包脚本。
- 平台适配层建议：抽象 `PlatformAdapter`，分别实现 Toy 的 `window.toy` 和 TapTap 的 `window.tap`；统一排行榜、云存档、激励视频、分享、评价、生命周期和用户信息接口；本地浏览器提供 Mock 实现。
- 输入层：按现案实现手机竖屏双手触屏操作，左手节奏判定区监听点击或长按，右手塑形区监听按住拖动、上下或左右滑动和快速横划，使用 Pointer Events 或 Touch Events 并处理多点触控；监听 `resize` 适配安全区。H5 在 PC 端可额外监听标准键盘、鼠标和滚轮事件作为延展，但核心玩法不依赖键鼠。
- 变现：首发走 IAA，接入 TapTap 激励视频（复活、加时、双倍产量、解锁图鉴），平台零分成；H5 不支持 IAP，不要设计付费入口。
- 排行榜：使用 TapTap 原生排行榜，配置「单次最长」「单局总产量」「最粗纪录」等榜单，保留历史最高分，支持日/周/月/总榜。
- 云存档：使用 TapCloudSave 保存最高分、关卡进度、图鉴解锁和设置；单存档 10MB 足够，注意每分钟最多上传 1 次，只在结算、过关、页面隐藏等关键节点同步。
- 传播与留存：接入评价引导（通关或破纪录后触发，单会话 1 次）、分享面板、桌面快捷方式（Windows 与 Android 重点做，macOS 隐藏入口）、流量互导（若后续有多款小游戏）。
- 审核与周期：软著和前置备案约 20 个工作日，是上线关键路径；物料要求明确，建议在开发早期同步准备。题材存在猎奇/低俗判定风险，先做卡通化和替代命名方案，并通过工单确认边界。
- 包体：按不超过 20MB 做首版预算，首屏资源与后续关卡拆分；上传前用 CLI 的 `--dry-run` 预检，实际限制以后台校验为准。

## 10. 与 Toy 的核心差异

| 维度 | B站 Toy | TapTap 小游戏（H5） |
| --- | --- | --- |
| 作品形态 | 网页 ZIP，入口 `index.html` | H5 静态产物 ZIP，入口 `index.html` |
| 运行环境 | PC 浏览器 Web 容器 | Android / iOS / PC（Windows、macOS）宿主 Web 容器 |
| 能力入口 | `window.toy` | `window.tap` |
| 包体限制 | 入口 HTML 解压后 1MB；整包 50MB | 开发概览 60M，审核规范 20MB（以后台为准） |
| 排行榜 | `submitScore` / `getRankList` / `getMyRank` | `tap.getLeaderboardManager()` 原生排行榜 |
| 云存档 | `getCloudStorage` / `setCloudStorage`，单值 1024 字节 | `tap.getCloudSaveManager()`，单存档 10MB，每分钟 1 次 |
| 广告 | 无原生广告体系（待复核） | 仅激励视频，平台零分成 |
| 内购 | 无 | H5 不支持，仅 Unity 引擎且需版号 |
| 资质 | 相对宽松 | 认证开发者、软著、ICP 核准、前置备案、实名防沉迷 |
| 分发 | 视频挂载、Toy 广场、每周必玩 | 首页推荐、排行榜、即点即玩专区、搜索、冷启动、REP、平台活动 |
| 审核重点 | 外链与内容自检 | 内容导向、物料规范、广告规范、隐私、防沉迷、备案 |

## 11. 参考链接

- 小游戏介绍：`https://developer.taptap.cn/minigameapidoc/quick-start/guide/minigames-intro/`
- 跨端与多引擎能力支持矩阵：`https://developer.taptap.cn/minigameapidoc/dev/engine/capability-matrix/`
- H5 引擎适配：`https://developer.taptap.cn/minigameapidoc/dev/engine/h5-adaptation/`
- 开发概览：`https://developer.taptap.cn/minigameapidoc/dev/tutorial/overview/`
- 开发者注册与登录：`https://developer.taptap.cn/minigameapidoc/quick-start/guide/registration-login/`
- 小游戏前置备案：`https://developer.taptap.cn/minigameapidoc/quick-start/guide/pre-filing/`
- 宣发物料指引：`https://developer.taptap.cn/minigameapidoc/quick-start/guide/game-publish/material/`
- 版本提审：`https://developer.taptap.cn/minigameapidoc/quick-start/guide/game-publish/version/`
- 小游戏审核规范：`https://developer.taptap.cn/minigameapidoc/tap-operation/operation-standards/review-standards/`
- 小游戏内容规范：`https://developer.taptap.cn/minigameapidoc/tap-operation/operation-standards/content-standards/`
- 小游戏广告审核规范：`https://developer.taptap.cn/minigameapidoc/tap-operation/operation-standards/minigame-ad-policy/`
- 小游戏自审自查标准：`https://developer.taptap.cn/minigameapidoc/tap-operation/operation-standards/self-review-standards/`
- 零成本获取自然流量：`https://developer.taptap.cn/minigameapidoc/quick-start/guide/operation-guide/organic-growth/`
- 获得曝光：`https://developer.taptap.cn/minigameapidoc/tap-operation/operation/basic-operation/exposure/`
- 流量互导与导流：`https://developer.taptap.cn/minigameapidoc/tap-operation/ecosystem-overview/cross-promotion/`
- 桌面快捷方式与回流：`https://developer.taptap.cn/minigameapidoc/tap-operation/ecosystem-overview/desktop-retention/`
- 评分与评价增长：`https://developer.taptap.cn/minigameapidoc/tap-operation/ecosystem-overview/review-growth/`
- 社交裂变与好友关系：`https://developer.taptap.cn/minigameapidoc/tap-operation/ecosystem-overview/social-relation/`
- IAA 广告变现：`https://developer.taptap.cn/minigameapidoc/quick-start/monetization/IAA-game/`
- IAP 内购变现：`https://developer.taptap.cn/minigameapidoc/quick-start/monetization/IAP-game/`
- 排行榜接入：`https://developer.taptap.cn/minigameapidoc/dev/tutorial/open-capabilities/leaderboard-tutorial/`
- 云存档接入：`https://developer.taptap.cn/minigameapidoc/dev/tutorial/open-capabilities/cloud-save-tutorial/`
- 激励视频广告：`https://developer.taptap.cn/minigameapidoc/dev/tutorial/open-capabilities/ad/rewarded-video-ad/`
- 登录态管理：`https://developer.taptap.cn/minigameapidoc/dev/tutorial/open-capabilities/login-management/`
- 评价引导：`https://developer.taptap.cn/minigameapidoc/dev/tutorial/open-capabilities/review-guide/`
- CLI 安装与快速开始：`https://developer.taptap.cn/minigameapidoc/dev/engine/cli-guide/cli-setup/`
- 小游戏包体上传与自测：`https://developer.taptap.cn/minigameapidoc/dev/engine/cli-guide/package-upload/`
- 真机与 PC 调试：`https://developer.taptap.cn/minigameapidoc/dev/dev-support/debugging/`
