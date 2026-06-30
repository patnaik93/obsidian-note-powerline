"use strict";

const { Plugin, PluginSettingTab, Setting, MarkdownView } = require("obsidian");

const MODE_COLORS = {
  NORMAL: "#98c379",
  INSERT: "#61afef",
  VISUAL: "#c678dd",
  REPLACE: "#e06c75",
  CUA: "#5c6370",
};

const DEFAULT_SETTINGS = {
  showMode: false, // vim mode badge — off by default (only useful with Vim key bindings)
  showTitle: true,
  showWordCount: true,
  showViewButtons: true,
  position: "bottom", // "bottom" | "top"
};

class NotePowerlinePlugin extends Plugin {
  async onload() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
    this.injectStyles();
    this.addSettingTab(new PowerlineSettingTab(this.app, this));

    const refresh = () => this.refreshAll();
    this.registerEvent(this.app.workspace.on("layout-change", refresh));
    this.registerEvent(this.app.workspace.on("active-leaf-change", refresh));
    this.registerEvent(this.app.workspace.on("file-open", refresh));
    this.registerEvent(
      this.app.workspace.on("editor-change", (_editor, info) => {
        const view = info instanceof MarkdownView
          ? info
          : this.app.workspace.getActiveViewOfType(MarkdownView);
        if (view) this.updateBar(view);
      })
    );

    // Vim mode + view-mode react to keys/clicks; cheap DOM reads, so update live.
    const updateActive = () => {
      const view = this.app.workspace.getActiveViewOfType(MarkdownView);
      if (view) this.updateBar(view);
    };
    this.registerDomEvent(document, "keyup", updateActive);
    this.registerDomEvent(document, "mouseup", updateActive);

