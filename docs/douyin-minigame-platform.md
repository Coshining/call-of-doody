# 抖音小游戏平台技术调研

本文整理抖音小游戏（字节跳动小游戏）的定位、技术形态、包体限制、SDK 能力、资质审核、分发与变现规则，作为本项目在抖音平台落地开发的参考。

> 标注说明：文中「已核实」来自抖音开放平台官方文档（`developer.open-douyin.com`，2026-12 检索）；「第三方」为行业报告或媒体数据，仅作规模参考；「待复核」需以最新开发者后台、官方文档和平台客服为准。

## 1. 平台定位

- 抖音小游戏是基于抖音生态的轻量化游戏应用，主打即点即玩、无需下载安装，支持横竖屏和多宿主运行（已核实）。
- 一次开发可逐步上线抖音、抖音极速版、今日头条、西瓜视频、火山、番茄小说、红果短剧等字节系宿主，具体可用宿主以后台为准（已核实）。
- 核心分发逻辑是内容驱动：短视频挂载、直播小摇杆、首页侧边栏、小游戏中心、搜索、达人推广和推荐流直玩（已核实）。
- 变现模式为 IAA（广告）和 IAP（内购）并行；内购需要版号，纯广告小游戏不需要版号（已核实）。
- 规模参考（第三方）：QuestMobile 数据显示，2025 年 8 月抖音小游戏 MAU 约 1.71 亿；2025 抖音小游戏生态大会披露大盘 DAU 同比 +120%、收入同比 +100%、达人供给同比 +350%（平台口径，媒体转引，待复核）。

## 2. 技术形态与运行环境（已核实）

- 普通小游戏采用 JavaScript 小游戏运行时，必要文件为 `game.js`、`game.json`、`project.config.json`。
- 运行环境不是浏览器：没有 BOM 和 DOM，没有 `window`，全局对象为 `GameGlobal`，平台能力通过 `tt.*` 调用。
- 从 H5 迁移时，需要自行实现 `window` 等兼容层；使用 Cocos、Laya、Egret 等引擎导出的小游戏包通常自带 adapter。
- 支持 Canvas 2D、WebGL、WebAudio、WebWorker、WASM、定时器和 `requestAnimationFrame`。
- 支持引擎：Cocos、Laya、Egret 和原生 JS；Unity 走单独的 Unity 小游戏方案，分 Native 和 WebGL 两条路线，使用 C# SDK（已核实）。
- 普通小游戏与 Unity 小游戏的方案在创建后不可互转，选型前需确定（已核实）。
- 与 Toy 的区别：抖音不是网页托管平台，不能直接上传 `index.html` 形式的 H5 包；需要按小游戏工程结构改造或由引擎导出小游戏包。

## 3. PC 端与键鼠能力（可选延展，已核实）

本项目现案是手机竖屏、双手触屏操作：左手负责节奏点击或长按，右手负责拖动、滑动塑形和快速横划。抖音移动端触摸是主路径；PC 端键鼠能力作为后续延展了解。

### 3.1 PC 抖音小游戏

- 支持 Windows 抖音客户端 6.8.0 及以上；Mac 抖音暂不支持。
- 支持方案：普通小游戏（Cocos、Laya、Egret、原生）和 Unity WebGL；不支持 Unity Native。
- 接入条件：提审时包含抖音端且审核通过的虚拟支付类小游戏会自动接入；暂不支持纯广告类游戏和云游戏。
- 入口：Windows 抖音左侧菜单栏的小游戏入口，或直接搜索游戏名。
- 环境判断：`tt.getSystemInfoSync().appName` 在 PC 抖音返回 `douyin_web`，`platform` 返回 `windows` 等系统值。
- PC 端已支持键盘、鼠标、滚轮、光标样式和指针锁定相关接口：`tt.onKeyDown`、`tt.onKeyUp`、`tt.onMouseDown`、`tt.onMouseUp`、`tt.onMouseMove`、`tt.onWheel`、`tt.setCursor`、`tt.requestPointerLock`、`tt.isPointerLocked`、`tt.exitPointerLock`。
- PC 端不支持或表现不同的能力：广告接口不可用；订阅、收藏、录屏分享、分享转发、群聊、日历、扫码、侧边栏、震动、陀螺仪、罗盘、麦克风、相机、人脸/手势识别均不支持。
- PC 支付：`tt.requestGamePayment` 可用，但只支持钻石支付；结算按安卓端内购消费总额规则处理。

### 3.2 PC 直播伴侣小游戏

