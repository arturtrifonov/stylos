export type UploaderRejection = "type" | "size" | "count";
export type UploaderRules = {
    accept?: string;
    maxSize?: number;
    maxCount?: number;
};
/** Whether a file matches a native accept list: MIME types, type/* families and .extensions. */
export declare function acceptsFile(file: {
    name: string;
    type: string;
}, accept?: string): boolean;
/**
 * What a drop carries: its files in order, and whether any item is a folder.
 * A browser can list a folder among the files as a File nobody can read, with
 * an empty type that an empty accept list would take, so folders are left out
 * here. Call it inside the drop event; the items are gone after it.
 */
export declare function droppedFiles(data: DataTransfer): {
    files: File[];
    hasFolder: boolean;
};
/**
 * The files that pass, in their order, and the first reason any file was
 * turned away: type before size, and both before count, so a person fixes
 * the file before the number of files.
 */
export declare function checkFiles<F extends {
    name: string;
    type: string;
    size: number;
}>(files: Iterable<F>, { accept, maxSize, maxCount }?: UploaderRules): {
    accepted: F[];
    rejection: UploaderRejection | null;
};
