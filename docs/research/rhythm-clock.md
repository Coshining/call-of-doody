# 节奏奖励的时间基准边界研究

## 结论摘要

节奏奖励不应使用 `game.elapsed`、`requestAnimationFrame` 回调参数或 `AudioContext.currentTime` 作为判定时钟。推荐以文档时间原点下的 `performance.now()` 与输入事件的 `event.timeStamp` 建立独立的单调节奏时钟；120Hz 固定步长只负责物理模拟，rAF 只负责采样呈现，Web Audio 只负责可选的声音表现。这样可以在 30/60/90/120/144Hz、静音、音频未解锁、页面隐藏/恢复等条件下得到同一套判定结果。

建议的初始判定窗口为：强拍 `|delta| <= 50ms`，普通踩拍 `50ms < |delta| <= 100ms`，超出 `100ms` 不给节奏奖励但仍执行正常操作。该窗口是可测试的产品初值，不是浏览器规范给出的“正确值”，最终必须通过真机节拍校准和真人试玩调整。

## 一手依据与现状

### 浏览器规范事实

1. `performance.now()` 返回相对当前文档时间原点的单调高精度时间。规范明确要求单调时钟不受系统时钟调整影响，且后台节流不应改变单调时钟的精度；普通上下文的时间分辨率默认粗化为 `100µs`，跨源隔离上下文为 `5µs`，实现还可进一步降低精度。[High Resolution Time §2.1、§4、§7](https://www.w3.org/TR/hr-time-3/#monotonic-clock)
2. `Event.timeStamp` 是相对相关全局对象时间原点的 `DOMHighResTimeStamp`，规范在创建事件时以相对高分辨率粗化时间初始化它；MDN 记录了 Chrome、Safari、Firefox 的精度差异，Firefox 开启隐私保护时可能粗化到 `16.667ms`。[DOM Standard §2.2](https://dom.spec.whatwg.org/#dom-event-timestamp)、[MDN Event.timeStamp](https://developer.mozilla.org/en-US/docs/Web/API/Event/timeStamp)
3. rAF 回调接收的是上一渲染机会的时间戳，不是回调开始执行时的 `performance.now()`；同一帧内的多个 rAF 回调拿到相同时间戳，MDN 明确提醒它“类似但从不等于”回调开始时的 `performance.now()`。[MDN requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)、[HTML Standard Animation frames](https://html.spec.whatwg.org/multipage/imagebitmap-and-animations.html#animation-frames)
4. 渲染机会由硬件刷新率、页面性能和浏览器节流共同决定，规范不规定固定模型；例如 60Hz 页面通常每 `16.7ms` 一次，性能不足时可降到 30Hz。MDN 列出的常见刷新率包括 60、75、120、144Hz，并说明后台标签页或隐藏 iframe 中 rAF 通常暂停。[HTML Standard 事件循环处理模型](https://html.spec.whatwg.org/multipage/webappapis.html#event-loop-processing-model)、[MDN requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)
5. 文档处于 `hidden` 状态时会被过滤出渲染流程，因此隐藏页面不会继续收到正常 rAF；`visibilitychange` 会在可见状态变化时触发。Chrome 的 Page Lifecycle 文档指出，在移动端 `hidden` 往往是页面关闭或切换应用时最后一个可靠可观察状态，并建议同时处理 `pagehide`、`pageshow`（含 `persisted`）以及可选的 `freeze`/`resume`。[HTML Standard 事件循环处理模型](https://html.spec.whatwg.org/multipage/webappapis.html#event-loop-processing-model)、[Page Visibility Level 2](https://www.w3.org/TR/page-visibility-2/#reacting-to-visibilitychange-changes)、[Chrome Page Lifecycle API](https://developer.chrome.com/docs/web-platform/page-lifecycle-api)
6. `AudioContext.currentTime` 属于音频流自己的时间坐标，零点对应音频图处理的第一块样本，并不保证与系统其他时钟同步；上下文处于 `suspended` 时上下文时间不推进，处于 `interrupted` 时无法处理音频，只有 `running` 时才按渲染量子递增。[Web Audio API §1.1、§1.1.1](https://www.w3.org/TR/webaudio/#dom-baseaudiocontext-currenttime)
7. `AudioContext.getOutputTimestamp()` 返回的 `performanceTime` 是“输出设备渲染对应 `contextTime` 样本帧”的性能时钟估计值；规范说明该估计在 `contextTime` 越接近当前输出位置时越准，并明确不能把 `currentTime` 与该 `contextTime` 的差值当作可靠输出延迟。[Web Audio API §1.2.3](https://www.w3.org/TR/webaudio/#dom-audiocontext-getoutputtimestamp)、[MDN getOutputTimestamp](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/getOutputTimestamp)
8. `baseLatency` 只覆盖音频上下文到音频子系统的处理延迟，不包含音频图自身和声学输出延迟；`outputLatency` 是平台与输出设备相关的估计值，并可能在运行中变化。[Web Audio API §1.2.2](https://www.w3.org/TR/webaudio/#dom-audiocontext-outputlatency)
9. Chrome 的自动播放策略会在缺少用户交互时自动挂起音频上下文，需要用户交互后调用 `resume()`；Web Audio 博客也说明部分游戏场景会在用户交互后由源节点启动触发恢复。规范同时定义了电话、屏幕锁定、独占音频设备等造成的 `interrupted` 状态。[Chrome Web Audio Autoplay](https://developer.chrome.com/blog/web-audio-autoplay)、[Chrome Autoplay policy](https://developer.chrome.com/blog/autoplay/)、[Web Audio API §2.7](https://www.w3.org/TR/webaudio/#interruption-handling)

### 现有代码事实

1. [`src/game/index.ts`](../../src/game/index.ts#L60) 的 `step(game, seconds)` 把任意输入时长切成不超过 `1/120` 秒的固定子步，[`advance()`](../../src/game/index.ts#L70) 在其中累加 `game.elapsed`。`game.elapsed` 是模拟时间，不是输入发生时刻。
2. [`src/game/index.ts`](../../src/game/index.ts#L25) 的 `act()` 在输入事件中同步修改压力、夹紧和喷射状态，接口没有时间参数。物理结算在固定步中完成，因此输入时间与物理步时间必须分开记录。
3. [`src/main.ts`](../../src/main.ts#L39) 使用 `fixedStep = 1 / 120`；[`render()`](../../src/main.ts#L146) 用 rAF 时间戳差值驱动累加器，并把单帧差值截断到 `0.05s`。60Hz 通常一次执行 2 个固定步，120Hz 通常执行 1 个，144Hz 会出现 0/1 步交替；输入处理器看到的 `game.elapsed` 可能落后当前真实时间最多约一个 rAF 间隔再加固定步余量。
4. [`src/main.ts`](../../src/main.ts#L149) 在 `document.hidden` 时清空累加器；[`clearInputs()`](../../src/main.ts#L220) 在 `blur`、`pagehide`、`visibilitychange` 时取消输入并重置 `previousTime` 与累加器。现有代码没有独立的节奏时钟，也没有监听 `pageshow`、`freeze`、`resume`。
5. [`src/ui/audio.ts`](../../src/ui/audio.ts#L51) 只在需要时创建 `AudioContext`，`document.hidden` 或缺少 `AudioContext` 时直接返回；[`stopAudio()`](../../src/ui/audio.ts#L33) 在隐藏且上下文运行时调用 `suspend()`。音频解锁失败会被静默吞掉，`playAudio()` 还会丢弃超过 `65ms` 的迟到解锁尝试。[`src/ui/audio.ts`](../../src/ui/audio.ts#L113)
6. [`src/ui/audio.ts`](../../src/ui/audio.ts#L73) 的 `currentTime` 只用于合成音效时长和节流，不用于游戏判定；静音分支在 [`src/main.ts`](../../src/main.ts#L79) 直接跳过声音和震动反馈，但游戏模拟仍继续。因此静音状态天然可能没有可用的音频时钟。
7. [`src/ui/controls.ts`](../../src/ui/controls.ts#L49) 在 `pointerdown`、`keydown` 和虚拟点击中同步调用 `send()`，但当前没有把事件对象的 `timeStamp` 传入游戏层。节奏判定需要在这一层捕获输入时间，而不是等到下一次 rAF 再推断。
8. 产品约束明确要求节奏只是奖励、错拍仍然有效、不能吞输入，并且静音时也要能完成游玩。[产品需求 §6.1](../../docs/product-requirements.md#L210)、[产品需求 §4.1](../../docs/product-requirements.md#L112)

## 时间基准对比

| 时间源 | 原点与单调性 | 隐藏/静音行为 | 适合用途 | 不适合用途 |
| --- | --- | --- | --- | --- |
| `performance.now()` | 当前文档时间原点，单调，不受系统时钟调整影响 | 后台节流不改变单调时钟精度，但页面可能冻结 | 节奏相位、超时判断、测试时钟 | 直接作为音频样本时间 |
| `event.timeStamp` | 同一文档时间原点，创建事件时的相对高精度时间 | 事件被隐藏/恢复延迟时仍保留创建时刻；精度可被粗化 | 玩家输入发生时刻、节奏判定 | 直接当作 rAF 帧时间 |
| rAF 回调时间戳 | 同一文档时间原点，上一渲染机会的时间 | 隐藏页通常暂停，刷新率可变 | 绘制、呈现采样、模拟推进 | 精确输入判定 |
| `game.elapsed` | 固定 120Hz 累加的模拟时间 | 隐藏时停止，单帧最多推进 50ms | 物理、动画、战报 | 节奏相位、输入判定 |
| `AudioContext.currentTime` | 音频流时间，零点在首个处理块，挂起/中断时停走 | 静音或未解锁时可能不存在，设备中断会暂停 | 音频节点调度 | 全局判定时钟 |
| `AudioContext.getOutputTimestamp().performanceTime` | 音频输出样本到性能时钟的估计映射 | 仅在上下文运行且有输出样本时有意义 | 可选的声音对齐与校准 | 静音/无解锁时的唯一时钟 |
| `Date.now()` | 墙上时钟，可能因系统校时跳变 | 与页面可见性无关 | 日历时间 | 任何节奏或性能测量 |

## 推荐的节奏时钟契约

### 1. 双时钟分离

- **模拟时钟**继续使用现有 120Hz 固定步长和 `game.elapsed`，只处理物理、状态机和统计。[`src/game/index.ts`](../../src/game/index.ts#L60)
- **节奏时钟**使用 `performance.now()` 或 `event.timeStamp` 作为同一单调时间线上的毫秒时间，独立于模拟步和渲染帧。`performance.now()` 的单调性依据见 [High Resolution Time](https://www.w3.org/TR/hr-time-3/#dom-performance-now)，事件时间戳的时间原点依据见 [DOM Standard](https://dom.spec.whatwg.org/#dom-event-timestamp)。
- **音频时钟**只作为可选表现层。即使 `AudioContext` 不存在、状态为 `suspended`/`interrupted`/`closed`，节奏判定也必须继续工作；依据是 Web Audio 的上下文状态定义与自动播放策略。[Web Audio API](https://www.w3.org/TR/webaudio/#dom-audiocontextstate-suspended)、[Chrome Web Audio Autoplay](https://developer.chrome.com/blog/web-audio-autoplay)

### 2. 可测试的相位公式

设 `epochMs` 为本次可见会话的第一个可判定拍点，`periodMs` 为拍点间隔，`eventTimeMs` 为输入时间：

```text
if (!active || eventTimeMs < epochMs) -> no rhythm bonus
beatIndex = round((eventTimeMs - epochMs) / periodMs)
if (beatIndex < 0) -> no rhythm bonus
deltaMs = eventTimeMs - (epochMs + beatIndex * periodMs)
```

- `|deltaMs| <= 50ms`：强拍，获得完整节奏奖励。
- `50ms < |deltaMs| <= 100ms`：普通踩拍，获得较小奖励。
- `|deltaMs| > 100ms`：不获得节奏奖励，但仍执行正常输入。
- 同一 `beatIndex` 最多触发一次节奏奖励，防止在单个拍点附近连点叠加多次奖励；每次输入本身仍照常执行，满足“不吞输入”的产品约束。[产品需求 §6.1](../../docs/product-requirements.md#L218)
- 初始拍间隔应满足 `periodMs >= 300ms`，使 `±100ms` 窗口不会跨到相邻拍点；具体呼吸、心跳或鼓点速度仍需真人试玩决定。[产品需求 §6.1](../../docs/product-requirements.md#L224)

边界值建议采用包含式比较（`<=`），并用纯函数测试 `-101/-100/-99/-51/-50/-49/0/49/50/51/99/100/101ms`。`performance.now()` 在普通上下文的时间分辨率规范为 `100µs` 级，即使被浏览器进一步粗化，也远小于 `50ms`/`100ms` 窗口；但 Firefox 隐私模式等 `16.667ms` 粗化会影响精确边界测试，因此测试应使用可控时钟而不是真实系统抖动。[High Resolution Time §4](https://www.w3.org/TR/hr-time-3/#clock-resolution)、[MDN Event.timeStamp](https://developer.mozilla.org/en-US/docs/Web/API/Event/timeStamp)

### 3. 输入时间捕获与不吞输入

- 在 `pointerdown`、`keydown` 和虚拟点击产生动作的同一事件处理器中读取 `event.timeStamp`；若值不是有限数、早于当前会话或与 `performance.now()` 明显不在同一时间范围，则回退到当前 `performance.now()`。两者都属于当前文档时间原点，依据见 [DOM Standard](https://dom.spec.whatwg.org/#dom-event-timestamp) 与 [High Resolution Time](https://www.w3.org/TR/hr-time-3/#sec-time-origin)。
- 节奏判定只决定是否附加奖励，不应改变动作是否执行。输入事件先进入正常 `act()` 路径，再把 `deltaMs` 作为附加结果；即使处于隐藏恢复后的保护期、没有音频、没有命中拍点，动作也不能被丢弃。
- 不要在 rAF 回调中用 `game.elapsed` 反推输入时间。rAF 回调时间戳是上一渲染机会的时间，且不同刷新率下 `game.elapsed` 的采样间隔不同；用它判定会让同一个真实输入在 60Hz、120Hz 和 144Hz 下得到不同相位。[MDN requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)、[HTML Standard 事件循环处理模型](https://html.spec.whatwg.org/multipage/webappapis.html#event-loop-processing-model)

### 4. 刷新率无关的呈现

rAF 只负责按当前帧时间绘制节拍提示和采样相位，不用来累计“已经过去多少拍”。同一输入时间在 30、60、90、120、144Hz 下应得到同一个 `deltaMs` 和同一个奖励结果；刷新率只改变视觉提示的采样误差。

按帧间隔的一半估算，视觉采样误差约为：30Hz `±16.7ms`、60Hz `±8.3ms`、90Hz `±5.6ms`、120Hz `±4.2ms`、144Hz `±3.5ms`。这是硬件/渲染机会的呈现误差，不是判定时钟误差；`±100ms` 的普通窗口应覆盖常见的低刷新率和输入调度抖动，最终数值仍需真机验证。[MDN requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)、[HTML Standard 事件循环处理模型](https://html.spec.whatwg.org/multipage/webappapis.html#event-loop-processing-model)

### 5. 隐藏、恢复与后台时间

- 监听 `visibilitychange`：进入 `hidden` 时立即 `active = false`，取消夹紧，清空累加器和未消费输入，重置连击，并递增会话代次。隐藏期间不计算、不补发任何节拍奖励。
- 恢复可见时，不把隐藏时长换算成拍点或连击；重新设置 `epochMs = performance.now() + leadInMs`，清空旧输入并开始新的可见会话。`leadInMs` 建议至少覆盖 2 个拍点或 1 秒，取较大值；保护期内输入仍正常生效，只是不附加节奏奖励。
- 同时处理 `pagehide`/`pageshow`、`freeze`/`resume`：`pageshow.persisted` 为真表示从 back/forward cache 恢复，应按新会话重建节奏时钟；`freeze`/`resume` 可能发生在页面被系统冻结后，不能假设隐藏期间仍有 rAF 或计时器。依据见 [Chrome Page Lifecycle API](https://developer.chrome.com/docs/web-platform/page-lifecycle-api)。
- 如果页面保持 `visible` 但发生长时间主线程卡顿，建议在 rAF 间隔超过初始阈值 `150ms` 时把本次节拍会话标记为不可判定，正常接收输入，待下一个完整拍点重新建立基准。该阈值是可配置的产品保护值，不是规范常量；它用于避免玩家在画面没有呈现节拍时被要求猜相位。
- 任何待处理的音频解锁、异步回调或旧会话计时结果都要带会话代次校验；恢复后丢弃旧代次结果。现有音频代码已经用 `generation` 防止旧解锁污染新输入，可作为实现参考。[`src/ui/audio.ts`](../../src/ui/audio.ts#L113)

### 6. 静音、未解锁与音频降级

- 静音或无音频解锁时，节奏时钟仍为 `performance.now()`；声音开关只影响 `playAudio()`，不影响相位和奖励。[`src/main.ts`](../../src/main.ts#L79)、[`src/ui/audio.ts`](../../src/ui/audio.ts#L51)
- 视觉节拍提示是静音场景的基础反馈；音频只是可选增强。产品要求静音时仍能识别临界、投喂和失控结果，因此不能把“是否听到鼓点”作为奖励前置条件。[产品需求 §4.1](../../docs/product-requirements.md#L112)、[产品需求 §6.1](../../docs/product-requirements.md#L224)
- `navigator.vibrate` 只能作为辅助反馈，不能作为判定时钟或唯一节拍提示；它受设备支持、权限、焦点和省电策略影响，现有代码也已在隐藏、失焦和减少动态效果时直接跳过。[`src/ui/haptics.ts`](../../src/ui/haptics.ts#L15)
- 音频运行时可用 `getOutputTimestamp()` 的 `performanceTime` 做可选的声音对齐，但必须检查上下文处于 `running`、时间戳非零且平台提供合理值；`contextTime` 不能直接与 `performance.now()` 混用。[Web Audio API](https://www.w3.org/TR/webaudio/#dom-audiocontext-getoutputtimestamp)
- 若需要补偿音频输出延迟，应把 `outputLatency` 或真机校准偏移限制在声音表现层，不回写节奏奖励时钟。规范明确 `outputLatency` 依赖平台与设备且可能变化，不能假设一个固定值适用于所有耳机和扬声器。[Web Audio API §1.2.2](https://www.w3.org/TR/webaudio/#dom-audiocontext-outputlatency)

## 可测试验证矩阵

| 场景 | 注入/操作 | 期望结果 |
| --- | --- | --- |
| 窗口边界 | 固定 `epochMs` 与 `periodMs`，依次注入 `±101/±100/±99/±51/±50/±49/0ms` | 按包含式窗口稳定返回无奖励、普通或强拍；不依赖真实计时器 |
| 刷新率无关 | 同一 `eventTimeMs` 分别配合 30/60/90/120/144Hz 的模拟 rAF 序列 | 判定结果完全一致；仅绘制采样相位随刷新率变化 |
| 120Hz 固定步长 | 以 60Hz、120Hz、144Hz 的 rAF 间隔推进同一局，输入时间保持不变 | 节奏结果不因每帧固定步数量变化；模拟结果仍按现有固定步规则结算 |
| 主线程延迟 | 事件创建于拍点，处理器延迟 80ms 才执行 | 使用事件创建时间时仍按拍点判定；回退路径可记录延迟但不吞动作 |
| 隐藏 10 秒 | `visibilitychange -> hidden`，推进时钟 10 秒，再恢复可见 | 不新增拍点奖励或连击；旧输入被清理；保护期内输入正常执行但不加成 |
| 页面冻结/缓存恢复 | 触发 `pagehide(persisted=true)`、`freeze`、`resume`、`pageshow(persisted=true)` | 会话代次递增，重新建立 `epochMs`，旧代次异步结果被丢弃 |
| 静音与无解锁 | `muted=true`、`AudioContext=undefined`、构造抛错、`resume()` 拒绝 | 节奏判定与有声场景完全一致，动作和视觉提示继续工作 |
| 音频状态异常 | 上下文为 `suspended`、`interrupted`、`closed`，或 `getOutputTimestamp()` 返回零 | 不影响 `performance.now()` 判定；只跳过或降级音频提示 |
| 连点与重复拍点 | 同一 `beatIndex` 内连续输入多次 | 每次输入都正常执行，但节奏奖励最多一次 |
| 长帧卡顿 | 可见页面出现 200ms rAF 间隔 | 不追溯补发奖励；输入仍正常执行；下一次完整拍点重新可判定 |

以上矩阵应在浏览器自动化中通过可控 `performance` 时钟或直接注入纯函数时间戳完成，不能把 Playwright 的真实帧间隔当作真机证据。现有测试已经使用 `page.clock` 控制时间，并明确区分模拟输入与真机体验。[`tests/feedback.spec.ts`](../../tests/feedback.spec.ts#L1)、[`docs/p1-playtest.md`](../../docs/p1-playtest.md#L47)

## 降级建议

1. **无高精度单调时钟**：现代浏览器普遍提供 `performance.now()`；若运行环境缺失或值异常，保留普通点击玩法但关闭节奏奖励，不要退回 `Date.now()` 造成校时跳变风险。[High Resolution Time §1](https://www.w3.org/TR/hr-time-3/#clock)
2. **事件时间戳异常**：回退到处理器内的 `performance.now()`；若事件跨隐藏/恢复代次，仍执行动作但取消本次节奏加成。
3. **音频不可用或被自动播放策略挂起**：不等待 `resume()`，不阻塞输入，只保留视觉节拍和普通音效重试。[Chrome Web Audio Autoplay](https://developer.chrome.com/blog/web-audio-autoplay)
4. **低刷新率或持续卡顿**：保持正常玩法，暂停节奏奖励直到完整拍点重新呈现；不要通过缩小窗口掩盖不可见的节拍。
5. **页面冻结、丢弃或缓存恢复**：把恢复当作新会话，不恢复旧连击，不补发后台拍点；`hidden` 是移动端关闭/切换应用时最后一个可靠可观察状态。[Chrome Page Lifecycle API](https://developer.chrome.com/docs/web-platform/page-lifecycle-api)

## 真机验证风险

1. **输入链路延迟差异**：`event.timeStamp` 记录的是事件创建时刻，无法覆盖触摸数字化、操作系统调度和屏幕保护层造成的全部延迟；iOS Safari、Android Chrome、微信内置浏览器和不同刷新率手机需要分别测量。事件时间戳的精度与隐私粗化也存在浏览器差异。[DOM Standard](https://dom.spec.whatwg.org/#dom-event-timestamp)、[MDN Event.timeStamp](https://developer.mozilla.org/en-US/docs/Web/API/Event/timeStamp)
2. **显示与刷新率**：60Hz 与 120Hz 设备的视觉呈现采样误差不同，低端机还会因性能不足被浏览器降到更低渲染机会频率；需要在 60/90/120/144Hz 和低电量/省电模式下各做一轮节拍偏差采样。[MDN requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)、[HTML Standard 事件循环处理模型](https://html.spec.whatwg.org/multipage/webappapis.html#event-loop-processing-model)
3. **音频输出延迟**：扬声器、耳机和蓝牙设备的 `outputLatency` 可能差异很大并在运行中变化；`getOutputTimestamp()` 返回的是估计值，且在未处理音频块时可能为零。若玩家跟随声音敲拍，音频延迟会直接改变主观拍点，需要提供设备校准偏移或允许关闭声音后按视觉拍点游玩。[Web Audio API §1.2.2、§1.2.3](https://www.w3.org/TR/webaudio/#dom-audiocontext-outputlatency)
4. **自动播放与中断**：首次手势可能同时承担解锁音频和输入判定，异步 `resume()` 不能延迟输入；来电、锁屏、蓝牙断开和系统音频焦点切换会触发 `suspended`/`interrupted`，这些状态下不能等待音频时钟恢复。[Chrome Web Audio Autoplay](https://developer.chrome.com/blog/web-audio-autoplay)、[Web Audio API §2.7](https://www.w3.org/TR/webaudio/#interruption-handling)
5. **生命周期事件覆盖**：微信内置浏览器、厂商 WebView 和旧版 Safari 对 `visibilitychange`、`pagehide`、`pageshow`、`freeze`、`resume` 的触发顺序可能不同；应测试切后台 30 秒、锁屏解锁、切应用、返回前进缓存和系统回收，而不能只测桌面标签页。[Chrome Page Lifecycle API](https://developer.chrome.com/docs/web-platform/page-lifecycle-api)、[Page Visibility Level 2](https://www.w3.org/TR/page-visibility-2/#reacting-to-visibilitychange-changes)
6. **时钟精度与隐私模式**：Safari、Firefox 以及开启抗指纹设置的浏览器会降低 `performance.now()`/`event.timeStamp` 精度；窗口边界附近的结果可能跳动。测试应覆盖粗化时钟，并在真实设备上记录 `deltaMs` 分布后决定是否调整 `50ms`/`100ms` 边界。[High Resolution Time §11.1](https://www.w3.org/TR/hr-time-3/#clock-resolution)、[MDN Event.timeStamp](https://developer.mozilla.org/en-US/docs/Web/API/Event/timeStamp)
7. **主线程卡顿与输入排队**：高负载时事件处理器可能晚于事件创建时间执行，rAF 也可能掉帧。虽然 `event.timeStamp` 能保留创建时刻，但画面和声音提示可能已经延迟；应测试 200ms 以上卡顿，确认只取消奖励而不吞掉动作。

## 尚未决定的产品参数

本研究只确定时间基准、后台边界和可测试默认窗口，不决定以下体验参数：节拍来源与 BPM、强拍/普通拍奖励倍率、连击是否跨换怪保留、不同关卡是否使用不同窗口，以及最终窗口数值。产品需求已将节拍来源、判定窗口和连击收益列为待试内容，需由后续原型与真机试玩确认。[产品需求 §6.1](../../docs/product-requirements.md#L224)

## 一手来源

- [High Resolution Time Level 3](https://www.w3.org/TR/hr-time-3/)
- [DOM Standard: Event.timeStamp](https://dom.spec.whatwg.org/#dom-event-timestamp)
- [HTML Standard: Animation frames](https://html.spec.whatwg.org/multipage/imagebitmap-and-animations.html#animation-frames)
- [HTML Standard: Event loop processing model](https://html.spec.whatwg.org/multipage/webappapis.html#event-loop-processing-model)
- [Page Visibility Level 2](https://www.w3.org/TR/page-visibility-2/)
- [Web Audio API](https://www.w3.org/TR/webaudio/)
- [Chrome Page Lifecycle API](https://developer.chrome.com/docs/web-platform/page-lifecycle-api)
- [Chrome Web Audio, Autoplay Policy and Games](https://developer.chrome.com/blog/web-audio-autoplay)
- [Chrome Autoplay policy](https://developer.chrome.com/blog/autoplay/)
- [MDN requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)
- [MDN Event.timeStamp](https://developer.mozilla.org/en-US/docs/Web/API/Event/timeStamp)
- [MDN AudioContext.getOutputTimestamp](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/getOutputTimestamp)

代码与产品约束依据：[`src/game/index.ts`](../../src/game/index.ts)、[`src/main.ts`](../../src/main.ts)、[`src/ui/audio.ts`](../../src/ui/audio.ts)、[`src/ui/controls.ts`](../../src/ui/controls.ts)、[`docs/product-requirements.md`](../../docs/product-requirements.md)。