- 适用 Windows 直播伴侣 8.2.0 及以上，面向主播开播场景。
- 发布发行人直播任务的小游戏必接；入口在直播伴侣的「游戏玩法」。
- 支持普通小游戏和 Unity WebGL，同样不支持 Unity Native。
- 直播伴侣上的小游戏为无广模式：广告请求默认返回成功并下发奖励，但支付能力仍在建设中。
- 同样提供键盘、鼠标、滚轮和光标接口；键盘能力文档标注基础库 3.54.0+。
- 直播伴侣入口场景值为 `029003`，`appName` 为 `Douyin`、`platform` 为 `windows`。

### 3.3 对本项目的含义

- 移动端抖音以 `tt.onTouchStart`、`tt.onTouchMove`、`tt.onTouchEnd`、`tt.onTouchCancel` 为主，正好对应现案的竖屏双手拇指操作。
- 鼠标事件会自动转换为触摸事件，但不能反过来替代多点触控；双手同时操作需要按多点触控设计，并避免依赖 PC 端鼠标悬停、滚轮和指针锁定。
- PC 抖音和 Windows 直播伴侣能承载键盘 + 鼠标玩法，但 PC 抖音自动接入要求虚拟支付类游戏（需要版号），纯 IAA 游戏目前走不通。
- 现实路径是：先做移动端竖屏触屏版本拿 IAA 流量；PC 键鼠映射作为可选延展，等取得版号或走直播伴侣主播场景时再启用。

## 4. 包体与上传限制（已核实）

- 未配置分包：小游戏代码包总大小上限 20MB。
- 配置分包后：整包不超过 20MB，开通虚拟支付后不超过 30MB；单个主包不超过 4MB；单个分包不超过 20MB，开通虚拟支付后不超过 30MB。
- 开放数据域文件或目录不超过 4MB。
- 上传文件需在后缀白名单内（常见资源类型如 png、jpg、mp3、mp4、json、ttf、woff、wasm、zip 等）；不包含 `index.html` 这类网页入口。
- IDE 计算包体时不计入 Unix 隐藏文件和目录、`node_modules`、`js.map`。
- 测试版本最多同时保留 25 个：默认通道 1 个，通道 1 至 24 各 1 个；上传新版本会覆盖所选通道的旧测试版。
- 使用网络能力必须在后台配置安全域名：request、socket、uploadFile、downloadFile 合法域名，协议必须为 `https://` 或 `wss://`。

## 5. SDK 能力（tt.*）

### 5.1 登录与用户

- `tt.login` 获取登录凭证，`tt.checkSession` 检查登录态；服务端换取用户身份。
- 提供用户信息、关注抖音号、客服会话、订阅消息、添加到桌面等开放能力，具体接口以 API 概览为准。

### 5.2 游戏排行榜（已核实）

- `tt.setImRankData` 写入玩家排行数据；`tt.getImRankList` 拉起平台原生排行榜 UI；`tt.getImRankData` 读取排行数据。
- `tt.getImRankList` 支持 `rankType`：`day`、`week`、`month`、`all`；支持 `relationType`：`default`（好友榜和总榜）、`all`（总榜）、`friend`（好友榜）。
- 支持 `dataType`：`0` 为数值排序，`1` 为枚举排序；支持 `zoneId`，除 `default` 和 `test` 外最多再建 10 个自定义分区。
- 数值从大到小排序，同分按写入时间从早到晚排序；调用前需要先 `tt.login`。
- 开放数据域提供关系链数据能力：`tt.setUserCloudStorage`、`tt.getUserCloudStorage`、`tt.removeUserCloudStorage`、`tt.getOpenDataContext`。
- 开放数据限制：value 必须是字符串；每个用户在每个游戏最多 128 个 key-value；单个 key+value 不超过 1024 字节；单个 key 不超过 128 字节。

### 5.3 存档与后端

- 本地存储可用小游戏数据缓存 API。
- 私有云存档没有类似 Toy 的独立 `setCloudStorage` 接口；官方推荐使用「抖音云」托管、云数据库或自建 HTTPS 后端。
- 注意区分：`tt.setUserCloudStorage` 是开放数据域的关系链数据，不是私有云存档。

### 5.4 广告（已核实）

- 支持激励视频、Banner、插屏三种广告组件，对应 `tt.createRewardedVideoAd`、`tt.createBannerAd`、`tt.createInterstitialAd`。
- PC 抖音暂不支持广告，调用会返回不支持错误；直播伴侣上广告自动完成并下发奖励。
- 广告需由用户主动触发激励视频，不得自动弹出、诱导误点、未看完发奖或看完不发奖。

