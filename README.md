# Note Powerline

A **full-width, per-note status bar** for Obsidian — unlike the built-in status
bar (which is a single app-wide strip at the very bottom), this draws a bar that
spans the width of *each note* and sits at the bottom (or top) of that note's
editor.

Shows, in one bar:

- **Note title**
- **Word + character count** (live)
- **Clickable view-mode buttons** — jump between **source**, **live preview**,
  and **reading** view with one click; the active mode is highlighted
- **Vim mode badge** (optional, off by default) — a colored
  `NORMAL` / `INSERT` / `VISUAL` indicator, only meaningful when Obsidian's
  **Vim key bindings** are enabled (Settings → Editor)

## Why not the built-in status bar?

Obsidian's `addStatusBarItem()` API adds to the **global** status bar at the
bottom of the whole window — it's shared across all panes and can't span a
single note's width. Note Powerline sidesteps that by injecting its own element
into each markdown view, so the bar is genuinely per-note and full-width.

## Settings

Toggle each segment independently, and choose whether the bar sits at the
**bottom** or **top** of the note:

- Vim mode badge (off by default)
- Note title
- Word count
- View-mode buttons
- Position: bottom / top

## Notes & limitations

- **Vim mode is heuristic.** It infers the mode from the editor's cursor shape
  (block cursor → `NORMAL`/`VISUAL`, thin cursor → `INSERT`). `REPLACE` mode
  can't be distinguished from `NORMAL` via the DOM, so it reports `NORMAL`. The
  badge only updates when Vim key bindings are enabled.
- Bar placement assumes a standard theme layout. If your theme heavily
  restructures the editor, the bar position may need a CSS tweak.

## Install (via BRAT)

Distributed through [BRAT](https://github.com/TfTHacker/obsidian42-brat):

1. Install **BRAT** from the Community Plugins store and enable it.
2. Run **BRAT: Add a beta plugin for testing**.
3. Paste: `https://github.com/patnaik93/obsidian-note-powerline`
4. Enable **Note Powerline** under Settings → Community plugins.

### Manual install

Copy `main.js` and `manifest.json` into
`<vault>/.obsidian/plugins/note-powerline/`, then enable the plugin.

## License

[MIT](LICENSE)
