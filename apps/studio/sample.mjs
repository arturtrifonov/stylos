import { inMode } from "@stylos/engine";

// Project cards show draft palette samples, even before a project is opened.
// Send only these five values in the list, without resolving an entire preview.
export function swatches({ tones, palette }) {
  const hue = inMode(tones.primary, "light");
  return ["200", "400", "600", "700", "900"].map(step => palette[hue + "/" + step].light);
}
