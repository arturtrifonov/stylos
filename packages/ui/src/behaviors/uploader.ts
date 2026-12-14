// Uploader checks — docs/components/registry/uploader.yaml. The same rules the
// picker is given (accept) are applied to every file, dropped or chosen, with
// the size and count limits the picker cannot enforce. Pure, so it is tested
// without a browser.

export type UploaderRejection = "type" | "size" | "count";
export type UploaderRules = { accept?: string; maxSize?: number; maxCount?: number };

/** Whether a file matches a native accept list: MIME types, type/* families and .extensions. */
export function acceptsFile(file: { name: string; type: string }, accept = ""): boolean {
  const rules = accept.split(",").map(rule => rule.trim().toLowerCase()).filter(Boolean);
  if (rules.length === 0) return true;
  const name = file.name.toLowerCase();
  const type = (file.type || "").toLowerCase();
  return rules.some(rule => rule.startsWith(".") ? name.endsWith(rule)
    : rule.endsWith("/*") ? type.startsWith(rule.slice(0, -1)) : type === rule);
}

/**
 * The files that pass, in their order, and the first reason any file was
 * turned away: type before size, and both before count, so a person fixes
 * the file before the number of files.
 */
export function checkFiles<F extends { name: string; type: string; size: number }>(
  files: Iterable<F>, { accept = "", maxSize = 0, maxCount = 0 }: UploaderRules = {},
): { accepted: F[]; rejection: UploaderRejection | null } {
  const accepted: F[] = [];
  let type = false, size = false, count = false;
  for (const file of files) {
    if (!acceptsFile(file, accept)) type = true;
    else if (maxSize > 0 && file.size > maxSize) size = true;
    else if (maxCount > 0 && accepted.length >= maxCount) count = true;
    else accepted.push(file);
  }
  return { accepted, rejection: type ? "type" : size ? "size" : count ? "count" : null };
}
