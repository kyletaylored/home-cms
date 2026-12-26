import { FOCUS_RING, MOTION, RADIUS, THEME } from "@home-cms/shared";

const kebab = (name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
const colours = (theme) => Object.entries(theme).map(([role, value]) => `--${kebab(role)}: ${value};`).join(" ");

const css = `
:root {
  color-scheme: light;
  ${colours(THEME.light)}
  --ring: ${THEME.light.primary};
  --radius-tag: ${RADIUS.tag}px; --radius-control: ${RADIUS.control}px; --radius-card: ${RADIUS.card}px;
  --ease: ${MOTION.ease}; --duration-feedback: ${MOTION.feedback}ms; --duration-enter: ${MOTION.enter}ms;
  --focus-width: ${FOCUS_RING.width}px; --focus-offset: ${FOCUS_RING.offset}px;
}
:root[data-theme="dark"] {
  color-scheme: dark;
  ${colours(THEME.dark)}
  --ring: ${THEME.dark.primary};
}
`;

/** Fills src/styles/tokens.css from the design tokens in @home-cms/shared, so no colour is written twice. */
export function designTokens() {
  return {
    name: "home-cms-design-tokens",
    enforce: "pre",
    transform(code, id) {
      if (id.split("?")[0].endsWith("/src/styles/tokens.css")) return code + css;
    },
  };
}
