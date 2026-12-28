import type { ResolvedSystem, GeometryDefinition } from "../index.mts";
import { iconRows, ladderStart } from "../geometry.mts";
import { spacePosition } from "../spacing.mts";
import type { Graph } from "./graph.mts";

export function addGeometry(graph: Graph, system: ResolvedSystem, def: GeometryDefinition) {
  const { setting, geometry } = system;
  graph.add("corners/round", "setting", system.corners.round);
  for (const [family, { corners, shadow }] of Object.entries(system.families)) {
    if (corners) graph.add(`families/${family}/corners`, "setting", corners, corners === "inherit" ? ["corners/round"] : []);
    if (shadow) graph.add(`families/${family}/shadow`, "setting", shadow);
  }
  for (const [component, { family, target, value, focus }] of Object.entries(system.corners.components)) {
    const id = `corners/${component}`;
    const sources = system.families[family]?.corners ? [`families/${family}/corners`] : [];
    if (typeof value === "number") sources.push(target);
    graph.add(id, "component", value, sources, { component, binding: target });
    if (focus) graph.add(`${id}/focus`, "effect", focus.value, [id, `border/${focus.border}`], { component });
  }
  graph.add("scale/anchor", "setting", setting.anchor);
  graph.add("scale/difference", "setting", setting.difference);
  graph.add("scale/spacing", "setting", setting.spacing ?? 0);
  graph.add("scale/sizes", "setting", geometry.sizes);
  // An omitted icon scale preserves the original release proportions.
  graph.add("scale/iconScale", "setting", setting.iconScale ?? null);
  for (const { step, object } of geometry.ladder) {
    graph.add(`ladder/${step}`, "geometry", object, ["scale/anchor", "scale/difference"]);
  }
  geometry.scale.forEach((value, i) => graph.add(`spacing/${i}`, "geometry", value, ["scale/anchor"]));
  for (const [name, row] of Object.entries(geometry.rows)) {
    if ("share" in row) graph.add(`share/${name}`, "geometry", row.share,
      iconRows.some(icon => icon === name) ? ["scale/iconScale"] : []);
  }

  for (const [density, data] of Object.entries(geometry.byDensity)) {
    const shift = def.shifts[density];
    const densityId = `density/${density}`;
    graph.add(densityId, "setting", shift);
    def.space.names.forEach((name, i) => {
      const index = spacePosition(i, shift);
      graph.add(`${density}/space/${name}`, "geometry", data.spaces[name],
        [`spacing/${index}`, densityId, "scale/spacing"]);
    });
    geometry.sizes.forEach((size, i) => {
      const cell = `${density}/${size}`;
      const rowId = (name: string) => `${cell}/row/${name}`;
      const base = `${cell}/object`;
      const step = geometry.ladder[ladderStart(def, shift) + def.sizes.indexOf(size)];
      graph.add(base, "geometry", step.object, [`ladder/${step.step}`, densityId, "scale/sizes"]);
      for (const [name, row] of Object.entries(geometry.rows)) {
        const sources = row.kind === "radius" ? [rowId(row.from)] : row.kind === "space" ? [`${density}/space/${row.steps[i]}`] : [base, `share/${name}`];
        graph.add(rowId(name), "geometry", data.rows[name][i], sources);
        if (data.places[name]) graph.add(`${cell}/place/${name}`, "geometry", data.places[name][i], [rowId(name)]);
      }
      for (const [component, bindings] of Object.entries(geometry.bindings)) {
        const part = (name: string) => `${cell}/component/${component}/${name}`;
        for (const property of Object.keys(bindings)) {
          const { target, values } = data.components[`${component}/${property}`];
          const corner = property === "radius" && system.corners.components[component];
          const sources = [target.startsWith("space/") ? `${density}/${target}`
            : target.startsWith("radius/") ? (corner ? `corners/${component}` : target) : rowId(target)];
          if (corner) {
            if (!target.startsWith("radius/")) sources.push(`corners/${component}`);
            const focus = corner.focus?.value;
            if (typeof focus === "string") graph.add(part("focus"), "effect", data.rows[focus][i],
              [part("radius"), `corners/${component}/focus`, rowId(focus)], { component });
          }
          graph.add(part(property), "component", values[i], sources, { component });
        }
        if (bindings["line gap"]) {
          graph.add(part("text inset"), "component", data.insets[bindings.text][i],
            [part("icon"), part("text")], { component });
        }
        // Only a declared box and its own icon provide a size constraint.
        if (!bindings.height) continue;
        const height = data.components[`${component}/height`].values[i];
        // The surrounding hit area and spacing are only known to the consumer.
        if (["button", "button icon"].includes(component) && height < 24) {
          graph.report({ id: `target/${part("height")}`, target: part("height"), code: "geometry",
            actual: height, expected: { minimum: 24, check: "target spacing" }, action: "warn" });
        }
        for (const key of ["icon", "icon secondary"]) {
          if (!bindings[key]) continue;
          const icon = data.components[`${component}/${key}`].values[i];
          if (icon > height) graph.report({ id: `fit/${part(key)}`, target: part(key), code: "geometry",
            actual: icon, expected: { maximum: height, source: part("height") }, action: "warn" });
        }
      }
    });
  }
}
