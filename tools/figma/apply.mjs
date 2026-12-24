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
    const next = [...layers].reverse().map(({ color, x = 0, y, blur, spread }) => figma.variables.setBoundVariableForEffect({
      type: "DROP_SHADOW", visible: true, blendMode: "NORMAL", color: { r: 0, g: 0, b: 0, a: 1 },
      offset: { x, y }, radius: blur, spread, showShadowBehindNode: false,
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
  /** A row or a column of parts. A side without a size is as long as what is inside. */
  const ENDS = { start: "MIN", center: "CENTER", end: "MAX" };
  const box = async (node, look, color) => {
    const column = look.direction === "column";
    set(node, "layoutMode", column ? "VERTICAL" : "HORIZONTAL");
    set(node, "primaryAxisAlignItems", ENDS[look.align ?? "start"]);
    set(node, "counterAxisAlignItems", ENDS[look.across ?? (column ? "start" : "center")]);
    // Figma draws the spread of a shadow only around a frame that clips what is inside.
    set(node, "clipsContent", look.clip ?? false);
    for (const [key, side, size] of [["layoutSizingHorizontal", "width", look.width], ["layoutSizingVertical", "height", look.height]]) {
      set(node, key, size === undefined ? "HUG" : size === "fill" ? "FILL" : "FIXED");
      if (typeof size === "number") {
        keep(node[side] === size, `${node.name}: ${side}`, () => node.resize(...(side === "width" ? [size, node.height] : [node.width, size])));
      } else if (size && size !== "fill") bind(node, side, size);
    }
    if (look.padding) for (const key of ["paddingLeft", "paddingRight"]) bind(node, key, look.padding);
    if (look.gap) bind(node, "itemSpacing", look.gap);
    if (look.radius) corners(node, look.radius);
    paint(node, "fills", look.fill && color(look.fill));
    if (look.border) {
      // The border is drawn over the inside and takes no place, as in the styles.
      set(node, "strokesIncludedInLayout", false);
      set(node, "strokeAlign", "INSIDE");
      paint(node, "strokes", color(look.border));
      if (color(look.border)) bind(node, "strokeWeight", "border:width/normal");
    }
    if (look.shadow) {
      const shadow = color(look.shadow) ? styles[color(look.shadow)].id : "";
      if (node.effectStyleId === shadow) report.same++;
      else {
        await node.setEffectStyleIdAsync(shadow);
        keep(false, `${node.name}: shadow`, () => {});
      }
    }
  };
  /** Figma gives and keeps a wrong size for a text that is hidden, so it is shown for that time. */
  const shown = (node, work) => {
    if (node.visible) return void work();
    const { visible, ...rest } = node.componentPropertyReferences ?? {};
    if (!visible) {
      set(node, "visible", true);
      return void work();
    }
    node.componentPropertyReferences = rest;
    node.visible = true;
    work();
    node.componentPropertyReferences = { ...rest, visible };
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
  const iconNamed = (name) => {
    const icon = icons().find((item) => item.name === name);
    if (!icon) throw new Error(`there is no icon ${name} on the page Icon`);
    return icon;
  };
  const [firstIcon] = Object.keys(library.icons).map(iconNamed);

  // -- component sets -------------------------------------------------------------------

  const fonts = (await figma.listAvailableFontsAsync()).map(({ fontName }) => fontName)
    .filter(({ family, style }) => family === library.font && !/Italic|Condensed/.test(style));
  if (library.sets.length && !fonts.length) throw new Error(`the font ${library.font} is not available in this file`);
  await Promise.all(fonts.map((font) => figma.loadFontAsync(font)));

  const swap = async (instance, main) => {
    const now = await instance.getMainComponentAsync();
    keep(now?.id === main.id, `${instance.name}: main component`, () => instance.swapComponent(main));
  };
  /** An icon that fills the square around it. */
  const iconIn = async (square, main, ink, chosen) => {
    const icon = child(square, "icon", 0, () => main.createInstance());
    // Which icon stands in a slot is the choice of a designer, and a mark is not.
    if (!chosen) await swap(icon, main);
    set(icon, "layoutSizingHorizontal", "FILL");
    set(icon, "layoutSizingVertical", "FILL");
    paint(icon.children[0], "fills", ink);
    return icon;
  };

  /**
   * How each part is drawn. `it` is the variant: `at` are its values, `colors` its line in
   * the colours of the set, `color` gives one of them, and `link` ties a node to properties.
   */
  const PARTS = {
    async row(parent, at, part, it) {
      const node = child(parent, part.name, at, frame);
      await box(node, part, it.color);
      await drawParts(node, part.parts, it);
      return node;
    },
    async icon(parent, at, part, { color, link }) {
      const place = child(parent, part.name, at, frame);
      await box(place, { width: part.width, height: part.size, align: part.align });
      const square = child(place, "icon size", 0, frame);
      await box(square, { width: part.size, height: part.size, across: "start" });
      link(await iconIn(square, firstIcon, color(part.color), true), { mainComponent: part.property });
      return place;
    },
    /** A sign on a disc. The disc may be larger than its place, and then it hangs out on every side. */
    async mark(parent, at, part, { color, colors }) {
      const place = child(parent, part.name, at, frame);
      await box(place, { width: part.size, height: part.size, align: "center" });
      const disc = child(place, "back", 0, frame);
      await box(disc, { width: part.disc, height: part.disc, align: "center", radius: "radius:round", fill: part.fill }, color);
      const square = child(disc, "icon size", 0, frame);
      await box(square, { width: part.size, height: part.size, across: "start" });
      await iconIn(square, iconNamed(colors[part.icon]), color(part.color));
      return place;
    },
    async text(parent, at, part, { color, link, properties }) {
      const text = child(parent, part.name, at, () => {
        const node = figma.createText();
        node.fontName = { family: library.font, style: "Regular" };
        node.characters = part.text ?? properties.find(({ name }) => name === part.property).value;
        return node;
      });
      bind(text, "fontFamily", "font:family/normal");
      bind(text, "fontWeight", part.weight);
      bind(text, "fontSize", part.size);
      bind(text, "lineHeight", part.size);
      bind(text, "letterSpacing", `font:letter spacing/style/${part.upper ? "uppercase" : "normal"}`);
      set(text, "textCase", part.upper ? "UPPER" : "ORIGINAL");
      paint(text, "fills", color(part.color));
      if (part.text) set(text, "characters", part.text);
      else link(text, { characters: part.property });
      if (part.width === "fill") {
        shown(text, () => {
          set(text, "textAutoResize", "HEIGHT");
          set(text, "layoutSizingHorizontal", "FILL");
          if (!part.cut) return;
          set(text, "textTruncation", "ENDING");
          set(text, "maxLines", 1);
        });
      }
      return text;
    },
    /** Another component of the library, with its own properties open to a designer. */
    async component(parent, at, part, it) {
      const whole = (await pageOf(part.page)).children.find((node) => node.type === "COMPONENT_SET" && node.name === part.set);
      const wants = Object.entries({ ...Object.fromEntries(part.axes.map((axis) => [axis, it.at[axis]])), ...it.colors[part.variant] });
      const main = whole?.children.find(({ variantProperties }) => wants.every(([axis, value]) => variantProperties[axis] === value));
      if (!main) throw new Error(`${parent.name}: there is no ${part.set} with ${wants.map((pair) => pair.join("=")).join(", ")}`);
      const inner = child(parent, part.name, at, () => main.createInstance());
      await swap(inner, main);
      set(inner, "layoutSizingHorizontal", part.width === "fill" ? "FILL" : "HUG");
      set(inner, "isExposedInstance", true);
      return inner;
    },
    /** A ring around the whole component. It takes no place in the row. */
    async ring(parent, at, part) {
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
      return ring;
    },
  };
  const fits = (when, at) => Object.entries(when).every(([axis, values]) => values.includes(at[axis]));
  /** Draws the parts one after another. A text without a colour in this variant is not there. */
  const drawParts = async (parent, parts, it) => {
    let place = 0;
    for (const part of parts) {
      if (part.onlyIn && !fits(part.onlyIn, it.at)) continue;
      if (part.type === "text" && !it.color(part.color)) continue;
      const node = await PARTS[part.type](parent, place++, part, it);
      const always = !part.shownBy || (part.alwaysIn && fits(part.alwaysIn, it.at));
      it.link(node, always ? {} : { visible: part.shownBy });
    }
  };

  for (const made of library.sets) {
    const page = await pageOf(made.page);
    const names = Object.keys(made.axes);
    const nameOf = (at) => names.map((axis) => `${axis}=${at[axis]}`).join(", ");
    const mix = (axes, valuesOf) => axes.reduce((list, axis) => list.flatMap((at) => valuesOf(axis).map((value) => ({ ...at, [axis]: value }))), [{}]);
    const colorsOf = (at) => made.colors[made.colorsBy.map((axis) => at[axis]).join("/")];
    let whole = page.children.find((node) => node.type === "COMPONENT_SET" && node.name === made.name);
    const old = new Map((whole?.children ?? []).map((node) => [node.name, node]));
    const variants = new Map();
    const links = new Map();
    const link = (node, properties) => links.set(node, { ...links.get(node), ...properties });

    // A combination without colours does not exist, such as a disabled field with an error.
    for (const at of mix(names, (axis) => made.axes[axis]).filter(colorsOf)) {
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

      const colors = colorsOf(at);
      const color = (place) => colors[place];
      await box(variant, made.frame, color);
      await drawParts(variant, made.parts, { at, colors, color, link, properties: made.properties });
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
      const slot = type === "INSTANCE_SWAP";
      const id = Object.keys(whole.componentPropertyDefinitions).find((key) => key.split("#")[0] === name);
      ids[name] = id ?? created(whole.addComponentProperty(name, type, slot ? firstIcon.id : value,
        slot ? { preferredValues: icons().map(({ key }) => ({ type: "COMPONENT", key })) } : undefined));
      // The icon that a slot starts with is the choice of whoever keeps the file.
      if (!id || slot) continue;
      keep(whole.componentPropertyDefinitions[id].defaultValue === value, `${made.name}: ${name}`, () => { ids[name] = whole.editComponentProperty(id, { defaultValue: value }); });
    }
    for (const [node, properties] of links) {
      const next = Object.fromEntries(Object.entries(properties).map(([key, name]) => [key, ids[name]]));
      const now = node.componentPropertyReferences ?? {};
      const right = Object.keys({ ...now, ...next }).every((key) => now[key] === next[key]);
      keep(right, `${node.name}: property`, () => { node.componentPropertyReferences = next; });
      if (!next.visible) set(node, "visible", true);
    }
    for (const name of old.keys()) if (!variants.has(name)) report.unknown.push(`${made.name}: ${name}`);

    // Some axes go to the right, the last one if the set does not say, and the others down.
    // Figma takes the variant in the corner as the one to start with.
    const first = (axis) => [made.start[axis], ...made.axes[axis].filter((value) => value !== made.start[axis])];
    const across = made.across ?? names.slice(-1);
    const lines = mix(names.filter((axis) => !across.includes(axis)), first);
    const at = (line, column) => variants.get(nameOf({ ...line, ...column }));
    const columns = mix(across, first).filter((column) => lines.some((line) => at(line, column)));
    const step = Math.max(...[...variants.values()].map(({ width }) => width)) + 32;
    let y = 32;
    for (const line of lines) {
      const nodes = columns.map((column) => at(line, column));
      if (!nodes.some(Boolean)) continue;
      nodes.forEach((node, i) => {
        if (!node) return;
        node.x = 32 + i * step;
        node.y = y;
      });
      y += Math.max(...nodes.map((node) => node?.height ?? 0)) + 24;
    }
    whole.resizeWithoutConstraints(32 + columns.length * step, y + 8);
    const before = report.sets.filter((other) => other.page === made.page).at(-1);
    whole.x = before ? before.right + 120 : 0;
    whole.y = 0;
    report.sets.push({ page: made.page, name: made.name, id: whole.id, variants: whole.children.length, right: whole.x + whole.width });
  }
  return report;
}
