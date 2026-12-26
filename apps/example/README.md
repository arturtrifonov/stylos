# The trial product

A small product with one screen, made of the seven components that Stylos makes from their contracts. It is here to show and to check the whole way from a project to a page: it takes its look from a project, as every product will.

```bash
npm run ui:build                   # once, at the root of the repository
npm run dev -w stylos-example      # the page
npm run product:check              # the build without the service, and a new revision
```

The service that publishes projects does not exist yet, so `service.mjs` stands in for it. It publishes the settings in `revisions/` at the address that `stylos.json` names. To see a new revision on the open page:

```bash
npm run service -w stylos-example  # in one terminal; "-- 1" at the end publishes the first revision
cd apps/example && npx stylos pull # in another
```

`stylos.lock.json` holds the first revision, and the build stops when the package has another release. After a release raises the version, take the revision again: run the service with `-- 1`, and then `npx stylos pull`.

How a product is connected is in the [README of the package](../../packages/ui/README.md#connect-a-product-to-its-project).
