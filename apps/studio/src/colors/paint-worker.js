import { paint } from "./gamut.mjs";

self.onmessage = ({ data }) => {
  const pixels = paint(data);
  self.postMessage(pixels, [pixels.buffer]);
};
