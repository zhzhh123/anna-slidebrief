import assert from "node:assert/strict";
import test from "node:test";
import JSZip from "jszip";
import { EXAMPLE_BRIEF, SAMPLE, generationRequest, readCompletion } from "../src/deck.js";
import { filename, powerpoint } from "../src/powerpoint.js";

test("completion is budgeted by page count and keeps user material out of the system prompt", () => {
  const four = generationRequest({ brief: EXAMPLE_BRIEF, audience: "管理层", count: 4, language: "zh" });
  const eight = generationRequest({ brief: EXAMPLE_BRIEF, audience: "管理层", count: 8, language: "en" });
  assert.equal(four.messages[0].role, "system");
  assert.ok(!four.messages[0].content.text.includes(EXAMPLE_BRIEF));
  assert.equal(JSON.parse(four.messages[1].content.text).brief, EXAMPLE_BRIEF);
  assert.equal(four.modelPreferences.hints[0].name, "qwen3.8-flash");
  assert.ok(four.maxTokens < eight.maxTokens);
});

test("fenced JSON is accepted and incomplete or truncated decks are rejected", () => {
  const reply = { content: { text: ["```JSON", JSON.stringify(SAMPLE), "```"].join("\n") } };
  assert.deepEqual(readCompletion(reply, 4, "zh"), SAMPLE);
  assert.deepEqual(readCompletion({ content: { text: "Here is the JSON:\n" + reply.content.text } }, 4, "zh"), SAMPLE);
  assert.throws(() => readCompletion(reply, 6, "zh"), /页数有误/);
  assert.throws(() => readCompletion({ ...reply, stopReason: "maxTokens" }, 4, "zh"), /长度上限/);
  const malformed = structuredClone(SAMPLE);
  malformed.slides[2].points.pop();
  assert.throws(() => readCompletion({ content: { text: JSON.stringify(malformed) } }, 4, "zh"), /三个要点/);
});

test("older saved drafts and unknown layout hints use the default layout", () => {
  const input = structuredClone(SAMPLE);
  input.slides[1].layout = "unrecognized";
  const deck = readCompletion({ content: { text: JSON.stringify(input) } }, 4, "zh");
  assert.equal(deck.slides[1].layout, undefined);
  assert.equal(deck.slides[2].layout, "sequence");
});

test("PowerPoint export produces wide slides with editable text and geometry", async () => {
  const bytes = await powerpoint(SAMPLE, "cobalt").write({ outputType: "nodebuffer", compression: true });
  const zip = await JSZip.loadAsync(bytes, { checkCRC32: true });
  const presentation = await zip.file("ppt/presentation.xml").async("string");
  assert.match(presentation, /<p:sldSz cx="12192000" cy="6858000"/);
  const slides = zip.file(/^ppt\/slides\/slide\d+\.xml$/);
  assert.equal(slides.length, 4);
  const cover = await slides[0].async("string");
  assert.match(cover, /让客户反馈/);
  assert.match(cover, /进入决策现场/);
  assert.match(cover, /<p:txBody>/);
  assert.match(cover, /prst="ellipse"/);
  assert.match(cover, /192E66/);
  assert.equal(filename(SAMPLE), "SlideBrief - 让客户反馈 进入决策现场.pptx");
});
