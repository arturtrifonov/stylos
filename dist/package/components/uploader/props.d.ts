import type { Snippet } from "svelte";
export type UploaderProps = {
    /** Native availability. Hover, pressing and a file dragged over the zone are drawn by the component; disabled takes no drop and opens no picker. A disabled fieldset around the zone has the same effect. */
    state?: "default" | "disabled";
    /** A result the product reports, such as a server refusing a file. Error marks the field invalid and shows the error text, when there is one, in place of the description. The component reports files it rejects itself, whatever this is set to. One message is shown at a time, the newest: a rejection replaces the error text, and an error reported after it replaces the rejection. Set it to off when a new attempt starts: the same error text left in place is not seen as a new report. */
    validation?: "off" | "error";
    /** Off: the browse text is a link inside the line, and the whole zone opens the picker. On: the line stands alone and a Button under it, labelled with the browse text, opens the picker; the zone still takes drops. */
    hasButton?: boolean;
    /** Show a mark above the text. */
    hasIcon?: boolean;
    /** Decorative Icon or Mark snippet. Without one, the zone shows the attach_file mark. */
    icon?: Snippet;
    /** The line that invites a drop, ending where the browse link follows, such as Drag and drop or. With a button it is the whole line, such as Drag and drop files here. */
    dropText?: string;
    /** The link that opens the picker, or the Button's label with has button. */
    browseText?: string;
    /** What the zone takes, under the line, such as PNG, JPEG, WebP or GIF, up to 10 MB. Write it from the same rules as accept, max size and max count, so the line and the checks agree. Empty hides it. */
    descriptionText?: string;
    /** The product's error, shown with validation error. */
    errorText?: string;
    /** Shown when a file was not added because its type is not in accept, or because a folder was dropped. */
    typeErrorText?: string;
    /** Shown when a file was not added because it is larger than max size. */
    sizeErrorText?: string;
    /** Shown when files were not added because there were more than max count. */
    countErrorText?: string;
    /** The native accept list: MIME types, type families such as image/*, and extensions such as .webp, separated by commas. The picker offers these, and dropped files are checked against the same list. Empty takes any type. */
    accept?: string;
    /** The largest file taken, in bytes. 0 sets no limit. */
    maxSize?: number;
    /** How many files one drop or one choice may add. 1 takes a single file and the picker allows one; 0 sets no limit. Files past the limit are not added. */
    maxCount?: number;
    /** Native id of the file input. */
    id?: string;
    /** Form field name. The input holds the accepted files, dropped or chosen, so a form submits them. */
    name?: string;
    /** ID of an associated form outside the component. */
    form?: string;
    /** After files are added, by a drop or by the picker. Read the accepted files from the input, event.currentTarget.files; rejected files never reach it. Not called when every file was rejected; the input then keeps the files it held, so a form still submits them. Resetting the form empties the input and clears the rejection without calling it; a reset made inside onchange keeps the rejection that came with the same files. */
    onchange?: (event: Event) => void;
};
