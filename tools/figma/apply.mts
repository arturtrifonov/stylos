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

/** A number, a colour, a text, or the name of another variable (tools/lib/figma-library.mjs). */
type Value = string | number;
type Wanted = { values: Value[]; scopes: VariableScope[]; code?: string; about?: string };
type Shadow = { color: string; x?: number; y: number; blur: number; spread: number };
/** The value on each axis, and the values of an axis that something is there for. */
type Variant = Record<string, string>;
type When = Record<string, string[]>;
/** The colour of each place, and what else differs by the state, such as the variant of a label. */
type Colors = Record<string, string | null | Variant>;
type End = "start" | "center" | "end";
type Box = {
  direction?: "row" | "column"; align?: End; across?: End; clip?: boolean; width?: Value; height?: Value;
  padding?: string; top?: string; bottom?: string; gap?: string; radius?: string; fill?: string; border?: string; borderWidth?: string; shadow?: string;
  /** Whether the border takes a place of its own, and the side that it stands on, if it is only one. */
  takesBorder?: boolean; borderAt?: "top" | "bottom";
};
type Common = { name: string; shownBy?: string; onlyIn?: When; alwaysIn?: When };
type RowPart = Common & Box & { type: "row"; parts: Part[] };
/** A place that a designer fills. Its parts are what stands there first. */
type SlotPart = Common & Box & { type: "slot"; parts: Part[] };
/** An icon that a designer chooses by a property, or a certain one. */
type IconPart = Common & { type: "icon"; property?: string; icon?: string; size: string; width: string; align: End; color: string };
type MarkPart = Common & { type: "mark"; size: string; disc: string; icon: string; color: string; fill: string };
type TextPart = Common & {
  type: "text"; property?: string; text?: string; size: string; weight: string; color: string; upper?: boolean; width?: string; cut?: boolean;
};
/** `texts` and `icons` fill the properties of the inner component, which are `closed` when a designer has no use for them. */
type InnerPart = Common & {
  type: "component"; page: string; set: string; variant: string; axes: string[]; width?: string; height?: string;
  texts?: Record<string, string>; icons?: Record<string, string>; closed?: boolean;
};
/** How far a shape stands out of the component: by pixels in every size, or by a part of the size. */
type Around = { offset: number; share?: undefined } | { share: number; offset?: undefined };
type RingPart = Common & Around & { type: "ring"; radius: string; color: string; width: string };
type HaloPart = Common & Around & { type: "halo"; radius: string; fill: string };
type Part = RowPart | SlotPart | IconPart | MarkPart | TextPart | InnerPart | RingPart | HaloPart;
type Property = { name: string; type: "BOOLEAN" | "TEXT" | "INSTANCE_SWAP"; value?: string | boolean };
type LibrarySet = {
  page: string; name: string; description: string; axes: When; start: Variant; across?: string[];
  /** Without a mode the component has the size of whatever it stands in. */
  mode?: { collection: string; axis: string };
  properties: Property[]; colorsBy: string[]; colors: Record<string, Colors>; frame: Box; parts: Part[];
};
/** What the product chose (tools/lib/setting.mjs). */
export type Settings = { anchor: number; difference: number; densities: string[]; tones: Record<string, string> };
export type Library = {
  format: string; version: number; release: string; settings: Settings; font: string;
  project?: { projectId: string; revision: number; build: string };
  collections: Record<string, { modes: string[]; hidden?: boolean; variables: Record<string, Wanted> }>;
  shadows: Record<string, Shadow[]>; icons: Record<string, string>; sets: LibrarySet[];
};
export type Outcome = {
  made: string[]; changes: string[]; same: number; unknown: string[];
  sets: { page: string; name: string; id: string; variants: number; right: number }[];
};
export type Step = (at: { name: string; done: number; of: number }) => Promise<void>;

