// A small stand-in for the Plugin API: it keeps what it is given, and refuses what Figma
// refuses as far as the drawing depends on it. It has no layout, so how a file looks is
// checked in Figma itself.
//
// The tests use it, and so does the page that shows the panel of the plugin in a browser.
// So nothing here belongs to Node.

const check = (right, message) => {
  if (!right) throw new Error(message);
};

export function fakeFigma() {
  let last = 0;
  const id = () => `1:${++last}`;
  const collections = [];
  const variables = [];
  const styles = [];

  const instances = [];
  const data = () => ({
    data: {},
    getPluginData(key) { return this.data[key] ?? ""; },
    setPluginData(key, text) { this.data[key] = text; },
  });
  class Node {
    constructor(type) {
      Object.assign(this, data(), {
        id: id(), type, name: type, children: [], parent: null, x: 0, y: 0, width: 100, height: 40, fills: [], strokes: [],
        boundVariables: {}, explicitVariableModes: {}, effectStyleId: "", descriptionMarkdown: "",
        layoutMode: "NONE", layoutPositioning: "AUTO", clipsContent: true, visible: true, sizing: {},
      });
    }
    get key() { return this.publishedKey ?? this.id; }
    // A part of a set takes its switch from the property, so it is hidden where the property is off.
    get componentPropertyReferences() { return this.references; }
    set componentPropertyReferences(references) {
      check(this.type !== "SLOT" || references?.slotContentId, `${this.name}: a slot keeps its own property`);
      this.references = references;
      if (!references?.visible) return;
      let set = this;
      while (set.parent && set.type !== "COMPONENT_SET") set = set.parent;
      this.visible = set.definitions[references.visible].defaultValue;
    }
    get isExposedInstance() { return this.exposed ?? false; }
    set isExposedInstance(exposed) {
      check(this.parent.type !== "SLOT", `${this.name}: Cannot expose instances within slots`);
      this.exposed = exposed;
    }
    get layoutSizingHorizontal() { return this.sizeOf("horizontal"); }
    set layoutSizingHorizontal(value) { this.setSize("horizontal", value); }
    get layoutSizingVertical() { return this.sizeOf("vertical"); }
    set layoutSizingVertical(value) { this.setSize("vertical", value); }
    sizeOf(side) {
      this.checkShown();
      if (this.type === "SLOT" && !this.visible && this.sizing[side] === "FILL") return "FIXED";
      return this.sizing[side] ?? "FIXED";
    }
    setSize(side, value) {
      this.checkShown();
      const within = (node) => Boolean(node) && node.layoutMode !== "NONE" && node.type !== "PAGE";
      if (value === "FILL") check(within(this.parent), `${this.name}: only a part of a row or a column can fill it`);
      if (value === "HUG") check(within(this) || (this.type === "TEXT" && within(this.parent)), `${this.name}: nothing to hug`);
      this.sizing[side] = value;
      if (value === "FILL" && this.parent.layoutMode === "VERTICAL" && side === "horizontal") this.layoutAlign = "STRETCH";
    }
    checkShown() { check(this.type !== "TEXT" || this.visible, `${this.name}: Figma gives a wrong size of a hidden text`); }
    get variantProperties() { return Object.fromEntries(this.name.split(", ").map((pair) => pair.split("="))); }
    insertChild(at, node) {
      if (node.parent) node.parent.children.splice(node.parent.children.indexOf(node), 1);
      this.children.splice(at, 0, node);
      node.parent = this;
    }
    appendChild(node) { this.insertChild(this.children.length, node); }
    resize(width, height) { Object.assign(this, { width, height, sizing: {} }); }
    resizeWithoutConstraints(width, height) { this.resize(width, height); }
    async loadAsync() {}
    setBoundVariable(key, variable) {
      const alias = { type: "VARIABLE_ALIAS", id: variable.id };
      if (key === "strokeWeight") for (const side of ["Top", "Right", "Bottom", "Left"]) this.boundVariables[`stroke${side}Weight`] = alias;
      else this.boundVariables[key] = this.type === "TEXT" ? [alias] : alias;
    }
    clearExplicitVariableModeForCollection(collection) { delete this.explicitVariableModes[collection.id ?? collection]; }
    setExplicitVariableModeForCollection(collection, mode) { this.explicitVariableModes[collection.id] = mode; }
    async setEffectStyleIdAsync(style) { this.effectStyleId = style; }
    createInstance() {
      check(this.type === "COMPONENT", `${this.name}: only a component has instances`);
      const instance = new Node("INSTANCE");
      instances.push(instance);
      instance.swapComponent(this);
      return instance;
    }
    swapComponent(main) {
      this.isMask = false;
      this.main = main;
      this.children = [];
      for (const { name, fills } of main.children) this.appendChild(Object.assign(new Node("VECTOR"), { name, fills }));
    }
    async getMainComponentAsync() { return this.main; }
    /** The texts and switches of an instance: what its set starts with, and what was changed here. */
    get componentProperties() {
      const { definitions = {} } = this.main.parent ?? {};
      return Object.fromEntries(Object.entries(definitions).map(([key, { type, defaultValue }]) => [key, { type, value: this.changed?.[key] ?? defaultValue }]));
    }
    setProperties(properties) {
      for (const key of Object.keys(properties)) check(key in this.componentProperties, `${this.name}: there is no property ${key}`);
      this.changed = { ...this.changed, ...properties };
    }
    createSlot() {
      check(this.type === "COMPONENT", `${this.name}: only a component has slots`);
      const slot = Object.assign(new Node("SLOT"), { name: "Slot", layoutMode: "HORIZONTAL", references: { slotContentId: `Slot#${id()}` } });
      this.appendChild(slot);
      return slot;
    }
    get componentPropertyDefinitions() { return this.definitions; }
    addComponentProperty(name, type, defaultValue) {
      const key = `${name}#${id()}`;
      this.definitions[key] = { type, defaultValue };
      return key;
    }
    editComponentProperty(key, change) {
      if (change.name) {
        const renamed = change.name + key.slice(key.lastIndexOf("#"));
        this.definitions[renamed] = this.definitions[key];
        delete this.definitions[key];
        for (const instance of instances) if (instance.changed && key in instance.changed) {
          instance.changed[renamed] = instance.changed[key];
          delete instance.changed[key];
        }
        const update = node => {
          for (const [field, ref] of Object.entries(node.references ?? {})) if (ref === key) node.references[field] = renamed;
          node.children.forEach(update);
        };
        update(this);
        return renamed;
      }
      Object.assign(this.definitions[key], change);
      return key;
    }
  }

  const page = (name) => Object.assign(new Node("PAGE"), { name });
  const document = Object.assign(new Node("DOCUMENT"), {
    setRelaunchData(data) { this.relaunch = data; },
  });
  document.appendChild(page("Icon"));
  const [current] = document.children;
  const make = (type) => () => {
    const node = new Node(type);
    current.appendChild(node);
    return node;
  };
  const bound = (target, field, variable) => ({ ...target, boundVariables: { [field]: { type: "VARIABLE_ALIAS", id: variable.id } } });

  return {
    root: document,
    variables: {
      getLocalVariableCollectionsAsync: async () => [...collections],
      getLocalVariablesAsync: async () => [...variables],
      createVariableCollection(name) {
        const collection = { ...data(),
          id: id(), name, hiddenFromPublishing: false, modes: [{ modeId: id(), name: "Mode 1" }],
          renameMode(modeId, to) { this.modes.find((mode) => mode.modeId === modeId).name = to; },
          addMode(to) { return this.modes[this.modes.push({ modeId: id(), name: to }) - 1].modeId; },
        };
        collection.key = collection.id;
        collections.push(collection);
        return collection;
      },
      createVariable(name, collection, resolvedType) {
        check(!variables.some((other) => other.variableCollectionId === collection.id && other.name === name), `${name} is there twice`);
        const variable = { ...data(),
          id: id(), name, resolvedType, variableCollectionId: collection.id, scopes: ["ALL_SCOPES"], codeSyntax: {}, description: "", valuesByMode: {},
          setVariableCodeSyntax(platform, text) { this.codeSyntax[platform] = text; },
          removeVariableCodeSyntax(platform) { delete this.codeSyntax[platform]; },
          setValueForMode(mode, value) {
            const type = value?.type === "VARIABLE_ALIAS" ? variables.find((other) => other.id === value.id).resolvedType
              : typeof value === "number" ? "FLOAT" : typeof value === "string" ? "STRING" : "COLOR";
            check(type === resolvedType, `${name} takes ${resolvedType}`);
            this.valuesByMode[mode] = value;
          },
        };
        variable.key = variable.id;
        variables.push(variable);
        return variable;
      },
      setBoundVariableForPaint: bound,
      // Figma loses the spread of the shadow here.
      setBoundVariableForEffect: (effect, field, variable) => ({ ...bound(effect, field, variable), spread: 0 }),
    },
    getLocalEffectStylesAsync: async () => [...styles],
    createEffectStyle() {
      const style = { ...data(), id: `S:${id()}`, name: "Effect", effects: [] };
      style.type = "EFFECT";
      style.key = style.id;
      styles.push(style);
      return style;
    },
    createPage() {
      const node = page("Page");
      document.appendChild(node);
      return node;
    },
    createFrame: make("FRAME"),
    createComponent: make("COMPONENT"),
    createText: make("TEXT"),
    createRectangle: make("RECTANGLE"),
    createNodeFromSvg: make("FRAME"),
    flatten([node], parent) {
      node.parent.children.splice(node.parent.children.indexOf(node), 1);
      const shape = new Node("VECTOR");
      // Flatten preserves canvas coordinates even when the new parent has moved.
      shape.resize(24, 24);
      shape.x = node.x - parent.x;
      shape.y = node.y - parent.y;
      parent.appendChild(shape);
      return shape;
    },
    combineAsVariants(nodes, parent) {
      check(nodes.length, "there is nothing to combine");
      const set = Object.assign(new Node("COMPONENT_SET"), { definitions: {} });
      for (const node of [...nodes]) set.appendChild(node);
      parent.appendChild(set);
      return set;
    },
    /** For a test only: a variable or a shadow that somebody deleted. */
    lose(name) {
      for (const list of [variables, styles]) {
        const i = list.findIndex((item) => item.name === name);
        if (i >= 0) list.splice(i, 1);
      }
    },
    // What only a plugin needs.
    pluginId: "stylos",
    versions: [],
    async saveVersionHistoryAsync(title) { this.versions.push(title); },
    commitUndo() {},
    listAvailableFontsAsync: async () => [{ fontName: { family: "Georama", style: "Regular" } }],
    loadFontAsync: async () => {},
  };
}
