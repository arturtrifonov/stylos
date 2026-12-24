// Draws the library in a Figma file, from the data of tools/lib/figma-library.mjs. It runs
// inside Figma and gets its Plugin API as `figma`.
//
// It finds everything by name. What is missing it makes, what differs it puts right in
// place, so instances in other files keep their links. It deletes nothing, and it lists
// what the library does not know. A second run with the same data changes nothing. Icons
// are the exception: one that is there already keeps its drawing.
//
// With `write: false` it changes nothing and gives the same report: what a run would make
// and what it would put right. `step` is called before each variant and may wait, so that
// a panel can show how far the work is.
//
// The report names a new thing once and does not list what is inside it: a new component
// set is one line. `same` counts what is right already.

export async function applyLibrary(figma, library, { write = true, step = async () => {} } = {}) {
  // Figma leaves hidden parts out by default, and a second run would not find the icons.
  figma.skipInvisibleInstanceChildren = false;
  const report = { made: [], changes: [], same: 0, unknown: [], sets: [] };
  /** The component and the variant at work, for the report. */
  const place = { set: "", variant: "" };
  const here = (what) => [place.set, what.startsWith(place.variant) ? "" : place.variant, what].filter(Boolean).join(": ");
  /** True while something new is drawn. */
  let quiet = false;
  const quietly = async (work) => {
    const before = quiet;
    quiet = true;
    await work();
    quiet = before;
  };
  const news = new Set();
  /** Makes what is missing and draws it. Without writing there is nothing to draw on. */
  const fresh = async (what, make, draw = () => {}) => {
    if (!quiet) report.made.push(here(what));
    if (!write) return undefined;
    const made = make();
    news.add(made);
    await quietly(() => draw(made));
    return made;
  };
  /** Counts what is right already, and puts right what is not. */
  const keep = (same, where, fix) => {
    if (quiet) return same ? undefined : fix();
    if (same) return void report.same++;
    report.changes.push(here(where));
    return write ? fix() : undefined;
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

  /** A value as a person reads it in the report. */
  const textOf = (value) => {
    if (value?.type === "VARIABLE_ALIAS") return Object.values(variables).find(({ id }) => id === value.id)?.name ?? "a variable of another file";
    if (typeof value !== "object") return String(value ?? "nothing");
    const hex = ["r", "g", "b"].map((part) => Math.round(value[part] * 255).toString(16).padStart(2, "0")).join("");
    return `#${hex}${(value.a ?? 1) < 1 ? ` ${Math.round(value.a * 100)} %` : ""}`;
  };

  // All collections come first and then all variables, in the order in which a designer sees
  // them, because Figma cannot move them later. The values follow, when every variable that
  // another one points to is there.
  const modes = {};
  const newCollections = new Set();
  for (const [name, { modes: names, hidden = false, variables: list }] of Object.entries(library.collections)) {
    let collection = collections.find((item) => item.name === name);
    if (!collection) {
      newCollections.add(name);
      collection = await fresh(`collection ${name}, ${Object.keys(list).length} variables`, () => figma.variables.createVariableCollection(name), async (made) => {
        made.renameMode(made.modes[0].modeId, names[0]);
        made.hiddenFromPublishing = hidden;
        for (const mode of names.slice(1)) made.addMode(mode);
      });
      if (!collection) continue;
      collections.push(collection);
    } else set(collection, "hiddenFromPublishing", hidden);
    modes[name] = [];
    for (const mode of names) {
      const id = collection.modes.find((item) => item.name === mode)?.modeId;
      modes[name].push({ name: mode, id: id ?? await fresh(`${name}: mode ${mode}`, () => collection.addMode(mode)), isNew: !id });
    }
  }
  const newVariables = new Set();
  for (const key of Object.keys(wanted)) {
    if (variables[key]) continue;
    newVariables.add(key);
    const [name] = key.split(":");
    const make = () => figma.variables.createVariable(key.slice(name.length + 1), collections.find((item) => item.name === name), typeOf(key));
    if (!newCollections.has(name)) variables[key] = await fresh(key, make);
    else if (write) variables[key] = make();
    if (!variables[key]) delete variables[key];
  }
  for (const [key, { values, scopes, code, about = "" }] of Object.entries(wanted)) {
    const variable = variables[key];
    if (!variable) continue;
    const put = () => {
      keep([...variable.scopes].sort().join() === [...scopes].sort().join(), `${key}: scopes`, () => { variable.scopes = scopes; });
      keep(variable.codeSyntax.WEB === code, `${key}: code`, () => {
        if (code) variable.setVariableCodeSyntax("WEB", code);
        else variable.removeVariableCodeSyntax("WEB");
      });
      keep(variable.description === about, `${key}: description`, () => { variable.description = about; });
    };
    const putValues = (isNew) => modes[key.split(":")[0]].forEach((mode, i) => {
      if (mode.isNew !== isNew) return;
      const value = values[i];
      const next = wanted[value] ? { type: "VARIABLE_ALIAS", id: variables[value]?.id } : typeOf(value) === "COLOR" ? colorOf(value) : value;
      const now = variable.valuesByMode[mode.id];
      const right = equal(now, next);
      const to = wanted[value] ? value.slice(value.indexOf(":") + 1) : right || textOf(next);
      const of = modes[key.split(":")[0]].length > 1 ? ` in ${mode.name}` : "";
      keep(right, right || `${key}${of}: ${textOf(now)} → ${to}`, () => variable.setValueForMode(mode.id, next));
    });
    if (newVariables.has(key)) await quietly(() => { put(); putValues(false); });
    else {
      put();
      putValues(false);
    }
    // Every value of a new mode is new, and the report has the mode.
    if (write) await quietly(() => putValues(true));
  }
  for (const key of Object.keys(variables)) if (!wanted[key]) report.unknown.push(key);

  // -- shadows --------------------------------------------------------------------------

  const styles = {};
  for (const style of await figma.getLocalEffectStylesAsync()) styles[style.name] = style;
  for (const [name, layers] of Object.entries(library.shadows)) {
    // CSS paints its first shadow on top and Figma its last one. CSS does not paint a shadow
    // under the element itself.
    const next = [...layers].reverse();
    const now = (style) => style.effects.map((effect) =>
      [effect.boundVariables?.color?.id, effect.offset.x, effect.offset.y, effect.radius, effect.spread, effect.showShadowBehindNode].join()).join("|");
    const right = next.map(({ color, x = 0, y, blur, spread }) => [variables[color]?.id, x, y, blur, spread, false].join()).join("|");
    const put = (style) => keep(now(style) === right, `shadow ${name}`, () => {
      style.effects = next.map(({ color, x = 0, y, blur, spread }) => figma.variables.setBoundVariableForEffect({
        type: "DROP_SHADOW", visible: true, blendMode: "NORMAL", color: { r: 0, g: 0, b: 0, a: 1 },
        offset: { x, y }, radius: blur, spread, showShadowBehindNode: false,
      }, "color", variables[color]));
    });
    if (styles[name]) put(styles[name]);
    else {
      styles[name] = await fresh(`shadow ${name}`, () => {
        const style = figma.createEffectStyle();
        style.name = name;
        return style;
      }, put);
    }
  }

  // -- one node -------------------------------------------------------------------------

  const points = (alias, name) => Boolean(variables[name]) && alias?.id === variables[name].id;
  const bind = (node, key, name) => {
    if (!wanted[name]) throw new Error(`${node.name}: there is no variable ${name}`);
    const bound = node.boundVariables ?? {};
    // Figma keeps a border as four sides, and the size of a text as a list of runs.
    const [now] = [bound[key] ?? (key === "strokeWeight" ? bound.strokeTopWeight : undefined)].flat();
    keep(points(now, name), `${node.name}: ${key}`, () => node.setBoundVariable(key, variables[name]));
  };
  const paint = (node, key, name) => {
    const [now, ...more] = node[key];
    const right = name ? points(now?.boundVariables?.color, name) && !more.length : !now;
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
      const shadow = color(look.shadow) ? styles[color(look.shadow)]?.id : "";
      await keep(node.effectStyleId === shadow, `${node.name}: shadow`, () => node.setEffectStyleIdAsync(shadow));
    }
  };
  /** Figma gives and keeps a wrong size for a text that is hidden, so it is shown for that time. */
  const shown = (node, work) => {
    const { visible, ...rest } = node.componentPropertyReferences ?? {};
    if (!node.visible && !visible) set(node, "visible", true);
    if (node.visible || !write) return void work();
    node.componentPropertyReferences = rest;
    node.visible = true;
    work();
    node.componentPropertyReferences = { ...rest, visible };
  };
  /** Draws the child with this name, made and put in its place where it is missing. */
  const child = async (parent, name, at, make, draw) => {
    const found = parent.children.find((node) => node.name === name);
    if (found) {
      await draw(found);
      return found;
    }
    return fresh(`${parent.name}: ${name}`, () => {
      const node = make();
      node.name = name;
      parent.insertChild(at, node);
      return node;
    }, draw);
  };
  const frame = () => {
    const node = figma.createFrame();
    node.fills = [];
    return node;
  };
  const pages = new Map();
  const pageOf = async (name) => {
    if (pages.has(name)) return pages.get(name);
    const page = figma.root.children.find((item) => item.name === name) ?? await fresh(`page ${name}`, () => {
      const made = figma.createPage();
      made.name = name;
      return made;
    });
    await page?.loadAsync();
    pages.set(name, page);
    return page;
  };

  // -- icons ----------------------------------------------------------------------------

  const iconPage = await pageOf("Icon");
  const icons = () => (iconPage?.children ?? []).filter(({ type }) => type === "COMPONENT");
  for (const [name, path] of Object.entries(library.icons)) {
    if (icons().some((icon) => icon.name === name)) continue;
    await fresh(`icon ${name}`, () => figma.createComponent(), (icon) => {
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
    });
  }
  const iconNamed = (name) => {
    const icon = icons().find((item) => item.name === name);
    if (!icon && write) throw new Error(`there is no icon ${name} on the page Icon`);
    return icon;
  };
  const [firstIcon] = Object.keys(library.icons).map(iconNamed);

  // -- component sets -------------------------------------------------------------------

  const fonts = (await figma.listAvailableFontsAsync()).map(({ fontName }) => fontName)
    .filter(({ family, style }) => family === library.font && !/Italic|Condensed/.test(style));
  if (library.sets.length && !fonts.length) throw new Error(`the font ${library.font} is not available in this file`);
  if (write) await Promise.all(fonts.map((font) => figma.loadFontAsync(font)));

  const swap = async (instance, main) => {
    const now = await instance.getMainComponentAsync();
    const right = Boolean(main) && now?.id === main.id;
    keep(right, `${instance.name}: main component`, () => instance.swapComponent(main));
    return right;
  };
  /** An icon that fills the square around it. */
  const iconIn = (square, main, ink, chosen) => child(square, "icon", 0, () => main.createInstance(), async (icon) => {
    // Which icon stands in a slot is the choice of a designer, and a mark is not.
    const right = chosen || await swap(icon, main);
    set(icon, "layoutSizingHorizontal", "FILL");
    set(icon, "layoutSizingVertical", "FILL");
    // Another icon comes with its own colour, and the report has the icon already.
    if (right) paint(icon.children[0], "fills", ink);
    else if (write) await quietly(() => paint(icon.children[0], "fills", ink));
  });

  /**
   * How each part is drawn. `it` is the variant: `at` are its values, `colors` its line in
   * the colours of the set, `color` gives one of them, and `link` ties a node to properties.
   */
  const PARTS = {
    row: (parent, at, part, it) => child(parent, part.name, at, frame, async (node) => {
      await box(node, part, it.color);
      await drawParts(node, part.parts, it);
    }),
    icon: (parent, at, part, { color, link }) => child(parent, part.name, at, frame, async (node) => {
      await box(node, { width: part.width, height: part.size, align: part.align });
      await child(node, "icon size", 0, frame, async (square) => {
        await box(square, { width: part.size, height: part.size, across: "start" });
        link(await iconIn(square, firstIcon, color(part.color), true), { mainComponent: part.property });
      });
    }),
    /** A sign on a disc. The disc may be larger than its place, and then it hangs out on every side. */
    mark: (parent, at, part, { color, colors }) => child(parent, part.name, at, frame, async (node) => {
      await box(node, { width: part.size, height: part.size, align: "center" });
      await child(node, "back", 0, frame, async (disc) => {
        await box(disc, { width: part.disc, height: part.disc, align: "center", radius: "radius:round", fill: part.fill }, color);
        await child(disc, "icon size", 0, frame, async (square) => {
          await box(square, { width: part.size, height: part.size, across: "start" });
          await iconIn(square, iconNamed(colors[part.icon]), color(part.color));
        });
      });
    }),
    text: (parent, at, part, { color, link, properties }) => child(parent, part.name, at, () => {
      const text = figma.createText();
      text.fontName = { family: library.font, style: "Regular" };
      text.characters = part.text ?? properties.find(({ name }) => name === part.property).value;
      return text;
    }, (text) => {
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
          // Without writing the text stays hidden, and then its size says nothing.
          if (text.visible) set(text, "layoutSizingHorizontal", "FILL");
          if (!part.cut) return;
          set(text, "textTruncation", "ENDING");
          set(text, "maxLines", 1);
        });
      }
    }),
    /** Another component of the library, with its own properties open to a designer. */
    async component(parent, at, part, it) {
      const whole = (await pageOf(part.page))?.children.find((node) => node.type === "COMPONENT_SET" && node.name === part.set);
      const wants = Object.entries({ ...Object.fromEntries(part.axes.map((axis) => [axis, it.at[axis]])), ...it.colors[part.variant] });
      const main = whole?.children.find(({ variantProperties }) => wants.every(([axis, value]) => variantProperties[axis] === value));
      if (!main && write) throw new Error(`${parent.name}: there is no ${part.set} with ${wants.map((pair) => pair.join("=")).join(", ")}`);
      return child(parent, part.name, at, () => main.createInstance(), async (inner) => {
        await swap(inner, main);
        set(inner, "layoutSizingHorizontal", part.width === "fill" ? "FILL" : "HUG");
        set(inner, "isExposedInstance", true);
      });
    },
    /** A ring around the whole component. It takes no place in the row. */
    ring: (parent, at, part) => child(parent, part.name, at, () => {
      const node = figma.createRectangle();
      node.fills = [];
      node.strokeAlign = "OUTSIDE";
      return node;
    }, (ring) => {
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
    }),
  };
  const fits = (when, at) => Object.entries(when).every(([axis, values]) => values.includes(at[axis]));
  /** Draws the parts one after another. A text without a colour in this variant is not there. */
  const drawParts = async (parent, parts, it) => {
    let at = 0;
    for (const part of parts) {
      if (part.onlyIn && !fits(part.onlyIn, it.at)) continue;
      if (part.type === "text" && !it.color(part.color)) continue;
      const node = await PARTS[part.type](parent, at++, part, it);
      const always = !part.shownBy || (part.alwaysIn && fits(part.alwaysIn, it.at));
      it.link(node, always ? {} : { visible: part.shownBy });
    }
  };

  const mix = (axes, valuesOf) => axes.reduce((list, axis) => list.flatMap((one) => valuesOf(axis).map((value) => ({ ...one, [axis]: value }))), [{}]);
  const colorsOf = (made, one) => made.colors[made.colorsBy.map((axis) => one[axis]).join("/")];
  // A combination without colours does not exist, such as a disabled field with an error.
  const variantsOf = (made) => mix(Object.keys(made.axes), (axis) => made.axes[axis]).filter((one) => colorsOf(made, one));
  const count = { done: 0, of: library.sets.reduce((sum, made) => sum + variantsOf(made).length, 0) };

  /** `found` is the set in the file, if there is one. */
  const drawSet = async (made, page, found) => {
    const names = Object.keys(made.axes);
    const nameOf = (one) => names.map((axis) => `${axis}=${one[axis]}`).join(", ");
    const old = new Map((found?.children ?? []).map((node) => [node.name, node]));
    const variants = new Map();
    const links = new Map();
    const link = (node, properties) => {
      if (node) links.set(node, { variant: place.variant, properties: { ...links.get(node)?.properties, ...properties } });
    };

    for (const one of variantsOf(made)) {
      const name = nameOf(one);
      place.variant = name;
      count.done++;
      await step({ name: made.name, ...count });
      const colors = colorsOf(made, one);
      const color = (key) => colors[key];
      const draw = async (variant) => {
        const collection = collections.find((item) => item.name === made.mode.collection);
        const mode = modes[made.mode.collection]?.find((item) => item.name === one[made.mode.axis])?.id;
        keep(Boolean(mode) && variant.explicitVariableModes[collection.id] === mode, `${name}: size`, () => variant.setExplicitVariableModeForCollection(collection, mode));
        await box(variant, made.frame, color);
        await drawParts(variant, made.parts, { at: one, colors, color, link, properties: made.properties });
      };
      let variant = old.get(name);
      if (variant) await draw(variant);
      else {
        variant = await fresh(name, () => {
          const node = figma.createComponent();
          node.name = name;
          node.fills = [];
          page.appendChild(node);
          return node;
        }, draw);
      }
      if (variant) variants.set(name, variant);
    }
    place.variant = "";

    const more = [...variants].filter(([name]) => !old.has(name)).map(([, node]) => node);
    const whole = found ?? figma.combineAsVariants(more, page);
    if (found) for (const node of more) whole.appendChild(node);
    else whole.name = made.name;
    // Written as plain text, an apostrophe would show as a code.
    keep(whole.descriptionMarkdown === made.description, "description", () => { whole.descriptionMarkdown = made.description; });

    const ids = {};
    const newIds = new Set();
    for (const { name, type, value } of made.properties) {
      const slot = type === "INSTANCE_SWAP";
      const id = Object.keys(whole.componentPropertyDefinitions).find((key) => key.split("#")[0] === name);
      if (!id) newIds.add(name);
      ids[name] = id ?? await fresh(name, () => whole.addComponentProperty(name, type, slot ? firstIcon.id : value,
        slot ? { preferredValues: icons().map(({ key }) => ({ type: "COMPONENT", key })) } : undefined));
      // The icon that a slot starts with is the choice of whoever keeps the file.
      if (!id || slot) continue;
      keep(whole.componentPropertyDefinitions[id].defaultValue === value, name, () => { ids[name] = whole.editComponentProperty(id, { defaultValue: value }); });
    }
    for (const [node, { variant, properties }] of links) {
      place.variant = variant;
      const next = Object.fromEntries(Object.entries(properties).map(([key, name]) => [key, ids[name]]));
      const now = node.componentPropertyReferences ?? {};
      const right = Object.keys({ ...now, ...next }).every((key) => now[key] === next[key]);
      const put = () => {
        keep(right, `${node.name}: property`, () => { node.componentPropertyReferences = next; });
        if (!next.visible) set(node, "visible", true);
      };
      // The report has the new part or the new property already.
      if (!news.has(node) && !Object.values(properties).some((name) => newIds.has(name))) put();
      else if (write) await quietly(put);
    }
    place.variant = "";
    for (const name of old.keys()) if (!variants.has(name)) report.unknown.push(here(name));
    if (!write) return;

    // Some axes go to the right, the last one if the set does not say, and the others down.
    // Figma takes the variant in the corner as the one to start with.
    const first = (axis) => [made.start[axis], ...made.axes[axis].filter((value) => value !== made.start[axis])];
    const across = made.across ?? names.slice(-1);
    const lines = mix(names.filter((axis) => !across.includes(axis)), first);
    const nodeAt = (line, column) => variants.get(nameOf({ ...line, ...column }));
    const columns = mix(across, first).filter((column) => lines.some((line) => nodeAt(line, column)));
    const width = Math.max(...[...variants.values()].map((node) => node.width)) + 32;
    let y = 32;
    for (const line of lines) {
      const nodes = columns.map((column) => nodeAt(line, column));
      if (!nodes.some(Boolean)) continue;
      nodes.forEach((node, i) => {
        if (!node) return;
        node.x = 32 + i * width;
        node.y = y;
      });
      y += Math.max(...nodes.map((node) => node?.height ?? 0)) + 24;
    }
    whole.resizeWithoutConstraints(32 + columns.length * width, y + 8);
    const before = report.sets.filter((other) => other.page === made.page).pop();
    whole.x = before ? before.right + 120 : 0;
    whole.y = 0;
    report.sets.push({ page: made.page, name: made.name, id: whole.id, variants: whole.children.length, right: whole.x + whole.width });
  };

  for (const made of library.sets) {
    const page = await pageOf(made.page);
    const found = page?.children.find((node) => node.type === "COMPONENT_SET" && node.name === made.name);
    if (!found) {
      await fresh(`component ${made.name}, ${variantsOf(made).length} variants`, () => made.name, () => drawSet(made, page));
      continue;
    }
    place.set = made.name;
    await drawSet(made, page, found);
    place.set = "";
  }
  return report;
}
