import { BODY_LAYOUTS, COUNTS, EXAMPLE_AUDIENCE, EXAMPLE_BRIEF, LIMITS, SAMPLE, generationRequest, normalizeDeck, normalizeSlide, readCompletion } from "./deck.js";
import { composeSlide, HEIGHT, THEMES, WIDTH } from "./design.js";
import "./styles.css";

const byId = (id) => document.getElementById(id);
const form = byId("brief-form");
const briefInput = byId("brief");
const audienceInput = byId("audience");
const generateButton = byId("generate");
const saveButton = byId("save");
const exportButton = byId("export");
const editor = byId("editor");
const filmstrip = byId("filmstrip");
const connection = byId("connection");
const storageKey = "slidebrief.draft.v1";
const cuFormat = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 3 });

let anna;
let deck = SAMPLE;
let theme = "ink";
let index = 0;
let source = "sample";
let changed = false;
let generating = false;
let savedEtag;
let usage;

function status(message, error = false) {
  const target = byId("status");
  target.textContent = message;
  target.classList.toggle("error", error);
}

function connectionState() {
  generateButton.disabled = !anna || generating;
  form.setAttribute("aria-busy", String(generating));
  generateButton.lastChild.textContent = generating ? " 正在生成…" : " 生成幻灯片";
  if (generating) return;
  if (!anna) {
    connection.textContent = "在 Anna App 窗口中打开即可生成。";
    return;
  }
  connection.textContent = Number.isFinite(usage)
    ? `上次生成使用 ${cuFormat.format(usage)} CU`
    : "每次生成调用一次 Anna AI。";
}

function applyBrief(value) {
  briefInput.value = value.slice(0, briefInput.maxLength);
  byId("brief-count").textContent = `${briefInput.value.length} / ${briefInput.maxLength}`;
}

function addElement(parent, tag, classes, text) {
  const target = document.createElement(tag);
  target.className = classes;
  if (text !== undefined) target.textContent = text;
  parent.append(target);
  return target;
}

function position(target, item) {
  target.style.left = `${item.x / WIDTH * 100}%`;
  target.style.top = `${item.y / HEIGHT * 100}%`;
  target.style.width = `${item.w / WIDTH * 100}%`;
  target.style.height = `${item.h / HEIGHT * 100}%`;
}

function renderSlide(target, slideIndex, decorative = false) {
  const design = composeSlide(deck, slideIndex, theme);
  target.replaceChildren();
  target.style.backgroundColor = `#${design.background}`;
  for (const shape of design.shapes) {
    const node = addElement(target, "span", `slide-element shape ${shape.shape}`);
    node.setAttribute("aria-hidden", "true");
    node.style.backgroundColor = `#${shape.color}`;
    position(node, shape);
  }
  for (const item of design.texts) {
    const node = addElement(target, "span", "slide-element slide-text", item.value);
    if (decorative) node.setAttribute("aria-hidden", "true");
    node.style.color = `#${item.color}`;
    node.style.fontSize = `${item.size / WIDTH * 100}cqw`;
    node.style.fontWeight = item.bold ? "700" : "400";
    position(node, item);
  }
}

function renderThemes() {
  const target = byId("themes");
  for (const [key, palette] of Object.entries(THEMES)) {
    const button = addElement(target, "button", "theme-button", palette.name);
    button.type = "button";
    button.dataset.theme = key;
    const swatch = document.createElement("i");
    swatch.style.backgroundColor = `#${palette.dark}`;
    swatch.style.borderColor = `#${palette.accent}`;
    swatch.setAttribute("aria-hidden", "true");
    button.prepend(swatch);
    button.addEventListener("click", () => {
      if (theme === key) return;
      theme = key;
      changed = true;
      render();
    });
  }
}

function render() {
  byId("deck-meta").textContent = `${source === "sample" ? "示例演示" : "AI 草稿"} · ${deck.slides.length} 页 · 16:9`;
  byId("page-label").textContent = `${index + 1} / ${deck.slides.length}`;
  byId("previous").disabled = index === 0;
  byId("next").disabled = index === deck.slides.length - 1;
  for (const button of byId("themes").children) {
    button.setAttribute("aria-pressed", String(button.dataset.theme === theme));
  }
  renderSlide(byId("slide"), index);

  const focusedIndex = document.activeElement?.dataset.index;
  filmstrip.replaceChildren();
  deck.slides.forEach((slide, slideIndex) => {
    const button = addElement(filmstrip, "button", "thumbnail");
    button.type = "button";
    button.dataset.index = String(slideIndex);
    button.setAttribute("aria-label", `第 ${slideIndex + 1} 页，${slide.title.replace(/\n/g, " ")}`);
    if (index === slideIndex) button.setAttribute("aria-current", "page");
    renderSlide(addElement(button, "span", "slide thumbnail-slide"), slideIndex, true);
    addElement(button, "span", "thumbnail-caption", `${String(slideIndex + 1).padStart(2, "0")}  ${slide.label}`);
    button.addEventListener("click", () => moveTo(slideIndex));
  });
  if (focusedIndex !== undefined) filmstrip.children[Number(focusedIndex)]?.focus({ preventScroll: true });
}

