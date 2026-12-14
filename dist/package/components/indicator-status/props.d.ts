export type IndicatorStatusProps = {
    /** Which text colour role the dot takes. As with Badge, the list is a mirror of a role family rather than a selection from the tone vocabulary — tone X paints the dot with `text/X` — and here the family is the semantic and neutral text roles. That is the whole difference from Indicator Special, which mirrors `text/special/*` instead. */
    tone?: "base" | "danger" | "primary" | "info" | "secondary" | "success" | "tertiary" | "warning" | "disabled";
    /** Picks the mark, and ships a minimum footprint to go with it. The footprint is a starting value a layout may set to something else; the dot keeps its size when it does. Because the dot advances only every other size, two adjacent sizes can reserve different space and paint the same mark. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
};
