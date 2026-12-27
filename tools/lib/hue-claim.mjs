/**
 * The hue a special role's name commits it to, or null where it commits to
 * none. A disabled role drops its hue like every disabled role (FND-COLOR-08).
 */
export function claimedHue(tokenPath) {
  const segments = tokenPath.split("/");
  const at = segments.indexOf("special");
  if (at === -1 || segments.at(-1) === "disabled") return null;
  return segments[at + 1] ?? null;
}
