export type IndicatorSpecialProps = {
    /** Which palette hue the dot takes. The list mirrors a role family rather than selecting from the tone vocabulary — tone X paints the dot with `text/special/X` — and the family here is the full categorical palette. Every hue in it measures between 4.74:1 and 5.70:1 against a white surface, a spread of under one point across twenty-two colours; that flatness is a property of the palette and is easy to lose in a future adjustment. */
    tone?: "amber" | "blue" | "cyan" | "emerald" | "fuchsia" | "gray" | "green" | "indigo" | "lime" | "neutral" | "orange" | "pink" | "purple" | "red" | "rose" | "sky" | "slate" | "stone" | "teal" | "violet" | "yellow" | "zinc";
    /** Picks the mark, and ships a minimum footprint to go with it. The footprint is a starting value a layout may set to something else; the dot keeps its size when it does. Because the dot advances only every other size, two adjacent sizes can reserve different space and paint the same mark. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
};
