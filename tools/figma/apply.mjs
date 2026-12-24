// Draws the library in a Figma file, from the data of tools/lib/figma-library.mjs. It runs
// inside Figma and gets its Plugin API as `figma`.
//
// It finds everything by name. What is missing it makes, what differs it puts right in
// place, so instances in other files keep their links. It deletes nothing, and it lists
// what the library does not know. A second run with the same data changes nothing. Icons
// are the exception: one that is there already keeps its drawing.

export async function applyLibrary(figma, library) {
  // Figma leaves hidden parts out by default, and a second run would not find the icons.
  figma.skipInvisibleInstanceChildren = false;
  const report = { created: 0, changed: 0, same: 0, changes: [], unknown: [], sets: [] };
  const created = (what) => {
    report.created++;
    return what;
  };
  /** Counts what is right already, and puts right what is not. */
  const keep = (same, where, fix) => {
    if (same) return void report.same++;
    fix();
    report.changed++;
    report.changes.push(where);
  };
  const equal = (a, b) => (b && typeof b === "object"
    ? Boolean(a) && Object.keys(b).every((key) => (typeof b[key] === "number" ? Math.abs((a[key] ?? 1) - b[key]) < 1e-4 : a[key] === b[key]))
    : a === b);
  const set = (node, key, value) => keep(equal(node[key], value), `${node.name}: ${key}`, () => { node[key] = value; });

  // -- variables ------------------------------------------------------------------------

  const collections = await figma.variables.getLocalVariableCollectionsAsync();
  const variables = {};
  for (const variable of await figma.variables.getLocalVariablesAsync()) {
    const { name } = collections.find(({ id }) => id === variable.variableCollectionId);
    variables[`${name}:${variable.name}`] = variable;
  }
  const wanted = {};
  for (const [name, collection] of Object.entries(library.collections)) {
    for (const [key, variable] of Object.entries(collection.variables)) wanted[`${name}:${key}`] = variable;
  }
  const typeOf = (value) => (wanted[value] ? typeOf(wanted[value].values[0])
    : typeof value === "number" ? "FLOAT" : value[0] === "#" ? "COLOR" : "STRING");
  const colorOf = (text) => {
    const [hex, alpha] = text.split("@");
    const part = (at) => parseInt(hex.slice(at, at + 2), 16) / 255;
    return { r: part(1), g: part(3), b: part(5), a: alpha ? Number(alpha) : 1 };
  };

  // All collections come first and then all variables, in the order in which a designer sees
  // them, because Figma cannot move them later. The values follow, when every variable that
  // another one points to is there.
  const modes = {};
  for (const [name, { modes: names, hidden = false }] of Object.entries(library.collections)) {
    let collection = collections.find((item) => item.name === name);
    if (!collection) {
      collection = created(figma.variables.createVariableCollection(name));
      collection.renameMode(collection.modes[0].modeId, names[0]);
      collections.push(collection);
    }
    set(collection, "hiddenFromPublishing", hidden);
    modes[name] = names.map((mode) => collection.modes.find((item) => item.name === mode)?.modeId ?? created(collection.addMode(mode)));
  }
  for (const key of Object.keys(wanted)) {
    if (variables[key]) continue;
    const [name] = key.split(":");
    variables[key] = created(figma.variables.createVariable(key.slice(name.length + 1), collections.find((item) => item.name === name), typeOf(key)));
  }
  for (const [key, { values, scopes, code, about = "" }] of Object.entries(wanted)) {
    const variable = variables[key];
    keep([...variable.scopes].sort().join() === [...scopes].sort().join(), `${key}: scopes`, () => { variable.scopes = scopes; });
    keep(variable.codeSyntax.WEB === code, `${key}: code`, () => {
      if (code) variable.setVariableCodeSyntax("WEB", code);
      else variable.removeVariableCodeSyntax("WEB");
    });
    keep(variable.description === about, `${key}: description`, () => { variable.description = about; });
    modes[key.split(":")[0]].forEach((mode, i) => {
      const value = values[i];
      const next = wanted[value] ? { type: "VARIABLE_ALIAS", id: variables[value].id } : typeOf(value) === "COLOR" ? colorOf(value) : value;
      keep(equal(variable.valuesByMode[mode], next), `${key}: value`, () => variable.setValueForMode(mode, next));
    });
  }
  for (const key of Object.keys(variables)) if (!wanted[key]) report.unknown.push(key);

  // -- shadows --------------------------------------------------------------------------

  const styles = {};
  for (const style of await figma.getLocalEffectStylesAsync()) styles[style.name] = style;
  for (const [name, layers] of Object.entries(library.shadows)) {
    const style = styles[name] ??= created(figma.createEffectStyle());
    if (style.name !== name) style.name = name;
    // CSS paints its first shadow on top and Figma its last one. CSS does not paint a shadow
    // under the element itself.
    const next = [...layers].reverse().map(({ color, y, blur, spread }) => figma.variables.setBoundVariableForEffect({
      type: "DROP_SHADOW", visible: true, blendMode: "NORMAL", color: { r: 0, g: 0, b: 0, a: 1 },
      offset: { x: 0, y }, radius: blur, spread, showShadowBehindNode: false,
    }, "color", variables[color]));
    const text = (effects) => effects.map((effect) =>
      [effect.boundVariables?.color?.id, effect.offset.x, effect.offset.y, effect.radius, effect.spread, effect.showShadowBehindNode].join()).join("|");
    keep(text(style.effects) === text(next), `${name}: shadow`, () => { style.effects = next; });
  }

  // -- one node -------------------------------------------------------------------------

  const bind = (node, key, name) => {
    const variable = variables[name];
    if (!variable) throw new Error(`${node.name}: there is no variable ${name}`);
    const bound = node.boundVariables ?? {};
    // Figma keeps a border as four sides, and the size of a text as a list of runs.
    const [now] = [bound[key] ?? (key === "strokeWeight" ? bound.strokeTopWeight : undefined)].flat();
    keep(now?.id === variable.id, `${node.name}: ${key}`, () => node.setBoundVariable(key, variable));
  };
  const paint = (node, key, name) => {
    const [now, ...more] = node[key];
    const right = name ? now?.boundVariables?.color?.id === variables[name].id && !more.length : !now;
    keep(right, `${node.name}: ${key}`, () => {
      node[key] = name ? [figma.variables.setBoundVariableForPaint({ type: "SOLID", color: { r: 0, g: 0, b: 0 } }, "color", variables[name])] : [];
    });
  };
  const corners = (node, name) => {
    for (const corner of ["topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius"]) bind(node, corner, name);
  };
  /** A row of parts. A side without a variable is as long as what is inside. */
  const row = (node, { width, height, align = "MIN", across = "CENTER" }) => {
    set(node, "layoutMode", "HORIZONTAL");
    set(node, "primaryAxisAlignItems", align);
    set(node, "counterAxisAlignItems", across);
    set(node, "clipsContent", false);
    for (const [key, side, name] of [["layoutSizingHorizontal", "width", width], ["layoutSizingVertical", "height", height]]) {
      set(node, key, name ? "FIXED" : "HUG");
      if (name) bind(node, side, name);
    }
  };
  /** The child with this name, made and put in its place where it is missing. */
  const child = (parent, name, at, make) => {
    const found = parent.children.find((node) => node.name === name);
    if (found) return found;
    const node = created(make());
    node.name = name;
    parent.insertChild(at, node);
    return node;
  };
  const frame = () => {
    const node = figma.createFrame();
    node.fills = [];
    return node;
  };
  const pageOf = async (name) => {
    const page = figma.root.children.find((item) => item.name === name) ?? created(figma.createPage());
    if (page.name !== name) page.name = name;
    await page.loadAsync();
    return page;
  };

  // -- icons ----------------------------------------------------------------------------

  const iconPage = await pageOf("Icon");
  const icons = () => iconPage.children.filter(({ type }) => type === "COMPONENT");
  for (const [name, path] of Object.entries(library.icons)) {
    if (icons().some((icon) => icon.name === name)) continue;
    const icon = created(figma.createComponent());
    const right = Math.max(0, ...icons().map(({ x }) => x + 64));
    icon.name = name;
    icon.resize(24, 24);
    icon.fills = [];
    const drawing = figma.createNodeFromSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 -960 960 960"><path fill="#000" d="${path}"/></svg>`);
    const shape = figma.flatten([drawing], icon);
    shape.name = "icon";
    shape.constraints = { horizontal: "SCALE", vertical: "SCALE" };
    paint(shape, "fills", "color:text/base");
    iconPage.appendChild(icon);
    icon.x = right;
  }
  const [firstIcon] = Object.keys(library.icons).map((name) => icons().find((icon) => icon.name === name));

  // -- component sets -------------------------------------------------------------------

  const fonts = (await figma.listAvailableFontsAsync()).map(({ fontName }) => fontName)
    .filter(({ family, style }) => family === library.font && !/Italic|Condensed/.test(style));
  if (library.sets.length && !fonts.length) throw new Error(`the font ${library.font} is not available in this file`);
  await Promise.all(fonts.map((font) => figma.loadFontAsync(font)));

  /** How each part is drawn. `color` gives the variable of a colour in this variant. */
  const PARTS = {
    icon(parent, at, part, color) {
      const place = child(parent, part.name, at, frame);
      row(place, { width: part.width, height: part.size, align: part.align === "end" ? "MAX" : "MIN" });
      const square = child(place, "icon size", 0, frame);
      row(square, { width: part.size, height: part.size, across: "MIN" });
      const icon = child(square, "icon", 0, () => firstIcon.createInstance());
      set(icon, "layoutSizingHorizontal", "FILL");
      set(icon, "layoutSizingVertical", "FILL");
      paint(icon.children[0], "fills", color(part.color));
      return [place, [[icon, { mainComponent: part.property }]]];
    },
    text(parent, at, part, color, { properties }) {
      const text = child(parent, part.name, at, () => {
        const node = figma.createText();
        node.fontName = { family: library.font, style: "Regular" };
        node.characters = properties.find(({ name }) => name === part.property).value;
        return node;
      });
      bind(text, "fontFamily", "font:family/normal");
      bind(text, "fontWeight", part.weight);
      bind(text, "fontSize", part.size);
      bind(text, "lineHeight", part.size);
      bind(text, "letterSpacing", `font:letter spacing/style/${part.upper ? "uppercase" : "normal"}`);
      set(text, "textCase", part.upper ? "UPPER" : "ORIGINAL");
      paint(text, "fills", color(part.color));
      return [text, [[text, { characters: part.property }]]];
    },
    /** A ring around the whole component. It takes no place in the row. */
    ring(parent, at, part) {
      const ring = child(parent, part.name, at, () => {
        const node = figma.createRectangle();
        node.fills = [];
        node.strokeAlign = "OUTSIDE";
        return node;
      });
      keep(ring.layoutPositioning === "ABSOLUTE", `${ring.name}: place`, () => {
        ring.layoutPositioning = "ABSOLUTE";
        ring.x = -part.offset;
        ring.y = -part.offset;
        ring.resize(parent.width + 2 * part.offset, parent.height + 2 * part.offset);
        ring.constraints = { horizontal: "STRETCH", vertical: "STRETCH" };
      });
      paint(ring, "strokes", part.color);
      bind(ring, "strokeWeight", part.width);
      corners(ring, part.radius);
      return [ring, []];
    },
  };

  for (const made of library.sets) {
    const page = await pageOf(made.page);
    const names = Object.keys(made.axes);
    const nameOf = (at) => names.map((axis) => `${axis}=${at[axis]}`).join(", ");
    const across = (axes, valuesOf) => axes.reduce((list, axis) => list.flatMap((at) => valuesOf(axis).map((value) => ({ ...at, [axis]: value }))), [{}]);
    let whole = page.children.find((node) => node.type === "COMPONENT_SET" && node.name === made.name);
    const old = new Map((whole?.children ?? []).map((node) => [node.name, node]));
    const variants = new Map();
    const links = [];

    for (const at of across(names, (axis) => made.axes[axis])) {
      const name = nameOf(at);
      let variant = old.get(name);
      if (!variant) {
        variant = created(figma.createComponent());
        variant.name = name;
        variant.fills = [];
        page.appendChild(variant);
      }
      variants.set(name, variant);

      const collection = collections.find((item) => item.name === made.mode.collection);
      const { modeId } = collection.modes.find((mode) => mode.name === at[made.mode.axis]);
      keep(variant.explicitVariableModes[collection.id] === modeId, `${name}: size`, () => variant.setExplicitVariableModeForCollection(collection, modeId));

      const colors = made.colors[made.colorsBy.map((axis) => at[axis]).join("/")];
      const color = (place) => colors[place];
      row(variant, { height: made.frame.height, align: "CENTER" });
      bind(variant, "paddingLeft", made.frame.padding);
      bind(variant, "paddingRight", made.frame.padding);
      bind(variant, "itemSpacing", made.frame.gap);
      corners(variant, made.frame.radius);
      paint(variant, "fills", color(made.frame.fill));
      // The border is drawn over the inside and takes no place, as in the styles.
      set(variant, "strokesIncludedInLayout", false);
      set(variant, "strokeAlign", "INSIDE");
      paint(variant, "strokes", color(made.frame.border));
      if (color(made.frame.border)) bind(variant, "strokeWeight", "border:width/normal");
      const shadow = colors[made.frame.shadow] ? styles[colors[made.frame.shadow]].id : "";
      if (variant.effectStyleId === shadow) report.same++;
      else {
        await variant.setEffectStyleIdAsync(shadow);
        keep(false, `${name}: shadow`, () => {});
      }

      let place = 0;
      for (const part of made.parts) {
        if (Object.entries(part.notIn ?? {}).some(([axis, values]) => values.includes(at[axis]))) continue;
        const [node, properties] = PARTS[part.type](variant, place++, part, color, made);
        links.push(...properties);
        if (!part.shownBy) continue;
        const own = links.find(([linked]) => linked === node);
        if (own) own[1].visible = part.shownBy;
        else links.push([node, { visible: part.shownBy }]);
      }
    }

    const fresh = [...variants].filter(([name]) => !old.has(name)).map(([, node]) => node);
    if (!whole) {
      whole = created(figma.combineAsVariants(fresh, page));
      whole.name = made.name;
    } else for (const node of fresh) whole.appendChild(node);
    // Written as plain text, an apostrophe would show as a code.
    set(whole, "descriptionMarkdown", made.description);

    const ids = {};
    for (const { name, type, value } of made.properties) {
      const swap = type === "INSTANCE_SWAP";
      const id = Object.keys(whole.componentPropertyDefinitions).find((key) => key.split("#")[0] === name);
      ids[name] = id ?? created(whole.addComponentProperty(name, type, swap ? firstIcon.id : value,
        swap ? { preferredValues: icons().map(({ key }) => ({ type: "COMPONENT", key })) } : undefined));
      // The icon that a slot starts with is the choice of whoever keeps the file.
      if (!id || swap) continue;
      keep(whole.componentPropertyDefinitions[id].defaultValue === value, `${made.name}: ${name}`, () => { ids[name] = whole.editComponentProperty(id, { defaultValue: value }); });
    }
    for (const [node, properties] of links) {
      const next = Object.fromEntries(Object.entries(properties).map(([key, name]) => [key, ids[name]]));
      keep(equal(node.componentPropertyReferences, next), `${node.name}: property`, () => { node.componentPropertyReferences = next; });
    }
    for (const name of old.keys()) if (!variants.has(name)) report.unknown.push(`${made.name}: ${name}`);

    // The last axis goes to the right and the others down. Figma takes the variant in the
    // corner as the one to start with.
    const first = (axis) => [made.start[axis], ...made.axes[axis].filter((value) => value !== made.start[axis])];
    const columns = across(names.slice(-1), first);
    const step = Math.max(...[...variants.values()].map(({ width }) => width)) + 32;
    let y = 32;
    for (const line of across(names.slice(0, -1), first)) {
      const nodes = columns.map((column) => variants.get(nameOf({ ...line, ...column })));
      nodes.forEach((node, i) => {
        node.x = 32 + i * step;
        node.y = y;
      });
      y += Math.max(...nodes.map(({ height }) => height)) + 24;
    }
    whole.resizeWithoutConstraints(32 + columns.length * step, y + 8);
    const before = report.sets.filter((other) => other.page === made.page).at(-1);
    whole.x = before ? before.right + 120 : 0;
    whole.y = 0;
    report.sets.push({ page: made.page, name: made.name, id: whole.id, variants: whole.children.length, right: whole.x + whole.width });
  }
  return report;
}
