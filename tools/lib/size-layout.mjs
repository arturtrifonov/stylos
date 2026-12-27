// Stable ordering and source names for both outputs. A repeated distance
// keeps its original reference, even if a different step has the same value.
export function sizeLayout({ sizes, byDensity, rows }) {
  const sizeModes = ["medium", ...sizes.filter(name => name !== "medium")];
  const densities = ["regular", ...Object.keys(byDensity).filter(name => name !== "regular")];
  const names = Object.keys(rows);
  const groups = [...new Set(names.map(name => name.split("/")[0]))];
  const ordered = groups.flatMap(group => names.filter(name => name.startsWith(group + "/")));
  const links = ordered.map(name => {
    const row = rows[name];
    const targets = sizeModes.map(size => row.kind === "space"
      ? "space/" + row.steps[sizes.indexOf(size)] : name + "/" + size);
    return [name, targets];
  });
  return { sizeModes, densities, links };
}
