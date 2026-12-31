export function installDomShim() {
  class Node {
    constructor() {
      this.childNodes = [];
      this.parentNode = null;
    }
    appendChild(child) {
      if (!child) return child;
      child.parentNode = this;
      this.childNodes.push(child);
      return child;
    }
  }

  class Text extends Node {
    constructor(value) {
      super();
      this.nodeType = 3;
      this.textContent = String(value);
    }
  }

  class El extends Node {
    constructor(tag) {
      super();
      this.nodeType = 1;
      this.tagName = String(tag).toUpperCase();
      this.attrs = {};
      this.className = "";
      this._text = "";
      this.open = false;
      this.checked = false;
      this.listeners = {};
    }
    get textContent() {
      if (this.childNodes.length) {
        return this.childNodes.map((c) => c.textContent || "").join("");
      }
      return this._text;
    }
    set textContent(value) {
      this.childNodes = [];
      this._text = String(value);
    }
    get lastChild() {
      return this.childNodes[this.childNodes.length - 1] || null;
    }
    setAttribute(name, value) {
      this.attrs[name] = String(value);
      if (name === "class") this.className = String(value);
    }
    getAttribute(name) {
      return this.attrs[name];
    }
    addEventListener(type, fn) {
      this.listeners[type] = this.listeners[type] || [];
      this.listeners[type].push(fn);
    }
  }

  const body = new El("body");
  globalThis.document = {
    body,
    createElement: (tag) => new El(tag),
    createTextNode: (value) => new Text(value),
  };
  replaceNavigator({});
  return { El, Text, body };
}

export function texts(node) {
  return (node.textContent || "").replace(/\s+/g, " ").trim();
}

export function findByTag(root, tag) {
  const want = String(tag).toUpperCase();
  const out = [];
  const walk = (n) => {
    if (!n || n.nodeType !== 1) return;
    if (n.tagName === want) out.push(n);
    (n.childNodes || []).forEach(walk);
  };
  walk(root);
  return out;
}

function replaceNavigator(value) {
  try { defineNavigator(value); } catch (err) { ignoreNavigatorLock(err); }
}

function defineNavigator(value) {
  Object.defineProperty(globalThis, "navigator", {
    value,
    configurable: true,
    writable: true,
  });
}

function ignoreNavigatorLock(err) {
  return err;
}
