export type LabelProps = {
    /** The name of the control. A noun or noun phrase, sentence case, no terminal colon — the relationship is structural, not punctuational. */
    labelText?: string;
    /** Shows the required marker after the name, in the primary text role. A marker and nothing more — it does not make the control required and it does not explain what the asterisk means. It has no effect while state is disabled; see limitations. */
    isRequired?: boolean;
    /** Whether the supporting line is shown, when there is a choice about it. There is a choice only while `validation` is `off`: a label with validation is a label with a message, so any other validation value brings the line with it and this property has nothing left to decide. The two do not combine, and that is the rule rather than a collision — switching the line off under validation would leave validation with nothing to say. */
    hasAdditionalText?: boolean;
    /** One quieter line under the name, at a smaller measure than the name. What it is depends on `validation`: with validation off it is a qualification the name cannot carry — a format, a limit, a hint — and with any other value it is that outcome's message, which is why it is not optional there. */
    additionalText?: string;
    /** Steps the height, the gap and both type runs together. The name and the supporting line do not step at the same rate: the supporting measure repeats across extra small and small, and again across medium and large, so it never reaches the bottom of the scale while the name keeps climbing. */
    size?: "extra small" | "small" | "medium" | "large" | "extra large";
    /** Whether the control this names is available. The label has no interaction of its own — it takes this from whatever it names, so that a name does not stay bright above a field nobody can use. */
    state?: "default" | "disabled";
    /** The outcome the supporting line reports. Any value other than `off` requires the line, so it also switches it on; beyond that it recolours the line and does nothing else — with state at default the name keeps the base text role at every value. This is also the clearest place in the system to see why `error` is a validation word while `danger` is a colour: the value is named for the outcome, and it paints with `text/danger`. */
    validation?: "off" | "error" | "warning" | "success";
    /** Native for attribute identifying the labelled control. Web integration; no visual effect. */
    htmlFor?: string;
    /** ID of the supporting line, for the control's aria-describedby. Web integration; no visual effect. */
    additionalTextId?: string;
    /** ID of the label text alone, for the control's aria-labelledby, so the control's name excludes the supporting line. Web integration; no visual effect. */
    labelTextId?: string;
};
