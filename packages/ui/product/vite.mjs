// The plugin of Vite. `@stylos/ui/tokens.css` becomes the styles of the product, made from
// the revision in stylos.lock.json. Nothing is asked from the network.
//
// The styles are a real file and not a module that exists only inside Vite, because an
// `@import` in a stylesheet is looked up by the names of files.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { ADDRESS_FILE, ProjectError, REVISION_FILE, findUp, readAddress, readRevision, stylesOf } from "./project.mjs";

/** Makes the styles of the product in this directory and gives the path of the file. */
function writeStyles(directory) {
  const connection = existsSync(path.join(directory, ADDRESS_FILE)) && readAddress(directory);
  const css = stylesOf(readRevision(directory), connection?.projectId);
  const file = path.join(directory, "node_modules/.stylos/tokens.css");
  // Two builds of one product may run at the same time, and both want the same file.
  if (!existsSync(file) || readFileSync(file, "utf8") !== css) {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, css);
  }
  return file;
}

export function stylos() {
  let directory;
  let file;
  return {
    name: "stylos",
    config({ root = process.cwd() }) {
      directory = findUp(root, REVISION_FILE);
      if (!directory) {
        throw new ProjectError(findUp(root, ADDRESS_FILE) ? `There is no ${REVISION_FILE}. Run npx stylos pull.`
          : "The product is not connected to a project. Run npx stylos init <address>.");
      }
      file = writeStyles(directory);
      return { resolve: { alias: [{ find: /^@stylos\/ui\/tokens\.css(?=$|\?)/, replacement: file.replaceAll("\\", "/") }] } };
    },
    /** While a person works, `npx stylos pull` changes the open page. */
    configureServer({ watcher, config }) {
      const revision = path.join(directory, REVISION_FILE);
      watcher.add(revision);
      const renew = (changed) => {
        if (path.resolve(changed) !== revision) return;
        try {
          writeStyles(directory);
          // Vite does not watch node_modules, so it has to be told.
          watcher.emit("change", file);
        } catch (error) {
          if (!(error instanceof ProjectError)) throw error;
          config.logger.error(error.message);
        }
      };
      watcher.on("change", renew).on("add", renew);
    },
  };
}
