export type ProgressBarProps = {
    /** Completion from 0 to 100, with an optional trailing percent sign; unknown is indeterminate. Finite values clamp to the range; invalid numbers become 0. */
    value?: string;
    /** Show the derived number or supplied label. Unknown has no numeric fallback. */
    hasLabel?: boolean;
    /** Optional label override. Empty derives the clamped number; unknown stays unlabelled unless text is supplied. */
    labelText?: string;
    /** CSS width reserved for the optional label. Auto hugs its text; use a width such as 5ch for integer percentages 0%–100% so updates do not resize the track. Reserve enough space for the supplied text. */
    labelWidth?: string;
    /** Accessible name describing the operation being measured, independently of the visible label. */
    accessibleName?: string;
};
