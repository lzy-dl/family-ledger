# 家庭账本 Family Ledger

一个在本机运行的家庭收支记录程序：Spring Boot 3 + React，数据用 **Java IO 流** 读写单个 `data/ledger.json`，界面为 macOS 风格（浅色 / 深色可切换）。

> 仓库根目录是包含 `start.bat` 的 `family-ledger` 文件夹。
> 所有命令都在这个目录下执行；`start.bat` 会显式传入 `--ledger.data-dir=%~dp0data`，因此数据固定写在仓库根目录的 `data/ledger.json`，不受启动时所在命令行目录影响。

## 快速开始

### 方式一：一键启动（推荐）

双击项目根目录的 `start.bat`：

1. 首次运行会检查 `frontend/node_modules` 与 `frontend/dist`，缺失时执行 `npm install` / `npm run build`；
2. 然后 `mvn package` 打出 `family-ledger.jar`；
3. 隐藏控制台启动 `launcher.ps1`，先检查并强制结束占用 8080/5173 的进程；
4. 等待后端 8080 就绪，用 Edge 应用窗口打开（无地址栏、无标签栏，观感接近桌面应用）；
5. 关闭窗口右上角 × 或点击页面“退出”，启动器会先关闭 Edge 窗口，再停止后端；
6. 数据保存在 `data/ledger.json`（同目录会生成 `.bak` 备份）。

> 要求：JDK 21、Maven 3.9+；首次构建需要 Node 20+ / npm。Edge 应用窗口需要安装 Edge；找不到时回退默认浏览器（此时无法自动关窗）。启动与后端日志在 `logs/`。

### 方式二：开发模式（带热更新）

双击 `start-dev.bat`，或手动：

```bat
:: 后端（在仓库根目录执行）
mvn -f backend\pom.xml spring-boot:run

:: 前端（另开窗口）
cd frontend
npm install
npm run dev
```

访问 <http://localhost:5173>，Vite 会把 `/api` 代理到 8080。

## 功能

- **登录**：首次启动用一个性初始密码登录（登录页只需密码），登录成功后强制进入“设置账号”页设置用户名与新密码，初始密码立即作废；密码只以 bcrypt 哈希保存在本机 `data/auth.json`。登录成功后后端签发令牌（仅存内存，重启即失效），`/api/**` 除登录/状态/退出外都要求 `Authorization: Bearer <token>`；令牌保存在浏览器 `localStorage`，刷新页面免登录。登录页“退出”与顶栏电源键行为一致。
- **主页**：全部资产余额 + 按资产类型动态生成的小计卡片；本月（自然月 1 日至今）收入/支出对比与结余；本月支出类型柱状图；支出类型环形占比图：默认统计“年初至系统日的前一天”，可用年/月/日下拉调整基准日，区间始终为“基准年 1 月 1 日 → 基准日”。点击资产区域跳到收入来源，点击柱状图跳到支出出处。
- **家庭成员**：添加、改名、改角色、删除（连带删除其收支记录）；角色“本人”全局只能一位（已有本人时其他成员的“本人”按钮禁用、手输会被拒绝；原本人改角色或被删除后释放）；编辑“本人”时可重置登录密码（原始密码 + 新密码 + 确认，独立按钮，其他成员没有该区域）；按成员按资产类型设置期初余额；成员页也提供“金融机构”添加入口。
- **收入来源**：按成员分页；资产类型可选可新增；金额/日期/备注；日期默认当天，用年/月/日下拉选择，不能选未来日期（日只列到当天）；明细支持编辑、删除、日期筛选与合计（默认当月 1 日至今天，选过去的月自动按整月）；点击日期、类型、金额、备注表头可排序，重复点击切换升降序。
- **支出出处**：按成员分页；支出类型与扣减资产类型；同上支持编辑、删除、日期筛选与排序；实时影响主页柱状图与资产余额。
- **金融机构**：可自定义添加银行/券商；收入、支出、期初余额都可关联；主页按机构展示各资产类型余额、合计和圆形占比图（机构合计为 0 时不显示，负数仍显示）；旧记录/未选择归“未分配”。
- **金额输入**：收入/支出弹窗与期初余额输入框的 `0.00` 都是 placeholder，聚焦时消失；空值或输入 0 一律按 0 记录；输入 0 后失焦/再次打开恢复 placeholder；只接受数字与最多两位小数，自动过滤文字/负号。
- **计算器**：收入/支出弹窗金额旁可展开简易计算器，支持 + − × ÷ 与小数；按“=”计算，“确认填入”把结果写回金额；负数与除零结果不可填入。
- **页面标题**：子页面只在顶栏显示一次菜单名，页头不再重复标题，只保留说明与操作。
- 首次启动自动创建资产类型（定期/活期/理财产品）与支出类型（日常吃饭/交通出行/房贷/车辆相关/衣服/生活支出）。
- 浅色 / 深色主题，偏好保存在浏览器 localStorage。
- **退出程序**：右上角电源按钮；Edge 应用窗口模式下先关窗口，启动器再停后端；普通浏览器回退时则停后端并提示手动关页。

