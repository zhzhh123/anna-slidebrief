import pptxgen from "pptxgenjs";
import { composeSlide } from "./design.js";

export function powerpoint(deck, theme) {
  const pptx = new pptxgen();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "SlideBrief";
  pptx.title = deck.slides[0].title.replace(/\n/g, " ");
  const fontFace = deck.language === "en" ? "Aptos" : "Microsoft YaHei";

  deck.slides.forEach((_, index) => {
    const design = composeSlide(deck, index, theme);
    const slide = pptx.addSlide();
    slide.background = { color: design.background };
    for (const shape of design.shapes) {
      slide.addShape(pptx.ShapeType[shape.shape], {
        x: shape.x / 72, y: shape.y / 72, w: shape.w / 72, h: shape.h / 72,
        fill: { color: shape.color }, line: { transparency: 100 },
      });
    }
    for (const item of design.texts) {
      slide.addText(item.value, {
        x: item.x / 72, y: item.y / 72, w: item.w / 72, h: item.h / 72,
        fontFace, fontSize: item.size, color: item.color, bold: item.bold,
        margin: 0, valign: "top", fit: "shrink", breakLine: false,
        lang: deck.language === "en" ? "en-US" : "zh-CN",
      });
    }
  });
  return pptx;
}

export function filename(deck) {
  const name = deck.slides[0].title.replace(/[<>:"/\\|?*\n]/g, " ").replace(/\s+/g, " ").trim();
  return `SlideBrief - ${Array.from(name).slice(0, 70).join("").replace(/[. ]+$/, "") || "Presentation"}.pptx`;
}
