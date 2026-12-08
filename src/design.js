export const WIDTH = 960;
export const HEIGHT = 540;

export const THEMES = {
  ink: {
    name: "墨绿",
    paper: "F6F1E3", ink: "162820", muted: "4A6056", line: "D5DAC8",
    dark: "183329", light: "FCF5E3", accent: "D7EB75", panel: "E5EDC7",
  },
  cobalt: {
    name: "钴蓝",
    paper: "EDF3FF", ink: "18274E", muted: "445A83", line: "CAD7ED",
    dark: "192E66", light: "F3F7FF", accent: "B5C9FF", panel: "DCE6FF",
  },
  clay: {
    name: "陶棕",
    paper: "FFF2E6", ink: "48251C", muted: "774D40", line: "EBD1C1",
    dark: "572F26", light: "FFF6E7", accent: "FFCA88", panel: "F7DCCC",
  },
};

const rect = (x, y, w, h, color, shape = "rect") => ({ x, y, w, h, color, shape });
const text = (value, x, y, w, h, size, color, bold = false) => ({ value, x, y, w, h, size, color, bold });
const page = (number) => String(number).padStart(2, "0");

function textWidth(value) {
  return Array.from(value).reduce((total, char) => total + (char.codePointAt(0) > 255 ? 1 : 0.67), 0);
}

export function composeSlide(deck, index, themeName) {
  const slide = deck.slides[index];
  const t = THEMES[themeName] ?? THEMES.ink;
  const cover = index === 0;
  const closing = index === deck.slides.length - 1;
  const pageMark = `${page(index + 1)} / ${page(deck.slides.length)}`;

  if (cover) {
    return {
      background: t.dark,
      shapes: [
        rect(714, 55, 188, 358, t.panel),
        rect(747, 98, 122, 122, t.dark, "ellipse"),
        rect(747, 213, 122, 122, t.accent, "ellipse"),
        rect(747, 337, 122, 36, t.dark),
        rect(58, 462, 844, 2, t.panel),
      ],
      texts: [
        text(slide.label, 58, 58, 610, 26, 18, t.accent, true),
        text(slide.title, 55, 115, 617, 212, textWidth(slide.title) > 28 ? 39 : 61, t.light, true),
        text(slide.subtitle, 58, 353, 609, 81, textWidth(slide.subtitle) > 70 ? 17 : 23, t.light),
        text("SlideBrief", 58, 483, 240, 26, 16, t.panel, true),
        text(pageMark, 813, 483, 89, 26, 16, t.panel, true),
      ],
    };
  }

  const foreground = closing ? t.light : t.ink;
  const accent = closing ? t.accent : t.muted;
  const rule = closing ? t.muted : t.line;
  const shapes = [rect(58, 457, 844, 2, rule)];
  const texts = [
    text(slide.label, 58, 44, 700, 24, 18, accent, true),
    text(slide.title, 55, 76, 847, 108, textWidth(slide.title) > 32 ? 32 : 43, foreground, true),
    text("SlideBrief", 58, 480, 240, 26, 16, accent, true),
    text(pageMark, 813, 480, 89, 26, 16, accent, true),
  ];
  slide.points.forEach((point, i) => {
    const y = 188 + 86 * i;
    shapes.push(rect(58, y, 46, 42, closing ? t.accent : t.panel));
    if (i < 2) shapes.push(rect(58, y + 77, 844, 1, rule));
    texts.push(
      text(page(i + 1), 67, y + 7, 32, 25, 19, closing ? t.dark : t.ink, true),
      text(point.heading, 119, y, 235, 71, textWidth(point.heading) > 18 ? 20 : 22, foreground, true),
      text(point.detail, 374, y, 528, 76, textWidth(point.detail) > 70 ? 16 : 20, foreground),
    );
  });
  return { background: closing ? t.dark : t.paper, shapes, texts };
}