### 5.5 支付（已核实）

- `tt.requestGamePayment` 支持游戏币购买和道具直购（`goodType: 2`）。
- 支持平台参数：`android`，以及可选的 `windows`（PC 端）；iOS 不支持虚拟支付。
- PC 端仅支持钻石支付；Android 支付需用户登录并完成实名认证，受未成年人防沉迷充值限额约束。
- 内购小游戏必须有版号；停止运营需提前 60 日公示并提交下架申请。
- 开发者需以服务端支付结果回调为准发货，建议传入 `customId` 和 `extraInfo` 并在异常时主动查单。

### 5.6 分享、录屏与增长能力（已核实）

- 分享：`tt.shareAppMessage`、`tt.showShareMenu` 等；PC 暂不支持分享转发。
- 录屏：`tt.getGameRecorderManager` 支持自动录屏、手动录屏、高光裁剪和录屏分享；PC 暂不支持。官方建议发布视频控制在 15 至 30 秒，录屏最长 300 秒，低于 3 秒提示失败。
- 侧边栏复访：必接能力，通过 `tt.navigateToScene` 引导用户从抖音首页侧边栏回访；官方口径平均提升次日留存 12%+、7 日留存 8%+。
- 互推资源位：游戏推荐组件可在游戏内推荐其他已上线小游戏，广告填充不足时也可作为兜底。
- 推荐流直玩：通过预加载在推荐流直接进入游戏，支持获客和复访。
- 订阅消息、添加到桌面、关注抖音号、群聊、公会群等能力可按需接入。
- UGC 文本输入必须接入敏感词检测；内购游戏必须接入客服能力。

## 6. 资质、备案与审核

### 6.1 入驻与资质（已核实）

- 创建小游戏前需完成抖音开放平台账号注册、主体认证和对公验证。
- 计算机软件著作权登记证书（软著）是准入资质：软著需真实可查，著作权人需与平台主体一致或提供授权证明；同一软著仅支持一款在线小游戏；小游戏名称需与软著名称一致。
- 版号：内购必需，名称、运营单位、游戏类型（移动端）需一致；无版号游戏不得包含内购计费。
- 授权证明：主体不一致时需提供授权书，授权期限剩余需大于 3 个月，企业需加盖鲜章。
- 名称、软著、版号等材料每年可修改 2 次；名称或资质变更后需重新进行小游戏备案和 ICP 备案。

### 6.2 备案（已核实）

- 小游戏备案：待上线小游戏完成基础信息审核和版本提审审核后，由平台自动申报；存量已上线小游戏按后台流程补交。
- 已有广电总局版号批文的游戏无需重复申请小游戏备案。
- 备案审核关注名称、内容导向、材料实质性和截图完整性；名称不能使用生造词、谐音梗、不规范汉字、不良网络用语。
- ICP 备案/核准：名称变更后需重新办理，只有备案通过后新名称、软著、版号才在线上生效。
- 有版号的在运营游戏需按中宣部要求完成防沉迷实名认证系统渠道绑定（平台统一社会信用代码 `911101085923662400`）。

### 6.3 内容与运营红线（已核实）

- 禁止违法违规、涉政、涉赌、色情低俗、暴力血腥、恐怖、封建迷信、侵权、同质化或模板化游戏。
- 内容规范明确禁止「涉及猎奇游戏玩法/内容，或其他引人不适内容」；行为规范同样将恐怖、猎奇、引人不适列为违规。
- 禁止脏话、侮辱性手势、不文明内容；禁止现金奖励、实物抽奖、网赚、诱导消费和第三方引流。
- 禁止 iOS 虚拟支付；禁止无版号内购；禁止无法调起支付、商品价格不一致、内购无客服入口。
- 游戏开始前需展示批准文号、出版物号、著作权登记号（如有）和《健康游戏忠告》，并完成适龄提示。
- 禁止强制授权、反复弹窗、非必要权限；隐私政策和用户协议需合规。
- 禁止视觉上可点击但无反应的按钮、按钮重叠、黑屏白屏闪退；要求持续运行 10 分钟以上无问题。
- 录屏、分享、广告不得造假或强制诱导；激励视频必须看完再发奖。

### 6.4 本作题材风险