function closeEditor() {
  editor.hidden = true;
  byId("edit-toggle").setAttribute("aria-expanded", "false");
}

function moveTo(next) {
  if (next === index || next < 0 || next >= deck.slides.length) return;
  if (!editor.hidden) {
    status("请先应用或取消本页修改。");
    return;
  }
  index = next;
  status("");
  render();
  const thumbnail = filmstrip.children[index].getBoundingClientRect();
  const strip = filmstrip.getBoundingClientRect();
  if (thumbnail.left < strip.left) filmstrip.scrollLeft += thumbnail.left - strip.left;
  if (thumbnail.right > strip.right) filmstrip.scrollLeft += thumbnail.right - strip.right;
}

function showEditor() {
  if (!editor.hidden) {
    closeEditor();
    return;
  }
  const slide = deck.slides[index];
  const fields = byId("edit-fields");
  fields.replaceChildren();
  byId("editor-title").textContent = `编辑第 ${index + 1} 页`;

  function editField(name, label, value, maxLength, isLong = false) {
    const line = addElement(fields, "label", "edit-field", label);
    const input = addElement(line, isLong ? "textarea" : "input", "");
    input.name = name;
    input.value = value;
    input.maxLength = maxLength;
    input.required = true;
    if (isLong) input.rows = 2;
  }

  editField("title", "标题", slide.title, LIMITS.title, index === 0);
  editField("label", "章节", slide.label, LIMITS.label);
  if (index === 0) {
    editField("subtitle", "副标题", slide.subtitle, LIMITS.subtitle, true);
  } else {
    const layoutLabel = addElement(fields, "label", "edit-field layout-field", "版式");
    const layout = addElement(layoutLabel, "select", "");
    layout.name = "layout";
    for (const [value, label] of Object.entries(BODY_LAYOUTS)) {
      const option = addElement(layout, "option", "", label);
      option.value = value;
    }
    layout.value = slide.layout ?? "rows";
    slide.points.forEach((point, i) => {
      editField(`heading${i}`, `要点 ${i + 1}`, point.heading, LIMITS.heading);
      editField(`detail${i}`, `要点 ${i + 1} 说明`, point.detail, LIMITS.detail, true);
    });
  }

  editor.hidden = false;
  byId("edit-toggle").setAttribute("aria-expanded", "true");
  editor.elements.namedItem("title").focus();
}

editor.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(editor);
  const slide = { label: data.get("label"), title: data.get("title") };
  if (index === 0) {
    slide.subtitle = data.get("subtitle");
  } else {
    slide.layout = data.get("layout");
    slide.points = Array.from({ length: 3 }, (_, i) => ({
      heading: data.get(`heading${i}`),
      detail: data.get(`detail${i}`),
    }));
  }
  try {
    const slides = [...deck.slides];
    slides[index] = normalizeSlide(slide, index);
    deck = { ...deck, slides };
    changed = true;
    closeEditor();
    render();
    status("已应用本页修改。");
    byId("edit-toggle").focus();
  } catch (error) {
    status(error.message, true);
  }
});

function generationError(error) {
  const reason = `${error?.code ?? ""} ${error?.message ?? ""}`;
  if (/quota_exceeded|insufficient_quota|\b429\b/i.test(reason)) {
    return "Anna 额度不足。请检查账户余额，或选择更少的页数。";
  }
  if (/APP_PROVIDER_ERROR|APP_MODEL_NOT_FOUND|model.*not.*available/i.test(reason)) {
    return "Anna 的文本模型暂时不可用。请稍后重试。";
  }
  return "Anna 暂时未能完成生成。请稍后重试。";
}

