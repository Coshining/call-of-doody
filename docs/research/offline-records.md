# 离线单文件下个人纪录、战报传播与本地存储的技术边界

> 研究票：[issue #12](https://github.com/Coshining/call-of-doody/issues/12)  
> 适用范围：P2 本地个人最佳、本局战报、`file://` 单文件与本地开发服务器。平台 SDK、联网榜单、账号和正式发布不在本文范围。

## 结论摘要

- `file://` 下的持久化只能按“尽力而为”处理。文件 URL 的 origin 由实现决定，现代浏览器通常把本地文件视为 opaque origin；若如此，Web Storage 和 IndexedDB 都无法取得 storage key，可能直接抛 `SecurityError`。[S2][S3][S5][S10]
- 同一浏览器当前可能为每个 `file://` URL 提供独立 `localStorage`，但规范没有保证，且移动、重命名或复制文件后不能假定记录跟随文件。[S2][S10]
- 本地开发服务器只要保持同一 `scheme + host + port`，`localStorage` 与 IndexedDB 通常可跨刷新和浏览器重启保留；换端口、换 `localhost`/`127.0.0.1`、从 HTTP 切到 HTTPS 或改用 `file://` 都会变成另一个 origin。[S2][S4][S10]
- P2 的个人最佳数据很小，建议以“小型、带版本号的 `localStorage` 快照 + 内存兜底”为默认方案；IndexedDB 只在确实要保存大量结构化历史时作为可选增强，不能当作 `file://` 的可靠退路。[S1][S3][S5]
- 游戏与结算必须“存储失败也不阻断”：纪录读不到或写不进时继续本局、重试和战报传播，并明确显示“仅本次会话”，不要把保存失败伪装成成功。
- 战报传播不能依赖单一 API。建议始终保留可选择文本，复制、下载、Web Share 按能力逐级降级；Web Share 不能分享 `file://` 地址，Blob URL 也不能当作持久分享链接。[S19][S24]
- 所有传播都必须由用户主动触发；不上传数据、不读取剪贴板、不生成稳定设备标识，分享内容只含玩家已看到的战报字段。
- `file://` 持久化、移动文件后的归属、iOS/Android 真机上的复制/下载/分享，以及局域网 HTTP 下的 secure context 差异，必须用真机矩阵验证，桌面自动化不能替代。[S11][S12][S24][S26]

## 1. 存储与 origin 边界

### 1.1 `file://`、`localhost` 与局域网地址

origin 由协议、主机和端口组成，路径不参与隔离。[S10] 因此：

| 打开方式 | 与另一地址的关系 | 对本地纪录的含义 |
| --- | --- | --- |
| `file:///.../game.html` | 文件 origin；URL 规范留给实现决定，浏览器通常按 opaque origin 处理 | 不保证可存储；若浏览器按文件 URL 划分，则移动/重命名/复制后是另一个存储区。[S2][S10] |
| `http://localhost:4173/` | 固定三元组 | 同一浏览器配置下可跨刷新保留；与 `http://127.0.0.1:4173/` 不是同一 host。[S10] |
| `http://localhost:4174/` | 端口不同 | 与 4173 是不同 origin，看不到前一端口的纪录。[S10] |
| `http://192.168.x.x:4173/` | 非回环的普通 HTTP | 不是规范列出的潜在可信来源，Clipboard/Web Share 等 secure-context API 可能直接不可用。[S11][S12] |

`file:` 被 Secure Contexts 规范建议视为“潜在可信”，但实现可以更严格地排除它；MDN 也把 `file:///` 列为安全上下文示例。P2 仍应同时检测 `window.isSecureContext` 和具体 API 是否存在，不能只凭协议判断。[S11][S12]

同一 origin 下的不同路径共享存储。HTML 规范明确提醒：同一主机上的不同作者可读写同一存储区，路径不能作为安全边界。[S1] 开发服务器端口复用时，另一个本地项目也可能碰到同一 origin；键名应带产品与 schema 命名空间，并在读取时校验版本和结构。

### 1.2 `localStorage` 与 IndexedDB

| 维度 | `localStorage` | IndexedDB |
| --- | --- | --- |
| 数据形态 | 键和值都是字符串；对象需自行序列化 | 可存 structured-clone 支持的对象，适合较大结构化数据。[S1][S6] |
| 调用方式 | 同步 API；单次读写简单 | 异步请求与事务。[S1][S6] |
| 配额 | Storage Standard 为每个 `localStorage` endpoint 登记 5 MiB 建议配额；超限抛 `QuotaExceededError`。[S3][S4] | 没有固定的 5 MiB endpoint 配额，由浏览器按 origin 的存储配额管理；配额或 I/O 失败会使事务中止。[S3][S4][S8] |
| `file://` | 规范对文件 URL 行为未定义；当前浏览器可能给每个文件 URL 独立存储，也可能因 opaque origin 或策略抛 `SecurityError`。[S1][S2] | 打开数据库前要取得 storage key；opaque origin 或存储被禁用时返回失败并抛 `SecurityError`。[S3][S5] |
| 多标签页 | 规范明确不提供锁；跨标签页“读-改-写”可能互相覆盖。[S1] | 事务是原子的；版本升级可能因其他标签页占用连接而触发 `blocked`，需要监听 `versionchange` 并关闭旧连接。[S5][S7] |
| 适用场景 | 个人最佳、少量设置、小型战报摘要 | 大量历史记录、索引查询、需要事务的历史列表 |

规范层面，`localStorage` 在 origin 为 opaque 或用户禁止持久化时抛 `SecurityError`；写入失败时抛 `QuotaExceededError`。[S1] IndexedDB 在无法取得 storage key 时抛 `SecurityError`。[S5] MDN 则指出：现代浏览器通常把 `file://` 视为 opaque origin，但文件 origin 最终由 URL 规范留给实现决定。[S10]

这带来一个容易误判的现状：MDN 对 `localStorage` 的浏览器文档称，当前浏览器“似乎”为每个 `file:` URL 返回独立对象，但同一页面明确强调文件 URL 的要求未定义、不得依赖。[S2] 所以不能据此承诺“复制 HTML 文件后纪录还在”，也不能把 IndexedDB 当作更可靠的 `file://` 存储层。

### 1.3 持久化、驱逐与隐私模式

- 默认数据是 best-effort：空间不足、浏览器总存储超限或用户清理站点数据时可能被驱逐；被驱逐时浏览器会一次性删除该 origin 的全部存储，而不是只删某一类。[S4]
- `navigator.storage.persist()` 可以申请 persistent bucket，但不是必然成功；浏览器可能按自身规则批准或拒绝，opaque origin 或禁用存储时还可能抛 `TypeError`。[S3][S4][S9]
- Safari 会对一段时间内没有用户交互的 origin 主动清理脚本写入的数据；MDN 当前描述为开启跨站跟踪防护时，7 天无交互可能被清理。[S4]
- 隐私/无痕模式的数据通常在会话结束时删除；`localStorage` 文档描述为最后一个隐私标签页关闭时清除。[S2][S4]
- 用户清理站点数据、换浏览器配置、换设备或换 origin，都会让本机纪录不可见；这不是游戏逻辑错误，应在产品语义上按“本机/本浏览器配置”理解。

## 2. 刷新恢复与数据损坏

### 2.1 刷新和重开能恢复什么

- 在同一 origin、同一浏览器配置且未被清理/驱逐时，`localStorage` 可跨浏览器会话保存，IndexedDB 也按 origin 持久化；刷新后重新读取即可恢复。[S2][S4][S6]
- `sessionStorage` 虽能跨刷新存活，但按标签页隔离，关闭标签页即清除，不能用于跨会话个人最佳。[S13]
- 页面内存状态在刷新、关闭标签页或进程被回收时丢失；因此本局结算冻结后应立刻尝试提交，而不是只依赖卸载前回调。
- 多标签页同时游玩时，`localStorage` 的读-改-写没有锁保证，两个标签页可能用较低成绩覆盖较高成绩。[S1] 若只保存“个人最佳”，应在写入前后重新读取并做单调合并；若要求严格一致，应使用 IndexedDB 的读写事务，或接受单标签页假设并明确验证。

### 2.2 损坏、版本不兼容与恢复策略

1. `localStorage` 只保存字符串，没有 schema、类型或范围校验。[S1] `JSON.parse()` 遇到非法 JSON 会抛 `SyntaxError`，但语法合法也不代表字段、数值范围和版本正确。[S14]
2. IndexedDB 的事务在提交时原子写入；写入错误、配额不足或事务中止时不会留下半次事务结果。[S5][S8] 但 IndexedDB 同样不会替业务校验 schema，升级数据库版本时还要处理其他标签页的 `versionchange`/`blocked`。[S7]
3. Firefox 在部分版本中把 IndexedDB 的 `complete` 事件实现为“已交给操作系统写入”，并不保证已经落盘；断电或系统崩溃仍可能丢失最后一次事务。对 P2 的娱乐纪录可接受，但不应宣称断电级持久性。[S8]
4. P2 建议使用带 `schemaVersion` 的包络，并对所有数值检查有限值、非负范围和允许的枚举；未知的更高版本不要用旧代码覆盖，以免降级写坏新数据。
5. 校验和只能帮助发现某些意外改写，不能防作弊或防篡改，也不能替代结构校验；若使用，必须对固定的规范序列化结果计算，避免字段顺序变化造成误报。
6. 读取失败时采取“纪录 fail closed，游戏 fail open”：跳过坏纪录并显示非阻断提示，仍可开局、结算和重试；不要因解析失败让整个页面崩溃。

### 2.3 提交确认

- `localStorage.setItem()` 在无法保存时抛错；写入后可再读回校验，只有读回一致才显示“已保存”。[S1]
- IndexedDB 应等待 `transaction.oncomplete`，不能只看单个请求的 `onsuccess`；事务还可能在后续请求或提交阶段失败。[S7][S8]
- 提交顺序建议为：冻结本局数据 → 计算并校验新个人最佳 → 尝试写入 → 确认写入 → 更新“本机最佳”状态。任何一步失败都保留本局战报和重试入口。

## 3. 战报传播入口

### 3.1 Blob 下载

- `URL.createObjectURL()` 为 `Blob`/`File` 生成 Blob URL；Blob URL 的 origin 与创建它的环境相同，生命周期绑定该环境和 URL 存储，文档卸载时会撤销。[S17][S19]
- `<a download>` 只对同源 URL、同源 `blob:` 和 `data:` 生效；跨源地址会忽略 `download`，转为普通导航，除非服务器用 `Content-Disposition: attachment`。[S15][S16]
- 即使属性被支持，浏览器仍可能提示、自动保存或直接打开；是否真正落盘不由页面完全控制。[S15]
- MDN 兼容数据当前把 iOS Safari 的 `download` 属性标为不支持；因此下载不能作为手机上唯一的战报出口。[S15]
- 触发下载后应及时 `URL.revokeObjectURL()`，避免长期占用 Blob 引用；已经开始的请求在撤销后仍应完成，但实现上宜留出启动窗口。[S18][S19]

**P2 建议**：桌面和 Android 可提供“下载战报文本/PNG”作为增强；移动端必须同时保留可见、可选择的战报文本或系统分享兜底。

### 3.2 复制文本

- Async Clipboard 的 `navigator.clipboard.writeText()` 只在 secure context 暴露，返回 Promise；写入被拒绝时抛 `NotAllowedError`。[S20][S21][S22]
- 规范按 `clipboard-write` 权限和 transient activation 检查；Chromium 可由权限或用户激活满足，Firefox/Safari 实践中通常要求用户手势。[S20][S21]
- `file://` 在规范上被建议视为潜在可信，`localhost` 也是安全上下文，但普通局域网 HTTP 不是；因此手机通过 PC 的 `http://192.168.x.x` 打开时，不能假设 Clipboard API 可用。[S11][S12]
- `document.execCommand("copy")` 已弃用、非标准且各浏览器条件不同；MDN 明确说它只在用户交互中才可能返回 `true`，也不能用它预先探测支持。[S23]

**P2 建议**：在按钮点击回调里直接调用 `writeText()`；若需异步生成图片，不要把耗时渲染放在复制/分享之前。Clipboard 失败时，尝试带选中文本的 `execCommand` 兼容路径，并始终提供可见文本供用户手动选择。

### 3.3 Web Share

- Web Share 的 `navigator.share()`/`canShare()` 标记为 `[SecureContext]`；`share()` 还要求 transient activation、`web-share` Permissions Policy 和有效数据。[S24][S25][S26]
- Web Share 不是 Baseline 能力，MDN 标为 Limited availability；`navigator.share` 与 `navigator.canShare` 的支持面也不同，必须分别特性检测。[S25][S26][S27]
- `canShare()` 可验证 `text`、`url`、`files` 等具体字段；未知字段可能被 WebIDL 忽略，建议只传实际需要的字段。[S24][S27]
- `ShareData.url` 会拒绝 `file:`、`javascript:`、`ws:`、`wss:` 及其他不可分享 scheme；因此不能把本地 HTML 路径当作好友可打开的分享链接。[S24]
- Blob URL 的 origin 与创建环境相同；除顶层导航外，只能由相同 storage key 的环境读取，且文档卸载后即失效；不能把它当作可转发的持久 URL。[S19]
- 分享图片时传入 `File[]` 并先用 `canShare({ files: [file] })` 检查；浏览器可能因文件类型、大小或“hostile share”拒绝。[S24][S27]
- 用户取消或没有分享目标会以 `AbortError` 拒绝，传输启动失败可能是 `DataError`，权限/激活问题可能是 `NotAllowedError`。[S24][S26]
- `share()` 只是把数据交给系统分享目标：规范称其“fire and forget”，不等待目标应用确认送达；MDN 也说明 Windows 在分享弹窗启动时 resolve，Android 在交给目标后 resolve。[S24][S26]

**P2 建议**：分享文本和/或由 Blob 构造的 PNG `File`，不分享 `file://` 或 `blob:` URL。结算页预先准备战报数据；若要分享图片，避免在点击后长时间异步生成后再调用 `share()`，以免 transient activation 过期。所有拒绝都静默回到复制/下载/手动选择，不阻断重试。

## 4. P2 推荐降级策略

### 4.1 存储层

1. 启动时做能力探测：在 `try/catch` 中读取 `localStorage`、写入并读回一个探测键、再删除；捕获 `SecurityError`、`QuotaExceededError` 和任意策略错误。
2. 默认使用一个带命名空间和 `schemaVersion` 的小型 `localStorage` JSON 快照保存个人最佳；数据量保持为战报摘要，不存截图或完整历史。
3. 若未来确实需要保存多条历史记录，再在探测成功后启用 IndexedDB；`file://` 下 IndexedDB 失败时仍退回 `localStorage` 或内存，不把它当作必选层。
4. 任何存储不可用都切换到内存模式：本局仍可完成，结算显示“本机纪录仅本次会话有效”；不要反复弹错或阻止开局。
5. 写入采用单调合并：新成绩只有在确实优于旧纪录时覆盖，写入后读回确认；多标签页竞态至少按“较高者保留”合并。
6. 读取到坏 JSON、未知 schema 或越界数值时，不覆盖原始值、不崩溃；把该来源视为无有效纪录，等待下一次明确的新纪录保存或用户主动重置。

### 4.2 传播层

优先级从高到低：

1. 可见、可选择的战报文本，保证任何浏览器都能手动复制。
2. Clipboard API 复制；失败时尝试旧式 `execCommand("copy")`，再失败则让用户手动选择。
3. Web Share 文本；若 `canShare({ files: [pngFile] })` 为真，再提供图片分享。
4. Blob 下载文本/PNG；仅在支持且用户点击后尝试，不把它当作移动端唯一出口。
5. 无论分享、复制、下载是否成功，“再来一局”始终可用。

## 5. 隐私边界

- 本地存储按 origin 隔离，但同一 origin 的任何脚本都能读写；它不是加密保险箱，也不是防作弊边界。[S1][S10]
- HTML 规范建议把持久化数据视为潜在敏感信息，并在删除时及时从底层移除；P2 不应写入账号、联系方式、设备指纹、位置或与战报无关的标识。[S1]
- 无痕/隐私模式结束、用户清理站点数据、浏览器驱逐 origin 时，纪录会消失；产品文案不应承诺“永久保存”。[S2][S4]
- 复制会写入操作系统剪贴板，剪贴板通常可被本机其他程序读取；只能由用户点击触发，不读取剪贴板，不自动复制。[S21]
- Web Share 会把用户选择的数据交给操作系统和用户选定的目标应用，后续传输与保存由目标应用控制；P2 只传用户已看到的战报字段，不附带隐藏元数据或本地路径。[S24]
- 分享文件名和标题使用固定、无个人信息的名称；不把 `file://` 路径、浏览器存储键或内部运行数据放进战报。

## 6. 真机/浏览器验证矩阵

### 6.1 环境矩阵

| 环境 | 存储/刷新 | 复制 | 下载 | Web Share | 必须确认 |
| --- | --- | --- | --- | --- | --- |
| 桌面 Chromium，`file://` | 允许成功或失败；同一路径刷新后若成功应恢复，移动/复制文件后不要求保留 | Clipboard 可用则成功，否则手动选择 | Blob 下载可触发 | 视版本，不作为必然能力 | 存储失败不崩溃；文件移动后的结果符合“尽力而为”说明 |
| 桌面 Firefox，`file://` | 同上；IndexedDB 可能因 opaque origin 失败 | 同上 | 同上 | 通常不可用，走降级 | `SecurityError`/拒绝均被捕获 |
| 桌面 Safari，`file://` | 同上 | 用户手势下验证 | 验证是保存还是打开预览 | 验证文本/文件分享 | 不依赖下载属性作为唯一出口 |
| 桌面 Chromium/Firefox/Safari，`http://localhost:<port>` | `localStorage`/IndexedDB 应跨刷新保留；换端口/换 host 应隔离 | 应可用，仍验证手势 | 应可下载 | 按浏览器实际支持 | origin 变化会丢纪录是预期行为 |
| 手机 Android Chrome，`file://` | 从文件管理器/下载目录打开，刷新、关闭标签页、重启浏览器分别验证 | 验证系统权限与手势 | 验证保存位置或预览 | 验证系统分享面板、取消和无目标 | 移动/重命名文件后纪录归属 |
| 手机 iOS Safari，可用入口 | 若系统提供本地 HTML 打开入口，验证刷新/重开；否则记录“入口不可用”并以 HTTPS/本地服务验证其余能力 | 验证手势与权限 | 不假设 `<a download>` 可用 | 验证文本与 PNG 文件分享 | iOS 本地文件入口本身是待验证项 |
| 手机通过 `http://<局域网 IP>:<port>` 打开 | 同一地址可存，但不是 secure context | Clipboard 可能不可用，必须有手动选择兜底 | 视浏览器 | 可能不可用 | 不能把“局域网 HTTP 下 API 缺失”判为代码回归 |
| 隐私/无痕窗口 | 刷新可恢复，关闭全部隐私窗口后应清空 | 按浏览器策略 | 按浏览器策略 | 按浏览器策略 | 关闭后不显示旧纪录，不崩溃 |

### 6.2 故障注入矩阵

| 注入场景 | 预期结果 |
| --- | --- |
| `localStorage` getter 抛 `SecurityError` | 进入内存模式，游戏和结算正常 |
| `localStorage.setItem` 抛 `QuotaExceededError` | 保留本局战报，提示仅本次会话，可重试 |
| IndexedDB `open` 抛错、`onerror` 或 `onblocked` | 超时后降级，不无限等待；不阻塞开局 |
| 数据库版本升级时另一标签页占用 | 处理 `versionchange`/`blocked`，关闭旧连接或降级 |
| 存储值被截断、改为非法 JSON、改 schema、改为负数/超大数 | 视为无效纪录，不崩溃；当前局仍可完成 |
| 两个标签页同时刷新并保存不同成绩 | 不静默用低分覆盖高分；至少验证单调合并结果 |
| 运行中用户清理站点数据 | 下次读取回到无纪录状态，不出现半条数据 |
| 移动、重命名、复制单个 HTML 文件 | 纪录可能不可见；新位置仍可正常游玩 |
| 飞行模式/完全断网 | 游戏、复制、Blob 下载和系统分享入口不依赖应用网络请求 |
| Clipboard 被拒绝 | 回退到旧式复制或手动选择，提示不阻断 |
| 用户取消 Web Share 或无分享目标 | 捕获 `AbortError`，返回结算页，不报“已分享” |
| Web Share 不支持文件或图片过大 | `canShare` 为 false 或捕获 `TypeError`/`DataError`，保留文本分享/下载/复制 |
| 下载被浏览器拦截或只打开预览 | 不假设文件已保存，保留复制与手动选择 |

### 6.3 真机残余风险

以下项目不能由桌面自动化或规范阅读替代，必须留到目标手机和浏览器实测：

1. 目标手机是否允许直接从本地文件打开单文件 HTML，以及刷新/重开后的 `file://` 存储行为。
2. 移动、重命名、通过聊天软件另存后，浏览器是否把新文件视为新的存储区。
3. iOS Safari 与 Android Chrome 对 `<a download>`、Blob URL 预览、保存到“文件/下载”的实际表现。
4. 系统分享面板是否接受 PNG `File`、取消时返回的错误类型、分享后是否能确认交给目标应用。
5. Clipboard API 在 `file://`、HTTPS、局域网 HTTP 三种入口下的可用性和权限提示。
6. 手机通过 PC 局域网 HTTP 打开时 secure context 缺失，必须确认手动选择文本仍可完成传播。
7. 多标签页、后台恢复、系统杀进程、浏览器清理站点数据后的纪录一致性。

## 7. 一手来源

[S1]: https://html.spec.whatwg.org/multipage/webstorage.html "WHATWG HTML Standard: Web storage"
[S2]: https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage "MDN: Window.localStorage"
[S3]: https://storage.spec.whatwg.org/ "WHATWG Storage Standard"
[S4]: https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria "MDN: Storage quotas and eviction criteria"
[S5]: https://w3c.github.io/IndexedDB/ "W3C Indexed Database API 3.0"
[S6]: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API "MDN: IndexedDB API"
[S7]: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB "MDN: Using IndexedDB"
[S8]: https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction "MDN: IDBTransaction"
[S9]: https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist "MDN: StorageManager.persist()"
[S10]: https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy "MDN: Same-origin policy"
[S11]: https://w3c.github.io/webappsec-secure-contexts/ "W3C Secure Contexts"
[S12]: https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts "MDN: Secure contexts"
[S13]: https://developer.mozilla.org/en-US/docs/Web/API/Window/sessionStorage "MDN: Window.sessionStorage"
[S14]: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/JSON/parse "MDN: JSON.parse()"
[S15]: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/a#attr-download "MDN: <a> download attribute"
[S16]: https://html.spec.whatwg.org/multipage/links.html#attr-hyperlink-download "WHATWG HTML Standard: downloading resources"
[S17]: https://developer.mozilla.org/en-US/docs/Web/API/URL/createObjectURL_static "MDN: URL.createObjectURL()"
[S18]: https://developer.mozilla.org/en-US/docs/Web/API/URL/revokeObjectURL_static "MDN: URL.revokeObjectURL()"
[S19]: https://w3c.github.io/FileAPI/#url "W3C File API: Blob URLs"
[S20]: https://w3c.github.io/clipboard-apis/ "W3C Clipboard APIs"
[S21]: https://developer.mozilla.org/en-US/docs/Web/API/Clipboard_API "MDN: Clipboard API"
[S22]: https://developer.mozilla.org/en-US/docs/Web/API/Clipboard/writeText "MDN: Clipboard.writeText()"
[S23]: https://developer.mozilla.org/en-US/docs/Web/API/Document/execCommand "MDN: Document.execCommand()"
[S24]: https://w3c.github.io/web-share/ "W3C Web Share API"
[S25]: https://developer.mozilla.org/en-US/docs/Web/API/Web_Share_API "MDN: Web Share API"
[S26]: https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share "MDN: Navigator.share()"
[S27]: https://developer.mozilla.org/en-US/docs/Web/API/Navigator/canShare "MDN: Navigator.canShare()"