- 《屎命召唤》的排泄物主题和「使命召唤」谐音梗，在抖音侧至少触碰三类风险：名称谐音梗、猎奇/引人不适、低俗或不文明内容。
- 建议在立项开发前先做平台预沟通，并准备替代名称与包装方案；视觉必须走强卡通、非写实、彩色、表情化路线，避免真实排泄物特写、生理不适音效、脏话和性暗示。
- 不要将「屎」「拉稀」「菊花」等词直接放进小游戏名称、图标、简介和宣传素材。

## 7. 分发与流量（已核实）

- 搜索：配置搜索关键词和搜索结果图，精准搜索名称可直达小游戏卡片。
- 短视频挂载：视频左下角小游戏标签，达人视频挂载，是抖音最核心的分发方式。
- 直播：直播间小摇杆、直播伴侣挂载、发行人直播任务。
- 首页与游戏中心：首页侧边栏、小游戏中心、游戏专区活动、个性化推荐。
- 达人推广：巨量星图 x 游戏发行人计划，开发者发布推广任务，创作者接单创作带小游戏锚点的视频；官方称月均消耗过千万、累计近千个游戏任务、覆盖 10 万+ 作者。
- 新游冷启动：新游上线平台会给到冷启动量，后续按转化率、留存等数据由算法分配流量。
- 社交裂变：好友邀请组件、分享链接、群聊、内容转发。
- 留存入口：侧边栏复访（必接）、订阅消息、版本更新提醒、推荐流直玩复访、游戏站、收藏。
- 运营工具：互推资源位、录屏带配乐、剪映模板、游戏礼包、直播即看即玩。

## 8. 变现（已核实）

### 8.1 广告变现（IAA）

- 广告收入结算比例：投广场景（微端广告和直投广告）开发者获得广告收入 90% 的现金收益；非投广场景开发者获得 60%。
- 结算周期：可申请日结（T+2 推送明细）；非日结为半月结，分别在当月 15 号起和当月底 T+4 工作日推送明细。
- 企业需提供合格增值税专用发票；个人开发者按规则代扣代缴个税。

### 8.2 内购变现（IAP）

- 需版号、主体认证、资质齐全并在后台申请开通支付能力。
- Android 与 PC Windows 可用，iOS 不支持虚拟支付。
- 内购收入结算按《小游戏内购收入结算规则》及结算政策执行，具体费率以后台最新政策为准（待复核）。

### 8.3 抖音极速版金币激励（待复核）

- 抖音极速版提供金币激励能力，金币可提现；报名门槛为近 30 天抖小全端 DAU 不低于 5000 且 ARPU 大于 0.07，且近 30 天无违规。
- 金币成本由开发者承担，按用户提现成本的 1.25 倍从当期结算单扣除；目前仅支持抖音极速版安卓端。
- 是否接入需结合本作留存与 ARPU 测算，不建议首发即接入。

## 9. 发布流程（已核实）

1. 注册抖音开放平台账号，完成主体认证和对公验证。
2. 创建小游戏，选择开发引擎（普通小游戏或 Unity，创建后不可互转）。
3. 完善名称、图标、简介、详细介绍、软著、版号（如有）、隐私政策、适龄提示等基础信息并提交审核。
4. 使用抖音开发者工具开发、预览、真机调试；上传测试版本（最多 25 个通道）。
5. 提交版本审核；首次上线需 QA 回归，预计 1 至 3 个工作日；2026 年 4 月 20 日起提审会自动上线至所有已接入且符合要求的合作 App，QA 默认多端回归。
6. 审核通过后全量发布，或灰度发布（灰度满 15 天自动全量）。
7. 配置搜索关键词、分享内容、广告或支付能力后上线运营。
8. 小游戏备案在基础信息与版本均审核通过后由平台自动申报；ICP 备案按后台流程办理。

## 10. 对本项目《屎命召唤》的对接建议

