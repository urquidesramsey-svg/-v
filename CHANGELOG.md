# 1.2.0 · 2026-12-30

新增独立的增量 JSON 导入：多个人物、共享事件、人物行为、AI 分析和阶段性判断可一次追加。ID 优先匹配人物，同名不同 ID 须确认；引用统一重映射。预览显示新增、重复、冲突及完整内容，全部通过后使用原事务与 revision 保护一次写入。已有数据、训练、复盘和设置不覆盖；同 ID 同内容跳过，冲突阻止整批。

设置新增“复制 AI 导入格式”和可查看的完整说明与虚构示例。新增推测仅接受待验证，新增判断仅接受单次推断、空历史；AI 正文独立。原完整备份与 Schema 1 兼容不变，Schema 仍为 2，物理数据库仍为 1。

新增 `incremental-import.js`、`import-format.js`、`IMPORT_FORMAT.md`、增量测试与虚构 JSON；更新 app/styles/model 版本、package、SW、Pages 白名单及文档。38 项 Node 测试和 13 项真实 IndexedDB 检查通过；浏览器完成文件选择、预览、保存、同名匹配、重复和冲突检查。真机检查范围见 TESTING。

---

# 1.1.0 · 2026-12-30

在 V1.0 上增量完成 P0、P1、P2，保留原生技术架构、五个页面、视觉样式、主题和原 Pages 地址。

## 完成功能

- 共享事件与多个关联人物，独立行为/推测/验证；快速新建人物、后续添加或解除关联。
- 为人处事的可选分析模板；通用推测保留，详细内容默认折叠。
- 每事件多条 AI 讨论，CRUD、复制、长篇粘贴、折叠和安全 Markdown。
- 单事件 JSON/Markdown，范围选择、匿名处理、预览、与完整备份格式隔离。
- 可编辑的八种分析提示，恢复默认及手动周使用记录。
- 人物阶段性判断，完整修正快照、原因与证据引用；保留原八维笔记。
- 待观察问题及自然出现的后续事件关联。
- 周统计区分事件、实际人物记录、去重人物、新判断及修正历史；原训练与五个答案保留。

## 数据与兼容

Schema 1 升级为 2，`samples` 转为 `events + behaviors`；每条旧样本 ID 在两个集合中分别保留。不复制共享背景，不合并旧样本。

新增 `aiAnalyses / tools / judgments / questions`；复盘增加工具名称快照。数据库名、state 仓库、data 键、物理版本 1 均不变。迁移失败不写回，重复迁移不重复生成记录，revision 保护仍生效。删除人物保留共享事件。

完整备份仍标识 `guanren`，格式版本升级为 2，同时支持旧版备份导入。事件导出标识 `guanren-event`，不能用于整库恢复。无真实数据提交。

## 文件修改

| 修改 | 文件 |
| --- | --- |
| 现有业务、存储与页面 | `app.js`、`model.js`、`storage.js`、`styles.css` |
| 新增兼容与独立模块 | `legacy-v1.js`、`tools.js`、`event-export.js`、`markdown.js` |
| 更新版本、离线资源与部署白名单 | `package.json`、`sw.js`、`.github/workflows/pages.yml` |
| 私密导出文件忽略规则 | `.gitignore` |
| 扩充测试 | `tests/model.test.mjs`、`tests/storage-browser.js` |
| 新增测试和虚构夹具 | `tests/fixtures.mjs`、`tests/knowledge.test.mjs`、`tests/weekly.test.mjs` |
| 文档 | `README.md`、`TESTING.md`、`DEPLOY.md`、本文件 |

`index.html`、manifest、原图标、theme.js 和测试 HTML 保持兼容，不需要改动。

## 验收与发布

24 项 Node 自动测试、8 项真实 IndexedDB 检查通过。浏览器验证了多人记录、AI 转义、匿名预览、判断历史、问题关联、周复盘、390px 手机/1280px 桌面、停服离线重开与保存、手动缓存更新、两个窗口的冲突保护。

发布仍是 `main` 提交触发 GitHub Actions，先语法检查和 `npm test`，再部署静态白名单。设备上保存当前记录 → 设置检查更新 → 更新应用；无需清除网站数据。首次升级建议先导出完整旧备份。

P0/P1/P2 无计划内功能遗留。真实 iPhone 主屏幕窗口、软键盘、系统文件下载/导入与 Safari 存储隔离需要真机核验，详见 TESTING。Markdown 是基本阅读子集，不是完整 CommonMark；匿名不保证去除自由文本的全部可识别信息。没有自动 AI、云同步或自动人格标签。
