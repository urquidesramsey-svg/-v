# 部署到 GitHub Pages

目标仓库：`urquidesramsey-svg/-v`

项目不需要服务器、API Key、数据库服务或 npm 安装。只发布静态应用代码；人物记录始终留在浏览器。

## 方式一：GitHub Actions（推荐）

1. 将本项目目录中的文件放到仓库根目录。必须包含隐藏文件夹 `.github/workflows/`；不要把外层 `guanren/` 一并套在根目录下。
2. 打开仓库 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions**。
3. 将代码提交到 `main`。若仓库默认分支不同，请同时修改工作流中的 `branches: [main]`。
4. 打开 **Actions → Deploy 观人 to GitHub Pages**，等待测试与部署成功。如代码早于 Pages 设置提交，点击 **Run workflow** 手动运行一次。
5. 打开 GitHub 返回的部署地址。此仓库通常为：

   <https://urquidesramsey-svg.github.io/-v/>

6. 在设置页等到“离线资源已就绪”，再通过 Safari 添加到主屏幕。

若仓库为空，使用 Git 的示例：

```sh
git clone https://github.com/urquidesramsey-svg/-v.git guanren-repo
# 将交付项目里的文件（包括 .github、.nojekyll）复制到 guanren-repo/
cd guanren-repo
git add .
git commit -m "Build Guanren local-first observation PWA"
git push origin main
```

GitHub 认证请通过正常登录流程完成，不要把密码或访问令牌写进源码、README 或工作流。

## 方式二：无需 Actions 源文件的手动上传

应用本身没有构建步骤，也可通过仓库网页的 **Add file → Upload files** 上传以下内容到根目录：

- `index.html`
- `app.js`、`model.js`、`legacy-v1.js`、`storage.js`、`tools.js`、`event-export.js`、`markdown.js`、`incremental-import.js`、`import-format.js`、`theme.js`、`sw.js`
- `styles.css`
- `manifest.webmanifest`
- 整个 `assets/` 文件夹
- 可选上传 README、部署与测试文档

然后在 **Settings → Pages** 选择 **Deploy from a branch → main → /(root) → Save**。该方式由 GitHub 默认的 Pages 发布流程提供静态文件，不使用本项目的自定义工作流。若已上传 `.github/workflows/pages.yml`，请使用方式一，不要同时混用。

免费 GitHub Pages 通常要求公开仓库；公开的是应用代码，不是本机记录。详见 [GitHub Pages 官方说明](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)。

## 已有仓库的注意事项

- 先检查已有文件，不要直接覆盖其他项目；保留原分支与提交历史。
- 不要提交 JSON 人物备份。`.gitignore` 已忽略常见备份文件名，但仍需核对提交文件。
- 本项目只使用 hash 路由，如 `#samples`，不需要额外的路由重写或 404 页面。
- `./` 相对资源路径适配仓库子目录。不需要将项目名写死到源码。

## 更新版本

1. 修改源文件，运行 `npm test` 及 JS 语法检查。
2. 修改 `sw.js` 的 `VERSION`（例如 `1.2.0-20261230-r2`），并同步 `model.js` 的 `APP_VERSION` 和 package 版本；数据 Schema 与 IndexedDB 物理版本分别管理，不因静态更新随意改动。
3. 推送代码，等待 Pages 部署成功。
4. 旧设备联网打开应用或在设置中“检查更新”。新资源准备好后出现“更新应用”；保存当前内容后再更新。
5. 数据留在 IndexedDB，不会被清理旧静态缓存的操作删除。V1.1 已实现 Schema 1 → 2 的原子迁移，库名、state 仓库和 data 键不变；失败不写回，禁止以清除数据解决升级。

## 常见问题

**404**：检查 Pages 来源、分支、`index.html` 所在位置，以及 Actions 是否成功。第一次发布可能需几分钟。

**页面还是旧版本**：保持联网，设置里检查更新。不要为了更新而清除浏览器网站数据，那也会删除人物记录。

**页面能开但离线不能开**：确认使用 HTTPS（本机 localhost 除外），第一次完整联网访问，所有图标和脚本都已上传，`sw.js` 请求不是 404。

**导入提示格式不正确**：请选择本应用导出的完整 JSON，不能只截取数组；`app: "guanren-event"` 的单事件 JSON 不是完整备份。错误文件不会覆盖当前数据。

**手机看不到电脑记录**：设备之间没有自动同步。电脑导出 JSON，经你选择的方式发送给手机，再在手机导入。

**安装后看不到浏览器原记录**：Safari 标签页与主屏幕应用可能使用不同存储环境。先在原环境导出，再在新环境导入。

## V1.1 更新和回退

当前仓库已经启用 GitHub Actions，无需再次更改 Pages Source。更新仍提交到原来的 `main` 分支与 `/-v/` 地址。工作流会先运行语法检查和 `npm test`，只部署静态白名单；测试页和虚构夹具不会进入站点。

新增生产模块必须同时列入 `sw.js` 的 CORE 和工作流 `cp` 清单。保持相对路径。用户记录在浏览器，不在构建产物中。

升级前建议导出旧版完整备份。已升级为 Schema 2 的数据库不能直接交给 Schema 1 程序读取；**不要只回退应用代码后继续写入同一库**。优先发布兼容 Schema 2 的修复。确需回退时，使用另一个测试路径/浏览器环境并导入事先保留的旧版备份，先核对再迁移，不覆盖唯一原始数据。

## V1.2 增量导入

Schema 仍为 2，IndexedDB 物理版本仍为 1，无新迁移。新增 `incremental-import.js`、`import-format.js` 必须与其余静态文件一起发布并预缓存。完整格式文档和 tests 中虚构 JSON 示例仅留在源码，不部署到 Pages。

更新后设置页显示 1.2.0，并出现独立的增量导入与复制格式入口。使用增量文件时选择“选择增量 JSON”，完整备份仍使用“选择备份”。