async function generate() {
  if (!anna || generating) return;
  const brief = briefInput.value.trim();
  if (!brief) {
    status("请填写主题与素材。", true);
    briefInput.focus();
    return;
  }
  generating = true;
  connectionState();
  connection.textContent = "正在组织内容并设计叙事顺序…";
  status("");
  const count = Number(byId("count").value);
  const language = byId("language").value;
  try {
    const request = generationRequest({ brief, audience: audienceInput.value.trim(), count, language });
    const reply = await anna.llm.complete(request).catch((error) => {
      throw new Error(generationError(error));
    });
    usage = reply?._meta?.quotaConsumed;
    const nextDeck = readCompletion(reply, count, language);
    deck = nextDeck;
    source = "ai";
    index = 0;
    changed = true;
    closeEditor();
    render();
    status("已生成。现在可以编辑任意一页或下载 PPTX。");
  } catch (error) {
    status(error instanceof Error ? error.message : "生成失败。请稍后重试。", true);
  } finally {
    generating = false;
    connectionState();
  }
}

const dialog = byId("replace-dialog");
dialog.addEventListener("close", () => {
  if (dialog.returnValue === "replace") void generate();
});
form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!anna || generating) return;
  if (changed || source === "ai" || !editor.hidden) {
    dialog.returnValue = "";
    dialog.showModal();
  } else {
    void generate();
  }
});

async function save() {
  if (!anna || saveButton.disabled) return;
  if (!editor.hidden) {
    status("请先应用或取消本页修改。");
    return;
  }
  saveButton.disabled = true;
  try {
    const result = await anna.storage.set({
      key: storageKey,
      value: { deck, theme, source },
      ...(savedEtag ? { if_match: savedEtag } : {}),
    });
    savedEtag = result?.etag;
    status("草稿已保存到 Anna。");
  } catch (error) {
    status(error?.code === "precondition_failed"
      ? "另一窗口更新了草稿。请下载当前版本，再重新打开 App。"
      : "保存草稿失败。可以下载 PPTX 保留当前版本。", true);
  } finally {
    saveButton.disabled = false;
  }
}

async function download() {
  if (!editor.hidden) {
    status("请先应用或取消本页修改。");
    return;
  }
  exportButton.disabled = true;
  try {
    const { filename, powerpoint } = await import("./powerpoint.js");
    const presentation = powerpoint(deck, theme);
    const blob = await presentation.write({ outputType: "blob", compression: true });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename(deck);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    status("已请求下载 PPTX。");
  } catch {
    status("导出失败。请稍后重试。", true);
  } finally {
    exportButton.disabled = false;
  }
}

byId("previous").addEventListener("click", () => moveTo(index - 1));
byId("next").addEventListener("click", () => moveTo(index + 1));
byId("edit-toggle").addEventListener("click", showEditor);
byId("edit-cancel").addEventListener("click", () => {
  closeEditor();
  byId("edit-toggle").focus();
});
saveButton.addEventListener("click", save);
exportButton.addEventListener("click", download);
briefInput.addEventListener("input", () => {
  byId("brief-count").textContent = `${briefInput.value.length} / ${briefInput.maxLength}`;
});
byId("fill-example").addEventListener("click", () => {
  applyBrief(EXAMPLE_BRIEF);
  audienceInput.value = EXAMPLE_AUDIENCE;
  byId("count").value = String(SAMPLE.slides.length);
  byId("language").value = "zh";
  briefInput.focus();
});
document.querySelector(".stage").addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft") moveTo(index - 1);
  if (event.key === "ArrowRight") moveTo(index + 1);
});

async function connect() {
  const url = new URL(location.href);
  if (window.parent === window || !url.searchParams.has("wid") || !url.searchParams.has("t")) {
    connectionState();
    return;
  }
  try {
    const sdk = "/static/anna-apps/_sdk/latest/index.js";
    const { AnnaAppRuntime } = await import(/* @vite-ignore */ sdk);
    const runtime = await AnnaAppRuntime.connect();
    const applyPayload = (payload) => {
      if (typeof payload?.brief === "string" && !briefInput.value.trim()) applyBrief(payload.brief);
    };
    runtime.on("entry_payload", applyPayload);
    applyPayload(runtime.entryPayload);
    try {
      const saved = await runtime.storage.get({ key: storageKey });
      const count = saved?.value?.deck?.slides?.length;
      savedEtag = saved?.etag;
      if (!changed && editor.hidden && COUNTS.includes(count) && Object.hasOwn(THEMES, saved.value.theme)) {
        deck = normalizeDeck(saved.value.deck, count, saved.value.deck.language);
        theme = saved.value.theme;
        source = saved.value.source === "ai" ? "ai" : "sample";
        index = 0;
        render();
        status("已载入上次保存的草稿。");
      }
    } catch {
      status("暂时无法读取 Anna 草稿。仍可预览、生成和下载。", true);
    }
    anna = runtime;
    saveButton.hidden = false;
    connectionState();
  } catch {
    connection.textContent = "连接 Anna 失败，请关闭窗口后重新打开。";
  }
}

renderThemes();
render();
void connect();
