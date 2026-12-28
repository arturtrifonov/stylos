import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { studioServer } from "./http.mjs";
import { openStudio, root } from "./local.mjs";

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const store = await openStudio(resolve(process.env.STUDIO_DATA || join(root, ".local/studio")));
  const server = studioServer(store);
  server.listen(Number(process.env.STUDIO_PORT ?? 5174), "127.0.0.1", () => {
    console.log(`Studio is running at http://127.0.0.1:${server.address().port}/`);
  });
  server.on("close", store.close);
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => server.close());
}
