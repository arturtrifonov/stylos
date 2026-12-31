# The trial product

A small product with one screen, made of seven of the components Stylos generates from contracts. It is here to show and to check the whole way from a project to a page: it takes its look from a project, as every product will.

```bash
npm run ui:build                   # once, at the root of the repository
npm run dev -w stylos-example      # the page
npm run product:check              # the build without the service, and a new revision
```

The checked-in lock is a standalone offline fixture. Each test run unpacks the
npm archive in `build/product`, opens a temporary Studio database and creates
a project with a fresh ID. The test issues a read token, connects to r1, checks
status before pulling r2 and r3, returns to r1 and revokes access. It stops
the server for each build and compares the first and final output byte for byte.

Revision 1 copies the published Stylos project. Revision 2 switches to 34 px,
regular density and teal. Revision 3 edits dark teal, adds the brick ramp,
rebinds one dark semantic role and changes the special scale.

For an interactive trial, run `npm run studio:build` and
`npm run service -w stylos-example`. Open **Example → Connect** at
[local Studio](http://127.0.0.1:4180/) and use the
[package guide](../../packages/ui/README.md#connect-a-product-to-its-project)
in a fresh product. The example workspace lasts until the server stops.

After changing generator inputs, refresh the fixture with
`node apps/example/fixtures.mjs`, then repeat the build and product check.