/** What a node holds together with the variables behind it. */
type Frame = FrameNode | ComponentNode | SlotNode;
type Bound = VariableBindableNodeField | VariableBindableTextField;
type Painted = { name: string } & Pick<MinimalFillsMixin, "fills"> & Pick<MinimalStrokesMixin, "strokes">;
type References = Partial<Record<"visible" | "characters" | "mainComponent", string>>;
/** The variant at work, for its parts. */
type At = {
  at: Variant; colors: Colors; color: (place: string) => string | null; properties: Property[];
  link: (node: SceneNode | undefined, properties: References) => void;
};

/** What a run cannot do without. A look has no use for it, because it makes nothing. */
function there<T>(thing: T | null | undefined, what: string): T {
  if (!thing) throw new Error(`there is no ${what}`);
  return thing;
}

export async function applyLibrary(
  figma: PluginAPI, library: Library, { write = true, step = async () => {} }: { write?: boolean; step?: Step } = {},
): Promise<Outcome> {
  // Figma leaves hidden parts out by default, and a second run would not find the icons.
  figma.skipInvisibleInstanceChildren = false;
  const report: Outcome = { made: [], changes: [], same: 0, unknown: [], sets: [] };
  /** The component and the variant at work, for the report. */
  const place = { set: "", variant: "" };
  const here = (what: string) => [place.set, what.startsWith(place.variant) ? "" : place.variant, what].filter(Boolean).join(": ");
  /** True while something new is drawn. */
  let quiet = false;
  const quietly = async (work: () => unknown) => {
    const before = quiet;
    quiet = true;
    await work();
    quiet = before;
  };
  const news = new Set<unknown>();
  /** Makes what is missing and draws it. Without writing there is nothing to draw on. */
  const fresh = async <T>(what: string, make: () => T, draw: (made: T) => unknown = () => {}): Promise<T | undefined> => {
    if (!quiet) report.made.push(here(what));
    if (!write) return undefined;
    const made = make();
    news.add(made);
    await quietly(() => draw(made));
    return made;
  };
  /** Counts what is right already, and puts right what is not. */
  const keep = (same: boolean, where: string, fix: () => unknown) => {
    if (quiet) return same ? undefined : fix();
    if (same) return void report.same++;
    report.changes.push(here(where));
    return write ? fix() : undefined;
  };
  const equal = (a: unknown, b: unknown) => {
    if (!a || !b || typeof a !== "object" || typeof b !== "object") return a === b;
    const now = a as Record<string, unknown>;
    return Object.entries(b).every(([key, value]) => (typeof value === "number" ? Math.abs(Number(now[key] ?? 1) - value) < 1e-4 : now[key] === value));
  };
  const set = <T extends { name: string }, K extends keyof T & string>(node: T, key: K, value: T[K]) =>
    keep(equal(node[key], value), `${node.name}: ${key}`, () => { node[key] = value; });

  // -- variables ------------------------------------------------------------------------

  const collections = await figma.variables.getLocalVariableCollectionsAsync();
  const variables: Record<string, Variable> = {};
  for (const variable of await figma.variables.getLocalVariablesAsync()) {
    const collection = collections.find(({ id }) => id === variable.variableCollectionId);
    variables[`${collection?.name}:${variable.name}`] = variable;
  }
  const wanted: Record<string, Wanted> = {};
  for (const [name, collection] of Object.entries(library.collections)) {
    for (const [key, variable] of Object.entries(collection.variables)) wanted[`${name}:${key}`] = variable;
  }
  const typeOf = (value: Value): VariableResolvedDataType => {
    const first = wanted[value]?.values[0];
    if (first !== undefined) return typeOf(first);
    return typeof value === "number" ? "FLOAT" : value.startsWith("#") ? "COLOR" : "STRING";
  };
  const colorOf = (text: string): RGBA => {
    const [hex = "", alpha] = text.split("@");
    const part = (at: number) => parseInt(hex.slice(at, at + 2), 16) / 255;
    return { r: part(1), g: part(3), b: part(5), a: alpha ? Number(alpha) : 1 };
  };

  /** A value as a person reads it in the report. */
  const textOf = (value: VariableValue | undefined) => {
    if (typeof value !== "object") return String(value ?? "nothing");
    if ("type" in value && value.type === "VARIABLE_ALIAS") return Object.values(variables).find(({ id }) => id === value.id)?.name ?? "a variable of another file";
    if (!("r" in value)) return "another value";
    const hex = [value.r, value.g, value.b].map((part) => Math.round(part * 255).toString(16).padStart(2, "0")).join("");
    const alpha = "a" in value ? value.a : 1;
    return `#${hex}${alpha < 1 ? ` ${Math.round(alpha * 100)} %` : ""}`;
  };

  // All collections come first and then all variables, in the order in which a designer sees
  // them, because Figma cannot move them later. The values follow, when every variable that
  // another one points to is there.
  const modes: Record<string, { name: string; id: string | undefined; isNew: boolean }[]> = {};
  /** The modes of the file that the library does not have. */
  const kept: Record<string, { name: string; modeId: string }[]> = {};
  const newCollections = new Set<string>();
  for (const [name, { modes: names, hidden = false, variables: inside }] of Object.entries(library.collections)) {
    const old = collections.find((item) => item.name === name);
    let collection = old;
    if (!old) {
      newCollections.add(name);
      collection = await fresh(`collection ${name}, ${Object.keys(inside).length} variables`, () => figma.variables.createVariableCollection(name), async (made) => {
        const [first = "", ...others] = names;
        made.renameMode(there(made.modes[0], "mode").modeId, first);
        made.hiddenFromPublishing = hidden;
        for (const mode of others) made.addMode(mode);
      });
      if (!collection) continue;
      collections.push(collection);
    } else set(old, "hiddenFromPublishing", hidden);
    const list = [];
    for (const mode of names) {
      const id = collection?.modes.find((item) => item.name === mode)?.modeId;
      list.push({ name: mode, id: id ?? await fresh(`${name}: mode ${mode}`, () => there(collection, name).addMode(mode)), isNew: !id });
    }
    modes[name] = list;
    // A density that the product no longer has. Frames may still use it, so it stays with its numbers.
    kept[name] = (old?.modes ?? []).filter((mode) => !names.includes(mode.name));
    for (const mode of kept[name] ?? []) report.unknown.push(`${name}: mode ${mode.name}`);
  }
  const newVariables = new Set<string>();
  for (const key of Object.keys(wanted)) {
    if (variables[key]) continue;
    newVariables.add(key);
    const [name = ""] = key.split(":");
    const make = () => figma.variables.createVariable(key.slice(name.length + 1), there(collections.find((item) => item.name === name), name), typeOf(key));
    const made = !newCollections.has(name) ? await fresh(key, make) : write ? make() : undefined;
    if (made) variables[key] = made;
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
    const inFigma = (value: Value): VariableValue => (typeof value === "number" ? value
      : wanted[value] ? { type: "VARIABLE_ALIAS", id: variables[value]?.id ?? "" }
        : typeOf(value) === "COLOR" ? colorOf(value) : value);
    const collection = key.slice(0, key.indexOf(":"));
    const inModes = modes[collection] ?? [];
    const putValues = (isNew: boolean) => inModes.forEach((mode, i) => {
      const value = values[i];
      if (mode.isNew !== isNew || value === undefined) return;
      const next = inFigma(value);
      const now = variable.valuesByMode[mode.id ?? ""];
      const right = equal(now, next);
      const to = right ? "" : wanted[value] ? String(value).split(":").pop() : textOf(next);
      const of = inModes.length > 1 ? ` in ${mode.name}` : "";
      keep(right, right ? "" : `${key}${of}: ${textOf(now)} → ${to}`, () => variable.setValueForMode(there(mode.id, mode.name), next));
    });
    if (newVariables.has(key)) await quietly(() => { put(); putValues(false); });
    else {
      put();
      putValues(false);
    }
    // Every value of a new mode is new, and the report has the mode.
    if (write) await quietly(() => putValues(true));
    // A frame may still use a mode that stays, so a new variable has a value there too.
    const [first] = values;
    if (write && newVariables.has(key) && first !== undefined) for (const { modeId } of kept[collection] ?? []) variable.setValueForMode(modeId, inFigma(first));
  }
  for (const key of Object.keys(variables)) if (!wanted[key]) report.unknown.push(key);

  // -- shadows --------------------------------------------------------------------------

  const styles: Record<string, EffectStyle> = {};
  for (const style of await figma.getLocalEffectStylesAsync()) styles[style.name] = style;
  for (const [name, layers] of Object.entries(library.shadows)) {
    // CSS paints its first shadow on top and Figma its last one. CSS does not paint a shadow
    // under the element itself.
    const next = [...layers].reverse();
    const now = (style: EffectStyle) => style.effects.map((effect) => (effect.type !== "DROP_SHADOW" ? effect.type
      : [effect.boundVariables?.color?.id, effect.offset.x, effect.offset.y, effect.radius, effect.spread, effect.showShadowBehindNode].join())).join("|");
    const right = next.map(({ color, x = 0, y, blur, spread }) => [variables[color]?.id, x, y, blur, spread, false].join()).join("|");
    const put = (style: EffectStyle) => keep(now(style) === right, `shadow ${name}`, () => {
      style.effects = next.map(({ color, x = 0, y, blur, spread }) => ({
        ...figma.variables.setBoundVariableForEffect({
          type: "DROP_SHADOW", visible: true, blendMode: "NORMAL", color: { r: 0, g: 0, b: 0, a: 1 },
          offset: { x, y }, radius: blur, spread, showShadowBehindNode: false,
        }, "color", there(variables[color], color)),
        // Figma sets the spread to 0 when it binds the colour.
        spread,
      } as DropShadowEffect));
    });
    const old = styles[name];
    if (old) put(old);
    else {
      const made = await fresh(`shadow ${name}`, () => {
        const style = figma.createEffectStyle();
        style.name = name;
        return style;
      }, put);
      if (made) styles[name] = made;
    }
  }

  // -- one node -------------------------------------------------------------------------

  const points = (alias: VariableAlias | undefined, name: string) => Boolean(alias) && alias?.id === variables[name]?.id;
  const bind = (node: Frame | TextNode | RectangleNode | InstanceNode, key: Bound, name: string) => {
    if (!wanted[name]) throw new Error(`${node.name}: there is no variable ${name}`);
    const bound = node.boundVariables;
    // Figma keeps a border as four sides, and the size of a text as a list of runs.
    const found = bound?.[key] ?? (key === "strokeWeight" ? bound?.strokeTopWeight : undefined);
    const now = Array.isArray(found) ? found[0] : found;
    keep(points(now, name), `${node.name}: ${key}`, () => {
      const variable = there(variables[name], name);
      // Only a text has the second list of fields, and Figma's types keep the two apart.
      if (node.type === "TEXT") node.setBoundVariable(key as VariableBindableTextField, variable);
      else node.setBoundVariable(key, variable);
    });
  };
  const paint = (node: Painted, key: "fills" | "strokes", name?: string | null) => {
    const now = node[key];
    // A text may have a colour for each letter, and then there is no list.
    const [first, ...more] = typeof now === "symbol" ? [] : now;
    const right = name ? first?.type === "SOLID" && points(first.boundVariables?.color, name) && !more.length : typeof now !== "symbol" && !first;
    keep(right, `${node.name}: ${key}`, () => {
      const next: Paint[] = name
        ? [figma.variables.setBoundVariableForPaint({ type: "SOLID", color: { r: 0, g: 0, b: 0 } }, "color", there(variables[name], name))] : [];
      node[key] = next;
    });
  };
  const corners = (node: Frame | RectangleNode, name: string) => {
    for (const corner of ["topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius"] as const) bind(node, corner, name);
  };
  /** A row or a column of parts. A side without a size is as long as what is inside. */
  const ENDS = { start: "MIN", center: "CENTER", end: "MAX" } as const;
  const box = async (node: Frame, look: Box, color: (place: string) => string | null = () => null) => {
    const column = look.direction === "column";
    set(node, "layoutMode", column ? "VERTICAL" : "HORIZONTAL");
    set(node, "primaryAxisAlignItems", ENDS[look.align ?? "start"]);
    set(node, "counterAxisAlignItems", ENDS[look.across ?? (column ? "start" : "center")]);
    // Figma draws the spread of a shadow only around a frame that clips what is inside.
    set(node, "clipsContent", look.clip ?? false);
    for (const [key, side, size] of [["layoutSizingHorizontal", "width", look.width], ["layoutSizingVertical", "height", look.height]] as const) {
      // Figma says that a hidden slot is fixed where it fills, and an older field still says so.
      if (size === "fill" && node.type === "SLOT" && !node.visible) set(node, "layoutAlign", "STRETCH");
      else set(node, key, size === undefined ? "HUG" : size === "fill" ? "FILL" : "FIXED");
      if (typeof size === "number") {
        keep(node[side] === size, `${node.name}: ${side}`, () => (side === "width" ? node.resize(size, node.height) : node.resize(node.width, size)));
      } else if (size && size !== "fill") bind(node, side, size);
    }
    if (look.padding) for (const key of ["paddingLeft", "paddingRight"] as const) bind(node, key, look.padding);
    if (look.top) bind(node, "paddingTop", look.top);
    if (look.bottom) bind(node, "paddingBottom", look.bottom);
    if (look.gap) bind(node, "itemSpacing", look.gap);
    if (look.radius) corners(node, look.radius);
    paint(node, "fills", look.fill && color(look.fill));
    if (look.border) {
      // Most borders are drawn over the inside and take no place, as in the styles.
      set(node, "strokesIncludedInLayout", look.takesBorder ?? false);
      set(node, "strokeAlign", "INSIDE");
      paint(node, "strokes", color(look.border));
      if (look.borderAt) {
        const own = look.borderAt === "top" ? "strokeTopWeight" : "strokeBottomWeight";
        for (const side of ["strokeTopWeight", "strokeRightWeight", "strokeBottomWeight", "strokeLeftWeight"] as const) if (side !== own) set(node, side, 0);
        bind(node, own, "border:width/normal");
      } else if (color(look.border)) bind(node, "strokeWeight", look.borderWidth ?? "border:width/normal");
    }
    if (look.shadow) {
      const name = color(look.shadow);
      await keep(node.effectStyleId === (name ? styles[name]?.id : ""), `${node.name}: shadow`, () =>
        node.setEffectStyleIdAsync(name ? there(styles[name], `shadow ${name}`).id : ""));
    }
  };
  /** Figma gives and keeps a wrong size for a text that is hidden, so it is shown for that time. */
  const shown = (node: TextNode, work: () => void) => {
    const { visible, ...rest } = node.componentPropertyReferences ?? {};
    if (!node.visible && !visible) set(node, "visible", true);
    if (node.visible || !write) return void work();
    node.componentPropertyReferences = rest;
    node.visible = true;
    work();
    node.componentPropertyReferences = { ...rest, visible };
  };
  /** Draws the child with this name, made and put in its place where it is missing. */
  const child = async <T extends SceneNode>(parent: Frame, name: string, at: number, make: () => T, draw: (node: T) => unknown): Promise<T | undefined> => {
    // The name says what it is, because only this code draws in the library.
    const found = parent.children.find((node) => node.name === name) as T | undefined;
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
  const pages = new Map<string, PageNode | undefined>();
  const pageOf = async (name: string) => {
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
  const icons = () => (iconPage?.children ?? []).filter((node): node is ComponentNode => node.type === "COMPONENT");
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
      there(iconPage, "page Icon").appendChild(icon);
      icon.x = right;
    });
  }
  const iconNamed = (name: string) => {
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

  const swap = async (instance: InstanceNode, main: ComponentNode | undefined) => {
    const now = await instance.getMainComponentAsync();
    const right = Boolean(main) && now?.id === main?.id;
    keep(right, `${instance.name}: main component`, () => instance.swapComponent(there(main, instance.name)));
    return right;
  };
  /** An icon that fills the square around it. */
  const iconIn = (square: Frame, main: ComponentNode | undefined, ink: string | null, chosen = false) => child(square, "icon", 0, () => there(main, "icon").createInstance(), async (icon) => {
    // Which icon stands in a slot is the choice of a designer, and a mark is not.
    const right = chosen || await swap(icon, main);
    set(icon, "layoutSizingHorizontal", "FILL");
    set(icon, "layoutSizingVertical", "FILL");
    // Another icon comes with its own colour, and the report has the icon already.
    const [shape] = icon.children;
    if (!shape || !("fills" in shape && "strokes" in shape)) return;
    if (right) paint(shape, "fills", ink);
    else if (write) await quietly(() => paint(shape, "fills", ink));
  });

  // How each part is drawn, one function for each kind.

  const drawRow = (parent: Frame, at: number, part: RowPart, it: At) => child(parent, part.name, at, frame, async (node) => {
    await box(node, part, it.color);
    await drawParts(node, part.parts, it);
  });

  /** Figma makes a slot only inside a component, and its name is the name of the property. */
  const drawSlot = (parent: Frame, at: number, part: SlotPart, it: At) => child(parent, part.name, at, () => {
    if (parent.type !== "COMPONENT") throw new Error(`${parent.name}: ${part.name} has to stand in the component itself`);
    const slot = parent.createSlot();
    slot.fills = [];
    // An empty slot keeps this height until something stands in it, and Figma gives it 100.
    slot.resize(100, 40);
    return slot;
  }, async (node) => {
    await box(node, part, it.color);
    await drawParts(node, part.parts, it);
  });

  const drawIcon = (parent: Frame, at: number, part: IconPart, { color, link }: At) => child(parent, part.name, at, frame, async (node) => {
    await box(node, { width: part.width, height: part.size, align: part.align });
    await child(node, "icon size", 0, frame, async (square) => {
      await box(square, { width: part.size, height: part.size, across: "start" });
      const icon = await iconIn(square, part.icon ? iconNamed(part.icon) : firstIcon, color(part.color), !part.icon);
      if (part.property) link(icon, { mainComponent: part.property });
    });
  });

  /** A sign on a disc. The disc may be larger than its place, and then it hangs out on every side. */
  const drawMark = (parent: Frame, at: number, part: MarkPart, { color }: At) => child(parent, part.name, at, frame, async (node) => {
    await box(node, { width: part.size, height: part.size, align: "center" });
    await child(node, "back", 0, frame, async (disc) => {
      await box(disc, { width: part.disc, height: part.disc, align: "center", radius: "radius:round", fill: part.fill }, color);
      await child(disc, "icon size", 0, frame, async (square) => {
        await box(square, { width: part.size, height: part.size, across: "start" });
        await iconIn(square, iconNamed(color(part.icon) ?? ""), color(part.color));
      });
    });
  });

  const drawText = (parent: Frame, at: number, part: TextPart, { color, link, properties }: At) => child(parent, part.name, at, () => {
    const text = figma.createText();
    text.fontName = { family: library.font, style: "Regular" };
    text.characters = part.text ?? String(properties.find(({ name }) => name === part.property)?.value ?? "");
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
  });

  const setNamed = (page: PageNode | undefined, name: string) =>
    page?.children.find((node): node is ComponentSetNode => node.type === "COMPONENT_SET" && node.name === name);
  /** Another component of the library, with its own properties open to a designer. */
  const drawInner = async (parent: Frame, at: number, part: InnerPart, it: At) => {
    const whole = setNamed(await pageOf(part.page), part.set);
    const more = it.colors[part.variant];
    const wants = [...part.axes.map((axis) => [axis, it.at[axis]] as const), ...Object.entries(typeof more === "object" && more ? more : {})];
    const main = whole?.children.find((node): node is ComponentNode =>
      node.type === "COMPONENT" && wants.every(([axis, value]) => node.variantProperties?.[axis] === value));
    if (!main && write) throw new Error(`${parent.name}: there is no ${part.set} with ${wants.map((pair) => pair.join("=")).join(", ")}`);
    return child(parent, part.name, at, () => there(main, part.set).createInstance(), async (inner) => {
      await swap(inner, main);
      for (const [key, side, size] of [["layoutSizingHorizontal", "width", part.width], ["layoutSizingVertical", "height", part.height]] as const) {
        const own = size !== undefined && size !== "fill";
        // The height of an inner component is its own, unless this one gives it another.
        if (own || side === "width") set(inner, key, own ? "FIXED" : size ? "FILL" : "HUG");
        if (own) bind(inner, side, size);
      }
      // What stands in a slot is open to a designer without that.
      if (parent.type !== "SLOT") set(inner, "isExposedInstance", !part.closed);
      const wanted = [...Object.entries(part.texts ?? {}), ...Object.entries(part.icons ?? {}).map(([name, icon]) => [name, iconNamed(icon)?.id ?? ""] as const)];
      for (const [name, value] of wanted) {
        const key = Object.keys(inner.componentProperties).find((id) => id.split("#")[0] === name);
        const now = key && inner.componentProperties[key]?.value;
        keep(now === value, `${inner.name}: ${name}`, () => inner.setProperties({ [there(key, `property ${name} of ${part.set}`)]: value }));
      }
    });
  };

  /** Puts a shape around the whole component. It takes no place in the row, and follows the size. */
  const around = (node: RectangleNode, parent: Frame, { offset, share }: Around) => {
    const [x, y] = share === undefined ? [offset, offset] : [parent.width * share, parent.height * share];
    const at = (now: number, right: number) => Math.abs(now - right) < 0.01;
    keep(node.layoutPositioning === "ABSOLUTE" && at(node.x, -x) && at(node.y, -y), `${node.name}: place`, () => {
      node.layoutPositioning = "ABSOLUTE";
      node.x = -x;
      node.y = -y;
      node.resize(parent.width + 2 * x, parent.height + 2 * y);
      const side = share === undefined ? "STRETCH" : "SCALE";
      node.constraints = { horizontal: side, vertical: side };
    });
  };
  const shape = () => {
    const node = figma.createRectangle();
    node.fills = [];
    node.strokeAlign = "OUTSIDE";
    return node;
  };
  const drawRing = (parent: Frame, at: number, part: RingPart) => child(parent, part.name, at, shape, (ring) => {
    around(ring, parent, part);
    paint(ring, "strokes", part.color);
    bind(ring, "strokeWeight", part.width);
    corners(ring, part.radius);
  });
  const drawHalo = (parent: Frame, at: number, part: HaloPart, { color }: At) => child(parent, part.name, at, shape, (halo) => {
    around(halo, parent, part);
    paint(halo, "fills", color(part.fill));
    corners(halo, part.radius);
  });

  const drawPart = (parent: Frame, at: number, part: Part, it: At): Promise<SceneNode | undefined> => {
    switch (part.type) {
      case "row": return drawRow(parent, at, part, it);
      case "slot": return drawSlot(parent, at, part, it);
      case "icon": return drawIcon(parent, at, part, it);
      case "mark": return drawMark(parent, at, part, it);
      case "text": return drawText(parent, at, part, it);
      case "component": return drawInner(parent, at, part, it);
      case "ring": return drawRing(parent, at, part);
      case "halo": return drawHalo(parent, at, part, it);
    }
  };
  const fits = (when: When, at: Variant) => Object.entries(when).every(([axis, values]) => values.includes(at[axis] ?? ""));
  /** Draws the parts one after another. A text without a colour in this variant is not there. */
  const drawParts = async (parent: Frame, parts: Part[], it: At) => {
    let at = 0;
    for (const part of parts) {
      if (part.onlyIn && !fits(part.onlyIn, it.at)) continue;
      if (part.type === "text" && !it.color(part.color)) continue;
      const node = await drawPart(parent, at++, part, it);
      const always = !part.shownBy || (part.alwaysIn && fits(part.alwaysIn, it.at));
      it.link(node, always ? {} : { visible: part.shownBy });
    }
  };

  const mix = (axes: string[], valuesOf: (axis: string) => string[]) => {
    let list: Variant[] = [{}];
    for (const axis of axes) {
      const longer: Variant[] = [];
      for (const one of list) for (const value of valuesOf(axis)) longer.push({ ...one, [axis]: value });
      list = longer;
    }
    return list;
  };
  const colorsOf = (made: LibrarySet, one: Variant) => made.colors[made.colorsBy.map((axis) => one[axis]).join("/")];
  // A combination without colours does not exist, such as a disabled field with an error.
  const variantsOf = (made: LibrarySet) => mix(Object.keys(made.axes), (axis) => made.axes[axis] ?? []).filter((one) => colorsOf(made, one));
  const count = { done: 0, of: library.sets.reduce((sum, made) => sum + variantsOf(made).length, 0) };

  /** `found` is the set in the file, if there is one. */
  const drawSet = async (made: LibrarySet, page: PageNode, found?: ComponentSetNode) => {
    const names = Object.keys(made.axes);
    const nameOf = (one: Variant) => names.map((axis) => `${axis}=${one[axis]}`).join(", ");
    const old = new Map<string, ComponentNode>();
    for (const node of found?.children ?? []) if (node.type === "COMPONENT") old.set(node.name, node);
    const variants = new Map<string, ComponentNode>();
    const links = new Map<SceneNode, { variant: string; properties: References }>();
    const link: At["link"] = (node, properties) => {
      if (node) links.set(node, { variant: place.variant, properties: { ...links.get(node)?.properties, ...properties } });
    };

    for (const one of variantsOf(made)) {
      const name = nameOf(one);
      place.variant = name;
      count.done++;
      await step({ name: made.name, ...count });
      const colors = colorsOf(made, one) ?? {};
      const color = (key: string) => {
        const value = colors[key];
        return typeof value === "string" ? value : null;
      };
      const draw = async (variant: ComponentNode) => {
        if (made.mode) {
          const { collection: name, axis } = made.mode;
          const collection = collections.find((item) => item.name === name);
          const mode = modes[name]?.find((item) => item.name === one[axis])?.id;
          keep(Boolean(collection && mode) && variant.explicitVariableModes[collection?.id ?? ""] === mode, `${variant.name}: size`, () =>
            variant.setExplicitVariableModeForCollection(there(collection, name), there(mode, `mode ${one[axis]}`)));
        }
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

    const ids: Record<string, string | undefined> = {};
    const newIds = new Set<string>();
    for (const { name, type, value = "" } of made.properties) {
      const slot = type === "INSTANCE_SWAP";
      const id = Object.keys(whole.componentPropertyDefinitions).find((key) => key.split("#")[0] === name);
      if (!id) newIds.add(name);
      ids[name] = id ?? await fresh(name, () => whole.addComponentProperty(name, type, slot ? there(firstIcon, "icon").id : value,
        slot ? { preferredValues: icons().map(({ key }) => ({ type: "COMPONENT" as const, key })) } : undefined));
      // The icon that a slot starts with is the choice of whoever keeps the file.
      if (!id || slot) continue;
      keep(whole.componentPropertyDefinitions[id]?.defaultValue === value, name, () => { ids[name] = whole.editComponentProperty(id, { defaultValue: value }); });
    }
    for (const [node, { variant, properties }] of links) {
      place.variant = variant;
      const next: Record<string, string | undefined> = {};
      for (const [key, name] of Object.entries(properties)) next[key] = ids[name];
      const now: Record<string, string | undefined> = { ...node.componentPropertyReferences };
      // A slot points to its own property, which Figma made together with it.
      const { slotContentId } = now;
      if (slotContentId) next.slotContentId = slotContentId;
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
    const first = (axis: string) => [...(made.axes[axis] ?? [])].sort((a, b) => Number(b === made.start[axis]) - Number(a === made.start[axis]));
    const across = made.across ?? names.slice(-1);
    const lines = mix(names.filter((axis) => !across.includes(axis)), first);
    const nodeAt = (line: Variant, column: Variant) => variants.get(nameOf({ ...line, ...column }));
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
    const found = setNamed(page, made.name);
    if (!page || !found) {
      await fresh(`component ${made.name}, ${variantsOf(made).length} variants`, () => made.name, () => drawSet(made, there(page, `page ${made.page}`)));
      continue;
    }
    place.set = made.name;
    await drawSet(made, page, found);
    place.set = "";
  }
  return report;
}
