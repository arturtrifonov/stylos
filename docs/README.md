# docs/

Authored design-system knowledge. Written and maintained by hand — none of it is generated.

| | |
| --- | --- |
| [`charter.md`](charter.md) | what the system is for, its character, its scope and boundaries |
| [`studio.md`](studio.md) | the target architecture for designing, building and maintaining a product with Stylos |
| [`principles.md`](principles.md) | the design principles — what the system values when two options both look defensible |
| [`RULES.md`](RULES.md) | the rules of rules — how one is written, identified, cited, narrowed and retired |
| [`foundations/`](foundations/README.md) | the visual language — colour, typography, spacing, sizing, naming, icons, effects, and the rest of what a surface is made of |
| [`behavior/`](behavior/README.md) | the laws components inherit — states, focus, keyboard, loading, validation, and what a surface does with no data |
| [`patterns/`](patterns/README.md) | one decided answer per recurring task — forms, tables, filtering, search, dialogs |
| [`content/`](content/README.md) | the words — voice, terminology, labels, error messages, formats |
| [`components/`](components/README.md) | the documentation standard and the component registry |

The four guideline directories are still mostly empty, and each file says whether it is. SPEC 0013 created the whole set with one scope line per file, so that the place for a rule exists before the rule is decided. A file marked *Yet to fill* only reserves that place; it does not say that anything about its topic is decided.

## Editorial rules

They are rules, so they live where rules live: in [`RULES.md`](RULES.md), with IDs, checked by `npm run validate:rules`.

| | |
| --- | --- |
| RUL-11 | a rule lives in one file and is cited by ID everywhere else |
| RUL-09 | a rule names a token, never the value it holds |
| RUL-17 | where a skill defines a rule for its own operation, the skill is the source |
| RUL-18 | a gap is stated, never filled with a plausible answer |
| RUL-19 | plain English that a B2 reader follows on the first reading, without losing precision |
