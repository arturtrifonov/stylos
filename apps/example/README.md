# The trial product

A small product with one screen, made of the seven components that Stylos makes from their contracts. It is here to show and to check the whole way from a project to a page: it takes its look from a project, as every product will.

```bash
npm run ui:build                   # once, at the root of the repository
npm run dev -w stylos-example      # the page
npm run product:check              # the build without the service, and a new revision
```

The service that publishes projects does not exist yet, so `service.mjs` stands in for it. It serves a saved revision from [the local example](fixtures.mjs) at the address in `stylos.json`. Revision 1 copies the published Stylos project. Revision 2 switches to 34 px, regular density and teal. Revision 3 edits dark teal with OKLCH coordinates, adds the brick ramp, rebinds one dark semantic role and changes the special scale. To see a new revision on the open page:

```bash
npm run service -w stylos-example  # in one terminal; "-- 1" at the end publishes the first revision
cd apps/example && npx stylos pull # in another
```

`stylos.lock.json` holds the first example revision. After changing release inputs, run
`node apps/example/fixtures.mjs` from the repository root to refresh this test fixture, then
`npm run ui:build` and `npm run product:check`. The latter builds all three revisions with
the service off and checks that two builds of revision 1 agree byte for byte.

For a separate project with editable history, use the [local commands](../../tools/README.md#local-project-revisions).

How a product is connected is in the [README of the package](../../packages/ui/README.md#connect-a-product-to-its-project).