    this.app.workspace.onLayoutReady(refresh);
  }

  onunload() {
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      leaf.view?.containerEl?.querySelector(":scope > .np-bar")?.remove();
    }
    this.styleEl?.remove();
  }

  injectStyles() {
    this.styleEl = document.createElement("style");
    this.styleEl.textContent = `
      .np-bar { display:flex; align-items:stretch; width:100%; height:24px;
        font-size:12px; font-family:var(--font-monospace, monospace);
        background:var(--background-secondary); flex:0 0 auto; overflow:hidden;
        border-top:1px solid var(--background-modifier-border); }
      .np-bar.np-top { order:-1; border-top:none;
        border-bottom:1px solid var(--background-modifier-border); }
      .np-seg { display:flex; align-items:center; padding:0 10px; white-space:nowrap; }
      .np-mode { font-weight:700; color:#1e1e1e; }
      .np-title { color:var(--text-muted); flex:1 1 auto; min-width:0;
        overflow:hidden; text-overflow:ellipsis; }
      .np-stats { color:var(--text-muted); }
      .np-btn { cursor:pointer; color:var(--text-muted); }
      .np-btn:hover { color:var(--text-normal); background:var(--background-modifier-hover); }
      .np-btn.np-active { color:var(--text-accent); font-weight:600; }
    `;
    document.head.appendChild(this.styleEl);
  }

  vimEnabled() {
    try {
      return !!this.app.vault.getConfig("vimMode");
    } catch (e) {
      return false;
    }
  }

  refreshAll() {
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      if (leaf.view instanceof MarkdownView) this.ensureBar(leaf.view);
    }
  }

  ensureBar(view) {
    let bar = view.containerEl.querySelector(":scope > .np-bar");
    if (!bar) bar = this.buildBar(view);
    bar.toggleClass("np-top", this.settings.position === "top");
    this.updateBar(view, bar);
  }

  buildBar(view) {
    const bar = view.containerEl.createDiv({ cls: "np-bar" });
    bar._mode = bar.createDiv({ cls: "np-seg np-mode" });
    bar._title = bar.createDiv({ cls: "np-seg np-title" });
    bar._stats = bar.createDiv({ cls: "np-seg np-stats" });
    bar._btns = bar.createDiv({ cls: "np-seg np-btnwrap" });
    const mk = (label, mode, source) => {
      const b = bar._btns.createSpan({ cls: "np-seg np-btn", text: label });
      b.addEventListener("click", () => this.setViewMode(view, mode, source));
      return b;
    };
    bar._bSource = mk("source", "source", true);
    bar._bLive = mk("live", "source", false);
    bar._bRead = mk("read", "preview", false);
    return bar;
  }

  setViewMode(view, mode, source) {
    const state = view.leaf.getViewState();
    state.state = state.state || {};
    state.state.mode = mode;
    if (mode === "source") state.state.source = source;
    view.leaf.setViewState(state);
  }

  updateBar(view, bar) {
    bar = bar || view.containerEl.querySelector(":scope > .np-bar");
    if (!bar) return;
    this.renderMode(bar, view);
    this.renderTitle(bar, view);
    this.renderStats(bar, view);
    this.renderButtons(bar, view);
  }

  renderMode(bar, view) {
    if (!this.settings.showMode) {
      bar._mode.style.display = "none";
      return;
    }
    bar._mode.style.display = "";
    const mode = this.vimEnabled() ? this.detectVimMode(view) : "CUA";
    bar._mode.setText(mode);
    bar._mode.style.background = MODE_COLORS[mode] || MODE_COLORS.CUA;
  }

  renderTitle(bar, view) {
    bar._title.style.display = this.settings.showTitle ? "" : "none";
    if (this.settings.showTitle) bar._title.setText(view.file ? view.file.basename : "");
  }

  renderStats(bar, view) {
    if (!this.settings.showWordCount) {
      bar._stats.style.display = "none";
      return;
    }
    bar._stats.style.display = "";
    const text = view.editor ? view.editor.getValue() : "";
    const words = (text.match(/\S+/g) || []).length;
    bar._stats.setText(`${words} words · ${text.length} chars`);
  }

  renderButtons(bar, view) {
    if (!this.settings.showViewButtons) {
      bar._btns.style.display = "none";
      return;
    }
    bar._btns.style.display = "";
    const reading = view.getMode && view.getMode() === "preview";
    const source = !reading && view.getState && view.getState().source === true;
    const live = !reading && !source;
    bar._bSource.toggleClass("np-active", !!source);
    bar._bLive.toggleClass("np-active", !!live);
    bar._bRead.toggleClass("np-active", !!reading);
  }

  // Heuristic: Vim block cursor => NORMAL/VISUAL/REPLACE, thin cursor => INSERT.
  // REPLACE can't be distinguished from NORMAL via the DOM, so it reports NORMAL.
  detectVimMode(view) {
    const dom = view.editor && view.editor.cm && view.editor.cm.dom;
    if (!dom) return "NORMAL";
    const block = dom.classList.contains("cm-fat-cursor") || !!dom.querySelector(".cm-fat-cursor");
    if (!block) return "INSERT";
    const sel = view.editor.getSelection ? view.editor.getSelection() : "";
    return sel && sel.length > 0 ? "VISUAL" : "NORMAL";
  }

  async saveSettings() {
    await this.saveData(this.settings);
    this.refreshAll();
  }
}

class PowerlineSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();

    const toggle = (name, desc, key) =>
      new Setting(containerEl)
        .setName(name)
        .setDesc(desc)
        .addToggle((t) =>
          t.setValue(this.plugin.settings[key]).onChange(async (v) => {
            this.plugin.settings[key] = v;
            await this.plugin.saveSettings();
          })
        );

    toggle("Vim mode badge", "Show the colored NORMAL/INSERT/VISUAL indicator. Only meaningful with Vim key bindings enabled (Settings → Editor).", "showMode");
    toggle("Note title", "Show the current note's title.", "showTitle");
    toggle("Word count", "Show word and character counts.", "showWordCount");
    toggle("View-mode buttons", "Show clickable source / live / read buttons.", "showViewButtons");

    new Setting(containerEl)
      .setName("Position")
      .setDesc("Place the bar at the bottom or top of each note.")
      .addDropdown((d) =>
        d
          .addOption("bottom", "Bottom")
          .addOption("top", "Top")
          .setValue(this.plugin.settings.position)
          .onChange(async (v) => {
            this.plugin.settings.position = v;
            await this.plugin.saveSettings();
          })
      );
  }
}

module.exports = NotePowerlinePlugin;
