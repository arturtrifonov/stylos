// Runs in the plugin panel. The read token never crosses into document code.
export async function publishedLibrary(address, token, number, build, release, request = fetch) {
  const match = /^https:\/\/stylos\.arturtrifonov\.com\/app\/api\/connect\/([a-z0-9-]+)\/?$/.exec(address);
  if (!match) throw new Error("Paste the hosted project URL from Studio Connect.");
  if (!/^stylos_[A-Za-z0-9_-]{43}$/.test(token)) throw new Error("Paste a project read token from Studio Connect.");
  if (number && (!/^[1-9]\d*$/.test(number) || !Number.isSafeInteger(Number(number)))) throw new Error("Enter a revision number.");
  const base = address.endsWith("/") ? address : address + "/";
  const read = async path => {
    const response = await request(base + path, {
      headers: { authorization: "Bearer " + token }, credentials: "omit", redirect: "error", cache: "no-store",
    });
    if (!response.ok) throw new Error("Cannot read the publication. Check the token and revision.");
    return response;
  };
  const manifest = await (await read((number ? number + "/" : "") + "manifest.json")).json();
  const { projectId, revision, system, sha256 } = manifest;
  if (projectId !== match[1] || !Number.isSafeInteger(revision) || revision < 1 || (number && revision !== Number(number)) ||
      manifest.version !== 3 || manifest.libraryVersion !== 2 || system?.build !== build || system.version !== release) {
    throw new Error("Unexpected project, revision or build. Check the project and plugin version.");
  }
  const bytes = await (await read(revision + "/figma-library.json")).arrayBuffer();
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  if (Array.from(digest, byte => byte.toString(16).padStart(2, "0")).join("") !== sha256?.["figma-library.json"]) {
    throw new Error("Figma file checksum differs from the publication.");
  }
  const text = new TextDecoder().decode(bytes);
  const library = JSON.parse(text);
  if (library.project?.projectId !== projectId || library.project.revision !== revision || library.project.build !== build ||
      library.release !== release || library.version !== manifest.libraryVersion) throw new Error("Figma file differs from its manifest.");
  return text;
}
