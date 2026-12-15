// Uploader checks — docs/components/registry/uploader.yaml. The same rules the
// picker is given (accept) are applied to every file, dropped or chosen, with
// the size and count limits the picker cannot enforce. Pure, so it is tested
// without a browser.
/** Whether a file matches a native accept list: MIME types, type/* families and .extensions. */
export function acceptsFile(file, accept = "") {
    const rules = accept.split(",").map(rule => rule.trim().toLowerCase()).filter(Boolean);
    if (rules.length === 0)
        return true;
    const name = file.name.toLowerCase();
    const type = (file.type || "").toLowerCase();
    return rules.some(rule => rule.startsWith(".") ? name.endsWith(rule)
        : rule.endsWith("/*") ? type.startsWith(rule.slice(0, -1)) : type === rule);
}
/**
 * What a drop carries: its files in order, and whether any item is a folder.
 * A browser can list a folder among the files as a File nobody can read, with
 * an empty type that an empty accept list would take, so folders are left out
 * here. Call it inside the drop event; the items are gone after it.
 */
export function droppedFiles(data) {
    const items = Array.from(data.items ?? []).filter(item => item.kind === "file");
    if (items.length === 0)
        return { files: Array.from(data.files), hasFolder: false };
    const files = [];
    let hasFolder = false;
    for (const item of items) {
        if (item.webkitGetAsEntry?.()?.isDirectory) {
            hasFolder = true;
            continue;
        }
        const file = item.getAsFile();
        if (file)
            files.push(file);
    }
    return { files, hasFolder };
}
/**
 * The files that pass, in their order, and the first reason any file was
 * turned away: type before size, and both before count, so a person fixes
 * the file before the number of files.
 */
export function checkFiles(files, { accept = "", maxSize = 0, maxCount = 0 } = {}) {
    const accepted = [];
    let type = false, size = false, count = false;
    for (const file of files) {
        if (!acceptsFile(file, accept))
            type = true;
        else if (maxSize > 0 && file.size > maxSize)
            size = true;
        else if (maxCount > 0 && accepted.length >= maxCount)
            count = true;
        else
            accepted.push(file);
    }
    return { accepted, rejection: type ? "type" : size ? "size" : count ? "count" : null };
}