## 统计口径

- 资产小计 = 期初余额 + 该资产类型全部收入 − 该类型扣减的支出；总资产 = 各小计之和。
- 金融机构余额 = 该机构期初 + 收入 − 支出；机构合计 + 未分配 = 总资产。
- 支出占比：年 = 当年 1 月 1 日至今天；月 = 当月 1 日至今天；日 = 今天；按支出类型汇总。
- 支出必须选择扣减的资产类型，与收入共用同一套资产类型。
- 本月 = 当前自然月 1 日至今天；历史月份查整月；未来月份为空。
- 期初余额只进资产，不计入当月收入。
- 收入/支出金额允许 0（金额框留空也按 0 记录），最大 999999999999.99，最多两位小数；期初余额同样允许 0。日期范围 `1970-01-01 ~ 2100-12-31`。
- 成员名、角色、类型名最多 20 字，备注最多 100 字；成员名与类型名不可重名（忽略大小写）。
- 内置类型不可删除；被记录引用的类型不可删除；删除成员会级联删除其全部记录。
- 文件中日期或金额缺失的不完整记录会被忽略，不影响接口与统计。

## 数据文件

`data/ledger.json` 是唯一的真实数据源，结构：

```json
{
  "members": [{ "id": "m-...", "name": "成员A", "role": "本人" }],
  "institutions": [{ "id": "inst-...", "name": "招商银行", "order": 1 }],
  "assetTypes": [{ "id": "at-fixed", "name": "定期", "builtIn": true, "order": 1 }],
  "expenseTypes": [{ "id": "et-food", "name": "日常吃饭", "builtIn": true, "order": 1 }],
  "incomes": [{ "id": "in-...", "memberId": "m-...", "institutionId": "inst-...", "assetTypeId": "at-fixed", "amount": 1000.00, "date": "2026-12-01", "note": "示例收入" }],
  "expenses": [{ "id": "ex-...", "memberId": "m-...", "institutionId": "inst-...", "expenseTypeId": "et-food", "assetTypeId": "at-demand", "amount": 100.00, "date": "2026-12-02", "note": "示例支出" }],
  "openingBalances": [{ "memberId": "m-...", "institutionId": "inst-...", "assetTypeId": "at-fixed", "amount": 5000.00 }]
}
```

备份恢复：停止服务，把 `data/ledger.json.bak` 复制为 `data/ledger.json`，再启动。

## 隐私与 Git 规则

- `family-ledger.jar`、`data/`、`logs/`、`docs/screenshots-local/`、`LOCAL_SETUP.local.md`、`.idea/` 已被 `.gitignore` 排除，禁止用 `git add -f` 强制提交。
- 仓库只保留 `docs/screenshots/` 下的脱敏截图；真实数据、原始截图、本机路径说明均只留在本机。
- 本机另有一份 `LOCAL_SETUP.local.md`（不提交），记录本机绝对路径、环境版本和本次修改前的原文；从仓库拉取后按它做本地化。

## 界面（脱敏截图）

以下截图使用空账本生成，不含成员姓名、金额或本机路径。

![主页](docs/screenshots/dashboard.png)
![收入来源](docs/screenshots/income.png)
![支出出处](docs/screenshots/expenses.png)
![家庭成员](docs/screenshots/members.png)

## 测试

### 后端（JUnit 5 + MockMvc + JaCoCo）

```bat
cd backend
mvn verify
```

- 90 个用例：校验器、月份区间、Java IO 存储层、业务服务、金融机构、支出占比、跨模块 HTTP 集成。
- 覆盖边界值、异常、NULL、脏数据、备份轮换、重启持久化、自然月/跨年/跨日边界。
- 实测覆盖率：整体行 **94.55%**、分支 **77.81%**；`service` 包行 **98.10%**、分支 **78.90%**。
- 覆盖率门槛：整体行 ≥ 70%；`service` 包行 ≥ 85%、分支 ≥ 75%（构建时强制校验）。
- 报告：`backend/target/site/jacoco/index.html`。

### 前端（Vitest + Testing Library + v8 coverage）

```bat
cd frontend
npm run coverage
```

