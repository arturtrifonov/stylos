/** Native length attributes accept nonnegative integers, including zero. */
export declare function nativeLengthLimit(value?: number): number | undefined;
/** Count native textarea UTF-16 units, normalizing CR/CRLF to its LF value. */
export declare function textAreaCounter(value: string, maximum?: number, custom?: string): string;
/** The counter as words for the textarea's description: "13 / 40" alone does
 * not say what is counted (verification/orca-2026-11-03.md). */
export declare function textAreaCounterDescription(value: string, maximum?: number, custom?: string): string;
