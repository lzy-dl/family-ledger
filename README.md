# 家庭账本 Family Ledger

一个在本机运行的家庭收支记录程序：Spring Boot 3 + React，数据用 **Java IO 流** 读写单个 `data/ledger.json`，界面为 macOS 风格（浅色 / 深色可切换）。

> 仓库根目录是包含 `start.bat` 的 `family-ledger` 文件夹。
> 所有命令都在这个目录下执行；`start.bat` 会显式传入 `--ledger.data-dir=%~dp0data`，因此数据固定写在仓库根目录的 `data/ledger.json`，不受启动时所在命令行目录影响。

## 快速开始

### 方式一：一键启动（推荐）

双击项目根目录的 `start.bat`：

1. 首次运行会检查 `frontend/node_modules` 与 `frontend/dist`，缺失时执行 `npm install` / `npm run build`；
2. 然后 `mvn package` 打出 `family-ledger.jar` 并启动，自动打开 <http://localhost:8080>；
3. 数据保存在 `data/ledger.json`（同目录会生成 `.bak` 备份）。

> 要求：JDK 21、Maven 3.9+；首次构建需要 Node 20+ / npm。jar 运行时不需 Node。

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

- **主页**：全部资产余额 + 按资产类型动态生成的小计卡片；本月（自然月 1 日至今）收入/支出对比与结余；本月支出类型柱状图。点击资产区域跳到收入来源，点击柱状图跳到支出出处。
- **家庭成员**：添加、改名、改角色、删除（连带删除其收支记录）；按成员按资产类型设置期初余额。
- **收入来源**：按成员分页；资产类型可选可新增；金额/日期/备注；明细支持编辑、删除、月份筛选与合计。
- **支出出处**：按成员分页；支出类型与扣减资产类型；同上支持编辑、删除、筛选；实时影响主页柱状图与资产余额。
- 首次启动自动创建资产类型（定期/活期/理财产品）与支出类型（日常吃饭/交通出行/房贷/车辆相关/衣服/生活支出）。
- 浅色 / 深色主题，偏好保存在浏览器 localStorage。

## 统计口径

- 资产小计 = 期初余额 + 该资产类型全部收入 − 该类型扣减的支出；总资产 = 各小计之和。
- 支出必须选择扣减的资产类型，与收入共用同一套资产类型。
- 本月 = 当前自然月 1 日至今天；历史月份查整月；未来月份为空。
- 期初余额只进资产，不计入当月收入。
- 金额范围 `0.01 ~ 999999999999.99`，最多两位小数；日期范围 `1970-01-01 ~ 2100-12-31`。
- 成员名、角色、类型名最多 20 字，备注最多 100 字；成员名与类型名不可重名（忽略大小写）。
- 内置类型不可删除；被记录引用的类型不可删除；删除成员会级联删除其全部记录。
- 文件中日期或金额缺失的不完整记录会被忽略，不影响接口与统计。

## 数据文件

`data/ledger.json` 是唯一的真实数据源，结构：

```json
{
  "members": [{ "id": "m-...", "name": "成员A", "role": "本人" }],
  "assetTypes": [{ "id": "at-fixed", "name": "定期", "builtIn": true, "order": 1 }],
  "expenseTypes": [{ "id": "et-food", "name": "日常吃饭", "builtIn": true, "order": 1 }],
  "incomes": [{ "id": "in-...", "memberId": "m-...", "assetTypeId": "at-fixed", "amount": 1000.00, "date": "2026-12-01", "note": "示例收入" }],
  "expenses": [{ "id": "ex-...", "memberId": "m-...", "expenseTypeId": "et-food", "assetTypeId": "at-demand", "amount": 100.00, "date": "2026-12-02", "note": "示例支出" }],
  "openingBalances": [{ "memberId": "m-...", "assetTypeId": "at-fixed", "amount": 5000.00 }]
}
```

备份恢复：停止服务，把 `data/ledger.json.bak` 复制为 `data/ledger.json`，再启动。

## 隐私与 Git 规则

- `family-ledger.jar`、`data/`、`docs/screenshots-local/`、`LOCAL_SETUP.local.md`、`.idea/` 已被 `.gitignore` 排除，禁止用 `git add -f` 强制提交。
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

- 77 个用例：校验器、月份区间、Java IO 存储层、业务服务、跨模块 HTTP 集成。
- 覆盖边界值、异常、NULL、脏数据、备份轮换、重启持久化、自然月/跨年边界。
- 实测覆盖率：整体行 **94.11%**、分支 **78.26%**；`service` 包行 **99.27%**、分支 **79.34%**。
- 覆盖率门槛：整体行 ≥ 70%；`service` 包行 ≥ 85%、分支 ≥ 75%（构建时强制校验）。
- 报告：`backend/target/site/jacoco/index.html`。

### 前端（Vitest + Testing Library + v8 coverage）

```bat
cd frontend
npm run coverage
```

- 77 个用例（含主页点击跳转、收入页默认第一位成员与 Tab 切换的页面级互通测试）：金额/日期/名称/备注校验、格式化、图表换算、弹窗与 Toast、布局与主题、明细表、筛选器、成员/收支/类型/期初余额表单。
- 实测覆盖率：行 **97.47%**、分支 **92.69%**、函数 **91.80%**。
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
│  └─ src/test/java/        77 个后端测试
├─ frontend/                React 18 + Vite + TypeScript
│  ├─ src/components/       布局、图表、表单、明细表、UI
│  ├─ src/pages/            主页 / 成员 / 收入 / 支出
│  ├─ src/lib/              API 客户端、格式化、校验
│  └─ src/**/*.test.*       77 个前端测试
├─ data/                    本机运行数据（Git 忽略）
├─ docs/screenshots/        脱敏截图（可提交）
├─ docs/screenshots-local/  原始截图（本机，Git 忽略）
├─ LOCAL_SETUP.local.md     本机路径与修改前记录（Git 忽略）
├─ start.bat                一键启动（jar）
├─ start-dev.bat            开发模式（前后端热更新）
└─ family-ledger.jar        本地构建产物（Git 忽略，首次 start.bat 生成）
```

## REST 接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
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
| GET/PUT | `/api/opening-balances` | 查询 / 覆盖期初余额 |

错误统一返回 `{ "error": "bad_request|not_found|conflict|storage_error", "message": "..." }`。

## 已知边界

- 单机单用户，无登录与多设备同步。
- 暂不支持改名类型、导入导出 Excel、多币种。
- 资产允许为负数（例如先记支出后期初余额才补录），界面会用红色显示。