- 全量 **138 个用例**（含登录/设置账号、主页点击跳转、支出占比基准日切换、收入页默认第一位成员与 Tab 切换、日期筛选、金额排序、退出按钮、金额输入 placeholder、计算器填入、金融机构占比的页面级测试）：金额/日期/名称/备注校验、格式化、图表换算、弹窗与 Toast、布局与主题、明细表、筛选器、成员/收支/类型/期初余额表单。覆盖率未重跑（提交前统一跑 `npm run coverage`）。
- 实测覆盖率：行 **94.43%**、分支 **90.51%**、函数 **87.61%**。
- 覆盖率门槛：核心代码行 ≥ 70%。
- 报告：`frontend/coverage/index.html`。

## 目录结构

```
family-ledger/
├─ backend/                 Spring Boot 3（Java 21）
│  ├─ src/main/java/com/familyledger/
│  │  ├─ model/             成员、类型、收支、期初余额、LedgerData
│  │  ├─ storage/           JsonLedgerStore（Java IO 流 + 原子替换 + .bak）
│  │  ├─ service/           校验、统计、账本业务
│  │  ├─ web/               REST 控制器、异常处理、CORS
│  │  └─ dto/               请求/响应记录
│  └─ src/test/java/        90 个后端测试
├─ frontend/                React 18 + Vite + TypeScript
│  ├─ src/components/       布局、图表、表单、明细表、UI
│  ├─ src/pages/            主页 / 成员 / 收入 / 支出
│  ├─ src/lib/              API 客户端、格式化、校验
│  └─ src/**/*.test.*       118 个前端测试
├─ data/                    本机运行数据（Git 忽略）
├─ docs/screenshots/        脱敏截图（可提交）
├─ docs/screenshots-local/  原始截图（本机，Git 忽略）
├─ LOCAL_SETUP.local.md     本机路径与修改前记录（Git 忽略）
├─ launcher.ps1             Edge 应用窗口启动器（隐藏控制台）
├─ logs/                    启动与后端日志（Git 忽略）
├─ start.bat                一键启动（隐藏控制台 + Edge app 窗口）
├─ start-dev.bat            开发模式（前后端热更新）
└─ family-ledger.jar        本地构建产物（Git 忽略，首次 start.bat 生成）
```

## REST 接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/auth/status` | 登录状态（是否需要设置账号、令牌是否有效），公开 |
| POST | `/api/auth/login` | 登录，返回 `{token, mustSetCredentials}`，公开 |
| POST | `/api/auth/setup` | 首次登录后设置用户名与新密码，需令牌 |
| POST | `/api/auth/password/reset` | “本人”编辑里重置登录密码（原密码 + 新密码），需令牌 |
| GET | `/api/home/summary?month=YYYY-MM` | 主页汇总（省略月份取当前月） |
| GET/POST | `/api/members` | 成员列表 / 新增 |
| PUT/DELETE | `/api/members/{id}` | 修改 / 删除（级联） |
| GET/POST | `/api/asset-types` | 资产类型 |
| DELETE | `/api/asset-types/{id}` | 删除自定义且未使用的资产类型 |
| GET/POST | `/api/expense-types` | 支出类型 |
| DELETE | `/api/expense-types/{id}` | 删除自定义且未使用的支出类型 |
| GET | `/api/incomes?memberId=&month=` | 收入明细 |
| POST/PUT/DELETE | `/api/incomes[/{id}]` | 增改删收入 |
| GET | `/api/expenses?memberId=&month=` | 支出明细 |
| POST/PUT/DELETE | `/api/expenses[/{id}]` | 增改删支出 |
| GET | `/api/home/expense-breakdown` | 支出类型占比，`period=year&date=yyyy-MM-dd`（date 省略取今天；统计年初至 date） |
| GET/POST | `/api/institutions` | 金融机构列表 / 新增 |
| DELETE | `/api/institutions/{id}` | 删除未被记录引用的金融机构 |
| GET/PUT | `/api/opening-balances` | 查询 / 覆盖期初余额 |
| POST | `/api/system/exit` | 仅本机回环地址、JSON 请求；停止后端服务 |

除登录、状态、退出外，所有接口都需要 `Authorization: Bearer <token>`，缺失或失效返回 401。

错误统一返回 `{ "error": "bad_request|not_found|conflict|unauthorized|storage_error", "message": "..." }`。

## 已知边界

- 单机单用户，无登录与多设备同步。
- 暂不支持改名类型、导入导出 Excel、多币种。
- 资产允许为负数（例如先记支出后期初余额才补录），界面会用红色显示。
- 退出按钮：Edge 应用窗口模式下先关窗口、启动器再停后端；找不到 Edge 时回退默认浏览器，无法自动关窗；开发模式仅停后端，Vite 需手动停止。
- 启动时会强制结束占用 8080/5173 的进程，请勿在这两个端口运行其他重要服务。
