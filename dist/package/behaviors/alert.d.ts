/** The text an alert announces when it opens: its heading, then its content.
 * The pause between them is a full stop, as Orca joins a name and content,
 * unless the heading already ends in punctuation. */
export declare function alertMessage(heading: string, content: string): string;
