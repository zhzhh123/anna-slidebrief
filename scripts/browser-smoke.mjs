import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import JSZip from "jszip";

const url = process.env.SLIDEBRIEF_TEST_URL || "http://127.0.0.1:5173/";
const browser = await chromium.launch({ channel: process.env.SLIDEBRIEF_BROWSER || undefined });
try {
  const page = await browser.newPage({ viewport: { width: 1120, height: 760 }, acceptDownloads: true });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(url);
  const app = process.env.SLIDEBRIEF_FRAME ? page.frameLocator(process.env.SLIDEBRIEF_FRAME) : page;
  assert.match(await app.locator("#deck-meta").textContent(), /示例演示 · 4 页/);
  await app.getByRole("button", { name: "填入示例" }).click();
  assert.match(await app.locator("#brief").inputValue(), /客户反馈周会/);
  await app.getByRole("button", { name: "钴蓝" }).click();
  assert.equal(await app.getByRole("button", { name: "钴蓝" }).getAttribute("aria-pressed"), "true");
  await app.getByRole("button", { name: "下一页" }).click();
  await app.getByRole("button", { name: "编辑本页" }).click();
  await app.locator('#editor [name="title"]').fill("需求进入团队决策");
  await app.locator('#editor [name="layout"]').selectOption("sequence");
  await app.getByRole("button", { name: "应用修改" }).click();
  assert.match(await app.locator("#slide").textContent(), /需求进入团队决策/);
  const waitingForDownload = page.waitForEvent("download");
  await app.getByRole("button", { name: "下载 PPTX" }).click();
  const download = await waitingForDownload;
  const archive = await JSZip.loadAsync(await readFile(await download.path()), { checkCRC32: true });
  const editedSlide = await archive.file("ppt/slides/slide2.xml").async("string");
  assert.match(editedSlide, /需求进入团队决策/);
  assert.equal((editedSlide.match(/prst="ellipse"/g) || []).length, 3);
  assert.match(await archive.file("ppt/slides/slide1.xml").async("string"), /192E66/);
  if (!process.env.SLIDEBRIEF_FRAME) {
    await page.setViewportSize({ width: 360, height: 640 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
  }
  assert.deepEqual(errors, []);
  console.log("Browser smoke passed: sample, theme, navigation, editing and editable PPTX.");
} finally {
  await browser.close();
}
