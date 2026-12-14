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
