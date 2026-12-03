# GymBook · Loon 单文件脚本

版本 **1.3.0**。西南林业大学共享健身房预约，运行文件只有 `gymbook.js`；可以通过带界面的远程设置插件或脚本订阅使用，无需复制本地 JS。默认预约北京时间**当天（daysAhead=0）的晚间场次（20:00–21:50）**，选择尚未开始的第一个可用预约点。实际预约时段以学校接口返回为准。

## 在 Loon 详情页调整预约时间（推荐）

添加 [GymBook-Settings.plugin](https://raw.githubusercontent.com/Diane-Birch/gymbook/main/GymBook-Settings.plugin) 作为 **Loon 远程插件**，打开“GymBook · 预约设置”详情即可编辑。它提供原生输入框、场次选择和定时开关，底层继续使用同一个远程 `gymbook.js`。

已有 `GymBook.list` 订阅或旧 GymBook 预约插件的用户，切换到设置插件时先停用原来的订阅/旧插件，避免两套计划同时生效。新插件已包含自动获取 Cookie 和定时任务，无需再保留另一套。Cookie、历史记录和防重复记录会沿用；预约参数以新设置页显示为准，之前 setup 保存的时间不会自动回填到原生界面。

| 设置项 | 怎么填 |
| --- | --- |
| 预约几天后 | `0` 当天，`1` 明天；按北京时间计算 |
| 固定预约日期 | 一般留空；只约某一天时填 `YYYY-MM-DD`，优先于“预约几天后” |
| 预约场次 | 选择上午、午后、下午、傍晚或晚间 |
| 具体入场时间 | 如 `20:20`；留空自动选择该场次尚未开始的首个可用点 |
| 每天执行时间（Cron） | 例如每天 08:00 填 `0 8 * * *`；07:30 填 `30 7 * * *`；19:05 填 `5 19 * * *`，按设备时区执行 |
| 启用定时预约 | 新安装默认关闭；核对以上设置后开启 |

例如要“每天 07:30 提交、预约当天晚间 20:20”：将每天执行时间填 `30 7 * * *`，预约几天后填 `0`，固定日期留空，场次选“晚间”，具体入场时间填 `20:20`。

**保存设置后，下一次执行直接读取这些值，不需要编辑 JSON 或重新运行 setup。** 若当前有任务正在执行，该次继续使用启动时的参数。场次或时间不存在、已开始、没有名额时会停止，不会悄悄改约其他时间。

“手动操作”默认是“查看当前设置”。选择后运行插件里的 **GymBook · 运行所选操作**，可以核对实际预约日期和入场时间；该操作无需 Cookie，也不会访问学校。还可选择“查询名额”“立即预约”“查看预约记录”“查看接口日志”。只有“立即预约”会在手动运行时提交申请；手动操作选项不改变定时任务的预约行为。

自动获取 Cookie 仍按下节启用 MitM 并打开学校预约表单；新插件的 `[MitM]` 已声明学校域名。以下 JS/订阅安装方式供不使用设置插件的用户选择。

## 打开预约页面自动更新 Cookie（推荐）

已经订阅 `GymBook.list` 的用户，更新原订阅即可获得“GymBook · 自动更新 Cookie”响应重写规则。新版清单的 JS 地址带有 `?v=1.3.0`，用于避开旧版本缓存，所有任务仍使用同一个 JS 文件。

1. 更新 [GymBook.list 订阅](https://raw.githubusercontent.com/Diane-Birch/gymbook/main/GymBook.list)。
2. 开启 Loon 的脚本与 MitM，确认 Loon 的 CA 证书已经安装并在 iOS 中完全信任。清单已声明 `hostname = xg.swfu.edu.cn`，确认该域名出现在 MitM 生效列表中；若有排除该域名的配置，需调整排除项。
3. 保持 Loon 运行，在钉钉或浏览器中登录学校系统，进入**共享健身房预约表单**，等场地列表加载出来。若页面原本已打开，重新进入或刷新一次。
4. Cookie 发生变化时，会提示 **“GymBook / Cookie 已自动更新”**。相同值再次进入页面时只记录 `UNCHANGED`，避免重复通知。关闭了通知时，可在“自动更新 Cookie”运行日志中确认 `SAVED`。
5. 运行 **GymBook · 查询** 检查登录和预约设置；后续定时任务直接使用保存的 Cookie。

首次使用也能通过此方式保存 Cookie，无需先运行 setup。学校会话过期时，先在学校完成重新登录，再打开预约页面；脚本不会自动登录或绕过学校认证。

规则只观察预约页面的 `getInitDataSource` 成功响应：HTTP 200、业务 code=200 且存在场地列表时，提取该请求的 `sid` / `BPM_SID`，合并同一响应返回的 Cookie 轮换信息，保存到本机。失败响应、登录页、无有效 Cookie 的请求不会覆盖原配置。整个获取过程不发起额外接口调用、不提交预约，原始请求和响应原样放行；预约日期、场次和历史记录保留。

已有独立 Cron 脚本的用户，自动获取规则生效后，将定时任务的参数改为 `{"action":"book"}`（可保留 daysAhead/session 等预约选项），使其读取本机 Cookie。参数里手工填写的 cookie 优先级更高，会覆盖自动获取的值。之前用于 setup 的手动脚本仅在确需手工更新时运行。

如果只有打开学校首页，没有进入预约表单，可能不会触发此规则。无通知时，查看自动更新入口的日志；没有日志则核对规则是否启用、MitM 证书和域名、页面是否重新发出了初始化请求。只需让 `xg.swfu.edu.cn` 的流量经过 Loon，无需开启额外的抓包记录。

## 直接使用远程 JS

在 Loon 新建脚本，填写这些字段：

| 字段 | 内容 |
| --- | --- |
| 名称 / Tag | GymBook |
| 类型 | Cron（定时脚本） |
| 脚本位置 | Remote / 远程 URL |
| 脚本链接 | `https://raw.githubusercontent.com/Diane-Birch/gymbook/main/gymbook.js` |
| Cron | `0 8 * * *`（设备时区，每天 08:00；示例时间，可自行修改） |
| 超时 | 420 秒 |
| 调试 / Debug | 开启，用于保留完整接口日志 |

首次检查时，**参数**填写下列 JSON，将占位符换成你自己的 Cookie：

```json
{"action":"query","cookie":"sid=你的sid; BPM_SID=你的BPM_SID","daysAhead":0,"session":"晚间"}
```

运行后应显示“查询完成（未提交预约）”，并在运行记录中看到接口日志。确认日期、场地和学校须知后，将 `"action":"query"` 改成 `"action":"book"`，保存并启用定时任务。**手动执行 book 也会立即提交申请。** 若一直保留 query，定时任务只会查询。

支持直接把 `sid=...; BPM_SID=...` 当参数粘贴，此时默认执行预约。首次检查建议使用上面的 query JSON。

Cookie 从已登录的 `xg.swfu.edu.cn` 请求头复制。建议将同一次登录的 `sid` 和 `BPM_SID` 用分号合并；脚本允许只有一个，但实际是否有效由学校登录接口判断。`Hm_lvt_...` 等统计 Cookie 无需填写。学校登录失效时更新 Loon 参数即可，GitHub 文件保持不变。

## 使用“脚本订阅”入口

Loon 的“脚本链接”接收 JS；“脚本订阅”接收包含任务配置的文本。两个链接用途不同：

| 入口 | 链接 |
| --- | --- |
| 可在详情页修改时间的远程插件 | [GymBook-Settings.plugin](https://raw.githubusercontent.com/Diane-Birch/gymbook/main/GymBook-Settings.plugin) |
| 单个脚本的远程地址 | [gymbook.js](https://raw.githubusercontent.com/Diane-Birch/gymbook/main/gymbook.js) |
| 脚本订阅地址 | [GymBook.list](https://raw.githubusercontent.com/Diane-Birch/gymbook/main/GymBook.list) |

`GymBook.list` 是任务清单，其中自动获取 Cookie、预约、查询、历史、日志五个入口全部调用同一个 `gymbook.js`。无需下载多份脚本。

订阅使用本机保存的 Cookie。推荐使用上面的自动获取方式；不启用自动获取时，也可按以下步骤手动保存：

1. 新建一个使用上述 JS 链接的 Generic（手动）脚本，开启 Debug，参数填：

   ```json
   {"action":"setup","cookie":"sid=你的sid; BPM_SID=你的BPM_SID","daysAhead":0,"bookingDate":"","session":"晚间"}
   ```

2. 手动运行一次，看到“配置已保存到本机”。setup 仅检查格式并保存，不访问学校、不提交预约。
3. 将这个手动脚本参数改成 `{"action":"query"}`，执行查询，确认登录、日期、场地和学校须知。
4. 添加上表的 `GymBook.list` 订阅。包含每天 08:00 预约，以及手动查询、历史、日志入口。Cron 按设备时区执行；08:00 不是保证的学校放号时间。

手动更新 Cookie 或默认场次，可以重新运行 setup。setup 会保留未提供的设置，清空固定日期请显式填写 `"bookingDate":""`。普通 book/query 参数只影响当次运行，不会修改保存的默认设置。新旧脚本共用本机预约历史与防重复记录；新版本不会自动导入旧插件的预约天数。

也可直接在当前配置文件已有的 `[Script]` 段加入一条远程任务（仅保留一种定时方式）：

```ini
cron "0 8 * * *" then script("https://raw.githubusercontent.com/Diane-Birch/gymbook/main/gymbook.js", `{"action":"book","cookie":"sid=你的sid; BPM_SID=你的BPM_SID","daysAhead":0}`) with tag="GymBook", timeout=420, debug=true
```

这段配置含你的 Cookie，仅保存在自己的 Loon 配置中。仓库源码和公开订阅保持不含个人凭证。

## 参数

| 参数 | 默认值 / 用途 |
| --- | --- |
| `action` | `book`：预约；`query`：只查询；`history`：本机申请记录并回查最近一条；`logs`：最近三次接口日志；`settings`：查看当前设置；`setup`：保存本机默认设置 |
| `cookie` | 在参数中填写，或打开预约页面自动获取 / 通过 setup 事先保存。显式传空值会报错，不回退到本机 Cookie |
| `daysAhead` | `0` 当天；`1` 明天；范围 0–90，按北京时间计算 |
| `bookingDate` | 空；固定日期 `YYYY-MM-DD` 优先于 daysAhead；过期会报错 |
| `session` | `晚间`；另支持 上午、午后、下午、傍晚，以及 morning、afternoon、late-afternoon、evening、night |
| `preferredStart` | 空，自动选择；可填 `20:20`，仅选择该起点且必须属于所选场次 |
| `venueId` | 空，仅有一个场地时自动选择；多个场地时提示编号 |
| `phone` | 空，默认读取学校账号联系方式 |
| `notify` | `true`，发送运行结果通知 |
| `logDetail` | `完整`，请求与响应正文；`摘要`只保留接口链路和状态 |

## 接口日志与预约结果

开启 Loon 的 Debug 后，脚本运行记录的 Log 包含启动版本、实际动作、预约日期、每次请求的方法/URL/请求头/请求体、响应状态/响应头/响应体、耗时和业务返回码。Cookie、Token 和常见个人信息字段会脱敏。超长单项正文上限 256 Ki 字符，会明确显示截断标记；本机缓存每次最近约 1 Mi 字符，保留三次运行。

参数改成 `{"action":"logs"}` 可输出最近三次日志，无需 Cookie，也不访问学校。日志参数不会覆盖预约设置。

“脚本已完成”只代表 JavaScript 结束。应查看最后的 `RUN_RESULT`：

- **查询完成**：本次只查询，没有提交。
- **预约申请已提交**：已完成三步提交，并回查到申请记录和流程进展；最终审批仍以学校为准。
- **接口已受理，状态待核对 / 提交结果待核对**：结果未确认，需要查看学校原平台；脚本保留本机记录并阻止同场次盲目重试。
- **更新 Cookie / 暂无名额 / 执行未完成**：失败原因和最后接口会写入日志。

如果 Log 完全为空，请核对 Debug 已开启、实际脚本 URL 正确，以及 Loon 已下载到 v1.3.0。预约/查询任务会输出 BOOT，自动获取入口会输出 COOKIE_CAPTURE。升级后仍没有对应行，则尚不能据此判断是学校拒绝还是脚本未正常加载。自动获取的日志保存在其自身运行记录里，不占用最近三次预约/查询日志缓存。

## 开发与验证

```sh
node build.mjs
node --test test/loon.test.mjs
```

`src/` 和 `test/` 用于维护；Loon 只执行构建后的 `gymbook.js`。测试使用模拟学校接口，覆盖三步提交顺序、当天/跨日选择、登录失效、网络中断、重复保护、Cookie 轮换、参数持久化、日志脱敏，以及自动获取的成功/失效响应、账号切换、存储失败、旧任务并发写入和原响应放行。设置插件另外验证参数绑定、显示值覆盖旧默认值、查询不提交、手动操作不影响定时任务、Cookie 共用和无 Cookie 预览。测试不会提交真实申请；实际 iPhone/Loon 界面、调度和当前学校接口仍需设备运行验证。

配置使用 [Loon 官方 Script 语法](https://nsloon.app/docs/Script/script_v2/)，要求 Loon 3.5.1 (983) 或以上。主动查询/预约只请求 `https://xg.swfu.edu.cn`。手动填写 Cookie 的模式无需 MitM；自动获取模式需要对该域名启用 [MitM](https://nsloon.app/docs/MitM/)。
