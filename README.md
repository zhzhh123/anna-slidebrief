# SlideBrief · 汇报工坊

面向需要做项目汇报、提案或课堂分享的用户。用 Anna AI 把主题和零散素材组织成 4、6 或 8 页演示文稿，再逐页编辑，下载可在 PowerPoint 中修改的 16:9 PPTX。

- Anna staging App name `SlideBrief · 汇报工坊`
- Slug `slidebrief-ppt`
- 开发者命名空间 `@clind/slidebrief-ppt`

![SlideBrief 四页提案示例](assets/preview.png)

## 体验

1. 在 Anna 打开 App。工作区自带一套四页示例，可以直接预览、换主题、编辑和下载。
2. 填写素材和听众，选择简体中文或英文。点击「生成幻灯片」后，Anna 将素材整理成封面、内容页和行动页。
3. 选择缩略图，点击「编辑本页」修改文字或更换版式。要点列表适合发现和证据，并列卡片适合选项，步骤流程适合有先后关系的行动。点击「保存草稿」将当前版本存入 Anna，或点击「下载 PPTX」。

![四页示例中的步骤流程版式](assets/layout-preview.png)

## 实现

Vite 构建静态 UI，Anna App Runtime 通过 iframe Host API 调用 `llm.complete`。每次点击生成只发起一次请求，优先选用 staging 目录中的 Qwen 3.8 Flash，输出上限随页数调整。界面显示 Anna 返回的实际 CU。模型返回完整 JSON 后，客户端检查页数、字段、文字长度和每页的要点数。失败时保留当前演示，由用户决定是否重试。

预览和 PptxGenJS 共用版式与色板。导出的 PPTX 使用原生文本框和形状。编辑、切换主题、生成示例文件都在浏览器内完成。保存按钮用 Anna Storage 保存一份当前稿件。

## 开发与检查

需要 Node 22 或更新版本。

```sh
npm ci
npm run dev
npm test
npm run build
npm run validate
```

直接访问 Vite 地址可以体验样稿和 PPTX 导出。AI 生成与 Anna 草稿保存需要 Anna App 窗口。开启本地开发服务器后，可用 `npx playwright install chromium` 安装浏览器，再执行 `npm run test:browser`。也可以用环境变量 `SLIDEBRIEF_BROWSER=chrome` 运行已安装的 Chrome。

通过 Anna 官方开发窗口连接 staging，使用真实模型生成四页简体中文提案（约 0.207 CU）和八页英文提案（成功请求约 0.289 CU）。英文稿包含要点列表、并列卡片和步骤流程。浏览器测试覆盖翻页、修改文字和版式、换主题、保存后重新加载，以及下载后检查 PPTX 页数和文本。

## 更新平台版本

启用 staging 开发者权限后，依次构建、上传工作草稿、在开发者控制台安装并测试、存档版本、提交审核。审核通过后，按控制台状态发布已批准的版本。[Anna 发布文档](https://staging.anna.partners/developers/apps/app-publish)

```sh
npx anna-app login --host https://staging.anna.partners
npm run build
npm run validate
npx anna-app apps push --account https://staging.anna.partners
npx anna-app apps cut 1.1.0 --account https://staging.anna.partners
npx anna-app apps submit-review slidebrief-ppt --account https://staging.anna.partners
```