- 技术路线：把核心玩法逻辑、渲染层和输入层解耦。Toy 版是 Web 页面，抖音版需要小游戏工程包或引擎导出包，不能直接复用 Toy 的 ZIP。
- 输入层：按现案抽象「左手节奏判定区 + 右手塑形区」两类触屏输入。左手映射点击或长按，右手映射按住拖动、上下或左右滑动、快速横划；PC 端可额外映射键盘和鼠标/滚轮，但不能让核心玩法依赖键鼠。
- 首发平台选择：若没有版号，抖音侧只能做移动端 IAA；PC 抖音自动接入要求虚拟支付类游戏，纯广告游戏暂不支持；Windows 直播伴侣可作为主播场景的补充，但不适合作为唯一发行路径。
- 变现：首发以激励视频为主（复活、加时、双倍产量、解锁皮肤），配合少量插屏（关卡自然断点，间隔不低于 2 分钟）；内购等取得版号后再评估。
- 排行榜：使用 `tt.setImRankData` + `tt.getImRankList`，可做「单次最长」「单局总产量」「最粗纪录」等榜位，支持日/周/月/总榜。
- 云存档：使用抖音云或自建 HTTPS 后端保存最高分、图鉴解锁和关卡进度；不要把开放数据域的 `tt.setUserCloudStorage` 当私有存档。
- 传播：把单局高光做成 15 至 30 秒录屏分享，接入录屏带配乐、剪映模板和侧边栏复访，这是抖音流量机制的核心。
- 审核：题材风险高，先准备替代名称、去低俗化文案和非写实卡通美术方案；正式开发前先与平台沟通题材可接受度。
- 开发节奏建议：先完成可玩的 Web 核心版本，再评估 Cocos 或自研小游戏适配层的改造成本；不要在确认题材可过审前投入大量抖音专属适配。

## 11. 与 Toy 的核心差异

| 维度 | B站 Toy | 抖音小游戏 |
| --- | --- | --- |
| 作品形态 | 网页 ZIP，入口 `index.html` | 小游戏工程包，入口 `game.js` 和 `game.json` |
| 运行环境 | 浏览器 Web 容器，有 DOM/BOM | 小游戏 JS VM，无 DOM/BOM，全局对象 `GameGlobal` |
| 包体限制 | 入口 HTML 解压后 1MB；整包 50MB | 整包 20MB（虚拟支付 30MB）；主包 4MB |
| 能力入口 | `window.toy` | `tt.*` |
| 排行榜 | `submitScore` / `getRankList` / `getMyRank` | `tt.setImRankData` / `tt.getImRankList` 原生 UI |
| 云存档 | `getCloudStorage` / `setCloudStorage` | 抖音云或自建后端；开放数据域 KV 不是私有存档 |
| 审核重点 | 相对宽松，关注外链与内容自检 | 软著、备案、ICP、防沉迷、适龄、内容导向、多宿主回归 |
| 分发 | 视频挂载、Toy 广场、每周必玩 | 短视频、直播、侧边栏、搜索、游戏中心、达人发行人计划 |
| 变现 | 无原生广告/内购体系（待复核） | IAA 60%/90% 分成；IAP 需版号，iOS 不支持 |

## 12. 参考链接

- 了解抖音小游戏：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/guide/minigame/introduction`
- 开发指南：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/dev-guide/bytedance-mini-game`
- 分包加载：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/basic-function/subpackages/introduction`
- PC 抖音小游戏接入指南：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/open-ability/pc-game/game-tutorial`
- PC 直播伴侣小游戏接入指南：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/open-ability/pc-game/tutorial`
- 游戏交互（鼠标/键盘/滚轮）：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/basic-function/game-interaction`
- JavaScript API 概览：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/api/javascript-api/overview`
- 游戏排行榜 `tt.getImRankList`：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/api/javascript-api/open-capacity/game-rank/getImRankList`
- 开放数据 `tt.setUserCloudStorage`：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/api/javascript-api/open-capacity/open-data/tt-set-user-cloud-storage`
- 虚拟支付 `tt.requestGamePayment`：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/api/javascript-api/payment/tt-request-game-payment`
- Unity 小游戏接入指南：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/game-engine/rd-to-SCgame/unity-game-access/install-connect/sc_access_guide`
- 小游戏备案申报：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/guide/minigame/game-filing-application-works`
- 小游戏备案审核规范：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/operation1/norms/game-record-spec`
- 小游戏资质规范：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/operation1/norms/credential-norms-for-mini-game`
- 小游戏基础信息审核规范：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/operation1/norms/game-info-audit`
- 小游戏内容规范：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/operation1/norms/content-norms-for-mini-game`
- 小游戏行为规范：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/operation1/norms/game-rule`
- 小游戏自审标准：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/operation1/norms/standards`
- 适龄提示分段表：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/operation1/norms/right-age`
- 版本提审指引：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/guide/minigame/examineguide`
- 运营指引：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/guide/minigame/operationalguidelines`
- 广告收入结算规则：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/guide/business-guide/revenue/sharingclause/mini-game`
- 侧边栏复访能力：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/operation1/user-ops/-retention/sidebar`
- 录屏与分享：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/operation1/user-ops/gain-user/record-share`
- 巨量星图 x 游戏发行人计划：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/guide/business-guide/advertiser/pub/introduction`
- 激励能力接入指引：`https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/operation1/ability/incentive/guidelines`
