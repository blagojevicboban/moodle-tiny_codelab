// This file is part of Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

/**
 * The Monaco code editor in a frame.
 *
 * Monaco brings its own module loader and styles, which clash with Moodle's RequireJS and theme, so every editor runs
 * in a frame (frame.html of this plugin, same origin) and is created through the frame's window.
 *
 * @module     tiny_codelab/monaco
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {getString, getStrings} from 'core/str';
import {component, languages, defaultLanguage} from './common';
import {registerAssist} from './intellisense-lazy';
import {registerHover} from './hover-lazy';
import {registerInlay} from './inlay-lazy';
import {registerFolding} from './folding-lazy';
import {registerQuickFix} from './quickfix-lazy';
import {registerCodeLens} from './codelens-lazy';
import {registerGhost} from './ghost-lazy';
import {announceChanges, getPrefs, lineHeightFor, onPrefsChange, toggleWrap, zoom} from './editorprefs';

const PADDING = 8;

/**
 * Address of the frame page; jsrev makes browsers load a new copy after an upgrade.
 *
 * @returns {string}
 */
const frameUrl = () => `${M.cfg.wwwroot}/lib/editor/tiny/plugins/codelab/frame.html?rev=${M.cfg.jsrev}`;

/**
 * Wait until the frame has loaded Monaco.
 *
 * @param {HTMLIFrameElement} frame
 * @returns {Promise<Window>}
 */
const frameReady = (frame) => new Promise((resolve, reject) => {
    frame.addEventListener('load', () => {
        const win = frame.contentWindow;
        if (win && win.monaco) {
            resolve(win);
        } else {
            reject(new Error('The code editor could not be loaded.'));
        }
    }, {once: true});
});

/**
 * Detect whether dark mode is currently active on the page or in the browser.
 *
 * @returns {boolean}
 */
export const isDarkMode = () => {
    try {
        const doc = document.documentElement;
        const body = document.body;
        if (doc && doc.getAttribute('data-bs-theme') === 'dark') {
            return true;
        }
        if (body && (body.getAttribute('data-bs-theme') === 'dark' ||
            body.classList.contains('theme-dark') || body.classList.contains('dark-mode'))) {
            return true;
        }
        return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    } catch (e) {
        return false;
    }
};

/**
 * Resolve a theme name ('auto', 'vs', 'vs-dark', 'hc-black') to a concrete Monaco theme ('vs', 'vs-dark', 'hc-black').
 *
 * @param {string} theme
 * @returns {string}
 */
export const resolveTheme = (theme) => {
    if (theme === 'vs-dark' || theme === 'hc-black' || theme === 'vs') {
        return theme;
    }
    return isDarkMode() ? 'vs-dark' : 'vs';
};

/**
 * Editor options that turn typing help off (for tests).
 *
 * @type {Object}
 */
const NO_ASSIST = {
    quickSuggestions: false,
    suggestOnTriggerCharacters: false,
    wordBasedSuggestions: 'off',
    parameterHints: {enabled: false},
    snippetSuggestions: 'none',
    acceptSuggestionOnEnter: 'off',
};

/**
 * A code editor.
 *
 * @typedef {Object} CodeEditor
 * @property {function(): string} getValue
 * @property {function(string): void} setValue
 * @property {function(string): void} insertText put text at the cursor (in place of the selection), as one undo step
 * @property {function(number, number, string): void} replaceRange replace a character offset range as one undo step
 * @property {function(string): void} setLanguage
 * @property {function(string): void} setTheme
 * @property {function(boolean): void} setReadOnly
 * @property {function(function(string): void): void} onChange
 * @property {function(?number): void} highlightLine mark the line that runs next (null: none)
 * @property {function(?Object<string, string>): void} setValues variables of the shown step for the tooltips (null: none)
 * @property {function(): void} focus
 * @property {function(?number): void} setFixedHeight a fixed height in pixels (full screen), or null to grow with the code
 * @property {function(): number[]} getBreakpoints lines with a breakpoint (options.breakpoints)
 * @property {function(function(number[]): void): void} onBreakpointsChange called when a breakpoint is set or removed
 * @property {function(): ?number} getMarkedLine the marked line (options.markLine), null when none
 * @property {function(?number): void} setMarkedLine mark a line, or none with null
 * @property {function(function(?number, string): void): void} onMarkedLineChange called with the line (null: none) and
 *     the cause: 'click' (the user), 'edit' (the line moved or the mark slid when the code changed) or 'set'
 * @property {function(Array<{from: number, to: number}>): void} setLockedRanges lock whole lines (first, last), [] to unlock
 * @property {function(): Array<{from: number, to: number}>} getLockedRanges where the locked lines are now
 * @property {function(number, string, string=): void} addLineNote a note under a line (kind: info, bug, error or teacher)
 * @property {function(): void} clearLineNotes remove all notes
 * @property {function(): void} dispose
 * @property {HTMLIFrameElement} frame
 */

/** Largest pass a breakpoint can wait for (the same as in the CodeLab runner). */
const MAX_HITS = 1000000;

/**
 * What a breakpoint waits for, cleaned.
 *
 * @param {unknown} condition
 * @param {unknown} hits the pass from which the program stops
 * @returns {{condition: string, hits: number}} hits is 1 for every pass
 */
export const breakpointRule = (condition, hits) => {
    const number = Math.floor(Number(hits));
    return {
        condition: typeof condition === 'string' ? condition.trim().slice(0, 200) : '',
        hits: number >= 1 ? Math.min(number, MAX_HITS) : 1,
    };
};

/**
 * Attach click, Shift+click and right-click breakpoint handling (including conditional breakpoints) to a Monaco editor.
 *
 * @param {Object} editor Monaco editor instance
 * @param {Object} monaco Monaco API
 * @param {Window} win iframe window
 * @param {boolean} enabled whether interactive breakpoints are enabled
 * @returns {{get: function(): Array<number|{line: number, condition?: string, hits?: number}>,
 *            onChange: function(function(Array<number|{line: number, condition?: string, hits?: number}>): void): void,
 *            setCondition: function(number, string, number=): void,
 *            close: function(): void}}
 */
const attachBreakpoints = (editor, monaco, win, enabled) => {
    const collection = editor.createDecorationsCollection();
    const listeners = [];
    // Breakpoints that do not stop at every pass: decoration -> breakpointRule.
    const rules = new Map();
    const always = breakpointRule('', 1);
    const special = (rule) => rule.condition !== '' || rule.hits > 1;
    let labels = {
        condition: 'Condition',
        active: 'Condition: {$a}',
        hint: 'Breakpoint',
        placeholder: 'i == 5',
        hits: 'From pass',
        hitsActive: 'from pass {$a}',
        ok: 'OK',
        cancel: 'Cancel',
    };
    let popover = null;

    const closePopover = () => {
        if (popover) {
            popover.remove();
            popover = null;
        }
    };

    const currentEntries = () => {
        const model = editor.getModel();
        if (!model) {
            return [];
        }
        const byLine = new Map();
        for (const id of (collection._decorationIds || [])) {
            const range = model.getDecorationRange(id);
            if (range) {
                byLine.set(range.startLineNumber, rules.get(id) || always);
            }
        }
        return [...byLine.entries()].sort((a, b) => a[0] - b[0]);
    };

    const exportList = () => currentEntries().map(([line, rule]) => (special(rule) ? {
        line,
        ...(rule.condition ? {condition: rule.condition} : {}),
        ...(rule.hits > 1 ? {hits: rule.hits} : {}),
    } : line));

    // What the dot says on hover: the condition, the pass or both.
    const describe = (rule) => labels.active.replace('{$a}', [rule.condition,
        rule.hits > 1 ? labels.hitsActive.replace('{$a}', rule.hits) : ''].filter(Boolean).join(', '));

    const applyEntries = (entries, notify = true) => {
        rules.clear();
        const specs = entries.map(([line, rule]) => ({
            range: new monaco.Range(line, 1, line, 1),
            options: {
                isWholeLine: false,
                glyphMarginClassName: special(rule) ? 'codelab-breakpoint-cond' : 'codelab-breakpoint',
                overviewRuler: {color: special(rule) ? '#e67e22' : '#d9534f', position: monaco.editor.OverviewRulerLane.Left},
                glyphMarginHoverMessage: {
                    value: special(rule) ? describe(rule) : labels.hint,
                },
                stickiness: 1,
            },
        }));
        const ids = collection.set(specs);
        if (Array.isArray(ids)) {
            ids.forEach((id, i) => {
                rules.set(id, entries[i][1]);
            });
        }
        if (notify) {
            const list = exportList();
            listeners.forEach((fn) => fn(list));
        }
    };

    const setAll = (list, notify = false) => {
        const map = new Map();
        for (const item of (list || [])) {
            if (typeof item === 'number' && Number.isInteger(item) && item > 0) {
                map.set(item, always);
            } else if (item && typeof item === 'object' && Number.isInteger(item.line) && item.line > 0) {
                map.set(item.line, breakpointRule(item.condition, item.hits));
            }
        }
        applyEntries([...map.entries()].sort((a, b) => a[0] - b[0]), notify);
    };

    const setCondition = (line, condition, hits = 1) => {
        const map = new Map(currentEntries());
        map.set(line, breakpointRule(condition, hits));
        applyEntries([...map.entries()].sort((a, b) => a[0] - b[0]));
    };

    const openPopover = (line, clientY) => {
        closePopover();
        const existing = new Map(currentEntries()).get(line) || always;
        const doc = win.document;
        const pop = doc.createElement('div');
        pop.className = 'codelab-bp-pop';
        pop.style.left = '28px';
        const input = doc.createElement('input');
        input.type = 'text';
        input.value = existing.condition;
        input.placeholder = labels.placeholder;
        input.setAttribute('aria-label', labels.condition);
        const passes = doc.createElement('label');
        const hits = doc.createElement('input');
        hits.type = 'number';
        hits.min = 1;
        hits.max = MAX_HITS;
        hits.value = existing.hits;
        passes.append(`${labels.hits} `, hits);
        const okBtn = doc.createElement('button');
        okBtn.type = 'button';
        okBtn.setAttribute('data-ok', '');
        okBtn.textContent = labels.ok;
        const cancelBtn = doc.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.textContent = labels.cancel;
        const commit = () => {
            setCondition(line, input.value, hits.value);
            closePopover();
            editor.focus();
        };
        okBtn.addEventListener('click', commit);
        cancelBtn.addEventListener('click', () => {
            closePopover();
            editor.focus();
        });
        pop.addEventListener('keydown', (ev) => {
            if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') {
                ev.preventDefault();
                commit();
            } else if (ev.key === 'Escape') {
                ev.preventDefault();
                closePopover();
                editor.focus();
            }
        });
        pop.append(input, passes, okBtn, cancelBtn);
        doc.body.append(pop);
        // Two rows high in a narrow editor.
        pop.style.top = `${Math.max(4, Math.min(clientY - 12, win.innerHeight - pop.offsetHeight - 4))}px`;
        popover = pop;
        input.focus();
        input.select();
    };

    if (enabled) {
        getStrings([
            {key: 'bpcondition', component},
            {key: 'bpcondition_active', component},
            {key: 'bpcondition_hint', component},
            {key: 'bpcondition_placeholder', component},
            {key: 'bphits', component},
            {key: 'bphits_active', component},
            {key: 'ok', component: 'core'},
            {key: 'cancel', component: 'core'},
        ]).then((vals) => {
            labels = {
                condition: vals[0],
                active: vals[1],
                hint: vals[2],
                placeholder: vals[3],
                hits: vals[4],
                hitsActive: vals[5],
                ok: vals[6],
                cancel: vals[7],
            };
            return labels;
        }).catch(() => null);

        editor.onMouseDown((e) => {
            if (e.target.type !== monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN || !e.target.position) {
                closePopover();
                return;
            }
            const line = e.target.position.lineNumber;
            if (e.event.rightButton || e.event.shiftKey) {
                e.event.preventDefault();
                e.event.stopPropagation();
                openPopover(line, e.event.posy);
                return;
            }
            closePopover();
            const map = new Map(currentEntries());
            if (map.has(line)) {
                map.delete(line);
            } else {
                map.set(line, always);
            }
            applyEntries([...map.entries()].sort((a, b) => a[0] - b[0]));
        });

        editor.onContextMenu((e) => {
            if (e.target.type === monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN && e.target.position) {
                e.event.preventDefault();
                e.event.stopPropagation();
                openPopover(e.target.position.lineNumber, e.event.posy);
            }
        });
    }

    return {
        get: exportList,
        set: setAll,
        onChange: (listener) => listeners.push(listener),
        setCondition,
        close: closePopover,
    };
};

/**
 * One marked line, as in a Find the bug question: a click left of the line numbers puts the mark on that line (a second
 * click on it removes it). The mark is a decoration, so it moves with its line when the code above changes.
 *
 * @param {Object} editor Monaco editor instance
 * @param {Object} monaco Monaco API
 * @param {boolean} enabled whether a click in the margin marks a line
 * @param {string} hint hover text of the mark
 * @returns {{get: function(): ?number, set: function(?number): void,
 *            onChange: function(function(?number, string): void): void}}
 */
const attachMarkLine = (editor, monaco, enabled, hint) => {
    const collection = editor.createDecorationsCollection();
    const listeners = [];
    let last = null;

    const get = () => {
        const model = editor.getModel();
        const id = collection._decorationIds?.[0];
        const range = model && id ? model.getDecorationRange(id) : null;
        return range ? range.startLineNumber : null;
    };

    const notify = (source) => {
        const line = get();
        if (line !== last) {
            last = line;
            listeners.forEach((fn) => fn(line, source));
        }
    };

    const set = (line) => {
        const valid = Number.isInteger(line) && line > 0 && line <= editor.getModel().getLineCount();
        collection.set(valid ? [{
            range: new monaco.Range(line, 1, line, 1),
            options: {
                isWholeLine: true,
                className: 'codelab-marked-line',
                glyphMarginClassName: 'codelab-marked-glyph',
                overviewRuler: {color: '#d9534f', position: monaco.editor.OverviewRulerLane.Full},
                minimap: {color: '#d9534f', position: monaco.editor.MinimapPosition.Inline},
                glyphMarginHoverMessage: {value: hint},
                stickiness: 1,
            },
        }] : []);
        notify('set');
    };

    if (enabled) {
        const toggle = (line) => {
            set(get() === line ? null : line);
            // The same change, told again as the click of the user (a set() above told it as 'set').
            listeners.forEach((fn) => fn(get(), 'click'));
        };
        // A finger is too big for the narrow margin left of the line numbers: on a touch screen the numbers mark too.
        const touch = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
        editor.onMouseDown((e) => {
            const type = e.target.type;
            const types = monaco.editor.MouseTargetType;
            if ((type === types.GUTTER_GLYPH_MARGIN || (touch && type === types.GUTTER_LINE_NUMBERS)) && e.target.position) {
                toggle(e.target.position.lineNumber);
            }
        });
        // The keyboard: Alt+M marks or unmarks the line of the cursor.
        // eslint-disable-next-line no-bitwise
        editor.addCommand(monaco.KeyMod.Alt | monaco.KeyCode.KeyM, () => toggle(editor.getPosition().lineNumber));
        editor.onDidChangeModelContent(() => notify('edit'));
    }

    return {get, set, onChange: (listener) => listeners.push(listener)};
};

/**
 * Notes under lines: a block between two lines of code (the explanation of an error, "the bug is here" in a review).
 * A note follows its line when the code above changes; it is read-only text with role "note".
 *
 * @param {Object} editor Monaco editor instance
 * @param {Object} monaco Monaco API
 * @param {Document} doc document of the editor iframe
 * @returns {{add: function(number, string, string=): void, clear: function(): void}}
 */
const attachLineNotes = (editor, monaco, doc) => {
    const notes = [];
    const lineOf = (note) => {
        const range = editor.getModel().getDecorationRange(note.id);
        return range ? range.startLineNumber : note.line;
    };
    const layout = () => {
        editor.changeViewZones((accessor) => {
            notes.forEach((note) => {
                if (note.zone !== null) {
                    accessor.removeZone(note.zone);
                }
                note.zone = accessor.addZone({
                    afterLineNumber: lineOf(note),
                    heightInLines: Math.max(1, note.text.split('\n').length),
                    domNode: note.node,
                });
            });
        });
    };
    let timer = null;
    editor.onDidChangeModelContent(() => {
        if (notes.length) {
            clearTimeout(timer);
            timer = setTimeout(layout, 0);
        }
    });
    return {
        add: (line, text, kind) => {
            const model = editor.getModel();
            const at = Math.min(Math.max(1, line), model.getLineCount());
            const node = doc.createElement('div');
            node.className = 'codelab-note codelab-note-' + (kind || 'info');
            node.setAttribute('role', 'note');
            node.textContent = text;
            const [id] = model.deltaDecorations([], [{
                range: new monaco.Range(at, 1, at, 1),
                options: {stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges},
            }]);
            notes.push({id, line: at, text, node, zone: null});
            layout();
        },
        clear: () => {
            const model = editor.getModel();
            editor.changeViewZones((accessor) => notes.forEach((n) => n.zone !== null && accessor.removeZone(n.zone)));
            notes.splice(0).forEach((n) => model.deltaDecorations([n.id], []));
        },
    };
};

/**
 * Locked parts of the code: whole lines that are shown but cannot be changed (the frame of a task, the lines of a Find
 * the bug program around the bug). Monaco has no such thing, so a change that touches a locked line is taken back with
 * one undo at once; new lines next to a locked part are allowed. The lines are decorations, so they move with the code.
 * With lockedGaps the free places are fixed too: none may disappear and no new one may appear (fill in the blanks).
 *
 * @param {Object} editor Monaco editor instance
 * @param {Object} monaco Monaco API
 * @param {Object} options the options of createEditor: lockedRanges (first and last line of each locked part) and
 *     lockedLabel (hover text and message of a refused change), lockedGaps (keep the free places between them)
 * @returns {{set: function(Array<{from: number, to: number}>): void, get: function(): Array<{from: number, to: number}>,
 *            reapply: function(): void, quiet: function(function(): void): void}}
 */
const attachLockedRanges = (editor, monaco, options) => {
    const hint = options.lockedLabel || '';
    const collection = editor.createDecorationsCollection();
    let configured = [];
    let texts = [];
    let gaps = '';
    let busy = false;

    const read = () => {
        const model = editor.getModel();
        return (collection._decorationIds || []).map((id) => model.getDecorationRange(id));
    };

    const fullText = (range) => {
        const model = editor.getModel();
        return model.getValueInRange(new monaco.Range(range.startLineNumber, 1, range.endLineNumber,
            model.getLineMaxColumn(range.endLineNumber)));
    };

    // Where there are free lines: before, between and after the locked parts, as 1 and 0.
    const freePlaces = (ranges) => {
        const ends = [0, ...ranges.map((range) => range.endLineNumber)];
        const starts = [...ranges.map((range) => range.startLineNumber), editor.getModel().getLineCount() + 1];
        return starts.map((start, i) => (start - ends[i] > 1 ? 1 : 0)).join('');
    };

    const snapshot = () => {
        texts = read().map((range) => (range ? fullText(range) : null));
        gaps = options.lockedGaps ? freePlaces(read().filter(Boolean)) : '';
    };

    const set = (list) => {
        const count = editor.getModel().getLineCount();
        configured = (list || []).filter((r) => Number.isInteger(r.from) && Number.isInteger(r.to)
            && r.from >= 1 && r.to >= r.from && r.to <= count);
        collection.set(configured.map((r) => ({
            range: new monaco.Range(r.from, 1, r.to, 1),
            options: {
                isWholeLine: true,
                className: 'codelab-locked-line',
                hoverMessage: hint ? {value: hint} : undefined,
                stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
            },
        })));
        snapshot();
        good = read().filter(Boolean).map((r) => ({from: r.startLineNumber, to: r.endLineNumber}));
    };

    const intact = () => {
        const now = read();
        return now.length === texts.length && now.every((range, i) => range && texts[i] !== null
            && range.endLineNumber >= range.startLineNumber && fullText(range) === texts[i])
            && (!options.lockedGaps || freePlaces(now) === gaps);
    };

    // The lines as they were after the last accepted change: an undo gives the text back, not the decorations.
    let good = [];

    const refuse = () => {
        busy = true;
        try {
            editor.trigger('codelab-locked', 'undo', null);
            set(good);
        } finally {
            busy = false;
        }
        if (hint) {
            try {
                editor.getContribution('editor.contrib.messageController')?.showMessage(hint, editor.getPosition());
            } catch (e) {
                // The message is a courtesy.
            }
        }
    };

    editor.onDidChangeModelContent(() => {
        if (busy || !texts.length) {
            return;
        }
        if (intact()) {
            good = read().map((r) => ({from: r.startLineNumber, to: r.endLineNumber}));
        } else {
            refuse();
        }
    });

    set(options.lockedRanges);

    return {
        set,
        get: () => read().filter(Boolean).map((r) => ({from: r.startLineNumber, to: r.endLineNumber})),
        // After a program was put in by setValue (the decorations are gone): the same lines again.
        reapply: () => set(configured),
        quiet: (run) => {
            busy = true;
            try {
                run();
            } finally {
                busy = false;
            }
        },
    };
};

// A long program gets a minimap (with the marks of errors, breakpoints and the marked line); not on a phone or a narrow
// window, where it would take the width of the code.
const isNarrow = () => window.matchMedia('(pointer: coarse), (max-width: 767px)').matches;
const MINIMAP_MIN_LINES = 40;
const minimapFor = (lineCount) => ({
    enabled: lineCount >= MINIMAP_MIN_LINES && !isNarrow(),
    renderCharacters: false,
    maxColumn: 60,
    showSlider: 'mouseover',
});

/**
 * Registers the language providers (typing help, tooltips, hints, quick fixes) once per editor frame.
 *
 * @param {object} monaco the Monaco namespace of the frame
 * @param {object} options the options of createEditor
 */
const registerProviders = async(monaco, options) => {
    if (!options.noassist) {
        registerAssist(monaco, options.pyodide || '');
    }
    registerHover(monaco);
    registerInlay(monaco);
    registerFolding(monaco);
    if (options.lens) {
        const [run, step] = await getStrings([{key: 'run', component}, {key: 'step', component}]);
        registerCodeLens(monaco, {run, step});
    }
    if (!options.noassist) {
        registerGhost(monaco, () => getPrefs().ghost);
        const addTitle = await getString('quickfix_add', component, '\u0000').catch(() => 'Add \u0000');
        registerQuickFix(monaco, (text) => addTitle.replace('\u0000', text));
    }
};

/**
 * Create a code editor inside a container.
 *
 * @param {HTMLElement} container element the frame is added to
 * @param {Object} options
 * @param {string} [options.value] code
 * @param {string} [options.lang] c, cpp, python, java, csharp, javascript, pascal or php
 * @param {boolean} [options.readOnly]
 * @param {boolean} [options.noassist] no code completion and hints
 * @param {boolean} [options.autoHeight] grow with the code, between minLines and maxLines
 * @param {number} [options.minLines]
 * @param {number} [options.maxLines]
 * @param {string} [options.label] accessible name of the editor
 * @param {function(): void} [options.onRun] called on Ctrl+Enter
 * @param {string} [options.pyodide] address of Pyodide: Python typing help from Jedi (level 2); '' for level 1
 * @param {boolean} [options.breakpoints] a click left of the line numbers sets or removes a breakpoint (Step)
 * @param {boolean} [options.markLine] a click left of the line numbers marks one line (Find the bug)
 * @param {string} [options.markLabel] hover text of the marked line
 * @param {Array<{from: number, to: number}>} [options.lockedRanges] lines that can be seen but not changed
 * @param {boolean} [options.lockedGaps] the free places around the locked lines may not disappear and no new one may appear
 * @param {string} [options.lockedLabel] hover text and message of a locked line
 * @param {{run: ?function(): void, step: ?function(): void, links: ?function(string[], string): Object[]}} [options.lens]
 *     links "Run" and "Step" above the entry point (main, the `__main__` block), calling what the buttons of the page call
 *     (tiny_codelab/codelens); links gives more of them, {line, title, run}, for the lines and the language of the program
 * @param {function(): string} [options.sqlSetup] SQL: the hidden setup, for the typing help with its tables
 * @param {function(): {compiler: string, std: string}} [options.build] C and C++: the compiler profile and the standard
 *     of the example, for the language service of the runner (default: those of the runner)
 * @returns {Promise<CodeEditor>}
 */
export const createEditor = async(container, options = {}) => {
    const minLines = options.minLines || 3;
    const maxLines = options.maxLines || 30;
    const lines = (options.value || '').split('\n').length;
    const frame = document.createElement('iframe');
    frame.className = 'tiny_codelab-frame';
    frame.title = options.label || '';
    frame.style.width = '100%';
    frame.style.border = '0';
    frame.style.display = 'block';
    announceChanges();
    let lineHeight = lineHeightFor(getPrefs().fontSize, getPrefs().spacing);
    frame.style.height = `${Math.min(Math.max(lines, minLines), maxLines) * lineHeight + PADDING}px`;
    const ready = frameReady(frame);
    frame.src = frameUrl();
    container.appendChild(frame);

    const win = await ready;
    const monaco = win.monaco;
    await registerProviders(monaco, options);
    const lang = Object.prototype.hasOwnProperty.call(languages, options.lang) ? options.lang : defaultLanguage;
    const theme = resolveTheme(options.theme || 'auto');
    win.document.body.className = `theme-${theme}`;
    const editor = monaco.editor.create(win.document.getElementById('editor'), Object.assign({
        value: options.value || '',
        language: languages[lang],
        theme,
        readOnly: !!options.readOnly,
        automaticLayout: true,
        minimap: minimapFor(lines),
        scrollBeyondLastLine: false,
        fontSize: getPrefs().fontSize,
        lineHeight,
        wordWrap: getPrefs().wrap ? 'on' : 'off',
        mouseWheelZoom: false,
        stickyScroll: {enabled: true, maxLineCount: 3},
        bracketPairColorization: {enabled: true},
        guides: {bracketPairs: 'active', indentation: true},
        hover: {delay: 500},
        inlayHints: {enabled: getPrefs().hints ? 'on' : 'off'},
        lineNumbersMinChars: 3,
        // Blocks fold: by indentation (Python and the like) or by braces (tiny_codelab/folding); the arrows are always
        // there, because a touch screen has no hover.
        folding: true,
        foldingStrategy: 'auto',
        showFoldingControls: 'always',
        glyphMargin: !!options.breakpoints || !!options.markLine,
        tabSize: 4,
        insertSpaces: true,
        renderLineHighlight: 'line',
        fixedOverflowWidgets: true,
        ariaLabel: options.label || '',
        padding: {top: PADDING / 2, bottom: PADDING / 2},
    }, options.noassist ? NO_ASSIST : {}));
    if (typeof options.sqlSetup === 'function') {
        // SQL typing help: the hidden setup whose tables the code may use (tiny_codelab/sqlcomplete).
        editor.getModel().codelabSqlSetup = options.sqlSetup;
    }

    let minimapOn = minimapFor(lines).enabled;
    // What the tooltips show (tiny_codelab/hover): help and numbers with typing help, values while stepping.
    editor.getModel().codelab = {help: !options.noassist, readOnly: !!options.readOnly, values: null, line: null,
        build: options.build || null,
        lens: options.lens || null};
    editor.onDidChangeModelContent(() => {
        editor.getModel().codelab.values = null;
        monaco.codelabInlayRefresh?.();
        const wanted = minimapFor(editor.getModel().getLineCount()).enabled;
        if (wanted !== minimapOn) {
            minimapOn = wanted;
            editor.updateOptions({minimap: minimapFor(editor.getModel().getLineCount())});
        }
    });
    if (options.noassist) {
        // Ctrl+Space would still open the list of suggestions. Monaco combines keys with a bitwise or.
        // eslint-disable-next-line no-bitwise
        editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Space, () => null);
    }
    if (options.onRun) {
        // eslint-disable-next-line no-bitwise
        editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, options.onRun);
    }
    // Zoom: Ctrl + plus / minus / 0 (also on the number pad) and Ctrl + mouse wheel (a touchpad pinch sends the same).
    // Monaco combines keys with a bitwise or.
    /* eslint-disable no-bitwise */
    const ctrl = monaco.KeyMod.CtrlCmd;
    const keys = monaco.KeyCode;
    [[keys.Equal, 1], [keys.NumpadAdd, 1], [keys.Minus, -1], [keys.NumpadSubtract, -1], [keys.Digit0, 0], [keys.Numpad0, 0]]
        .forEach(([key, steps]) => editor.addCommand(ctrl | key, () => zoom(steps)));
    // Alt+Z turns word wrap on and off, as in Visual Studio Code.
    editor.addCommand(monaco.KeyMod.Alt | keys.KeyZ, () => toggleWrap());
    /* eslint-enable no-bitwise */
    const onWheel = (e) => {
        if (!e.ctrlKey && !e.metaKey) {
            return;
        }
        // Without this the browser would zoom the whole page.
        e.preventDefault();
        e.stopPropagation();
        if (e.deltaY) {
            zoom(e.deltaY < 0 ? 1 : -1);
        }
    };
    win.addEventListener('wheel', onWheel, {capture: true, passive: false});

    let fixedHeight = null;
    let normalHeight = frame.style.height;
    const resize = () => {
        if (fixedHeight !== null) {
            frame.style.height = `${fixedHeight}px`;
        } else if (options.autoHeight !== false) {
            const height = Math.min(Math.max(editor.getContentHeight(), minLines * lineHeight + PADDING),
                maxLines * lineHeight + PADDING);
            frame.style.height = `${height}px`;
        } else {
            frame.style.height = normalHeight;
        }
    };
    if (options.autoHeight !== false) {
        editor.onDidContentSizeChange(resize);
        resize();
    }
    const applyShared = () => {
        const previous = lineHeight;
        const prefs = getPrefs();
        lineHeight = lineHeightFor(prefs.fontSize, prefs.spacing);
        if (fixedHeight === null && options.autoHeight === false) {
            // A block of a fixed number of lines keeps its number of lines.
            const height = parseFloat(normalHeight) || 0;
            normalHeight = `${Math.round((height - PADDING) * lineHeight / previous) + PADDING}px`;
        }
        editor.updateOptions({fontSize: prefs.fontSize, lineHeight, wordWrap: prefs.wrap ? 'on' : 'off',
            inlayHints: {enabled: prefs.hints ? 'on' : 'off'}});
        resize();
    };
    const stopShared = onPrefsChange(applyShared);

    const current = editor.createDecorationsCollection();

    // Breakpoints: decorations, so that they move with their lines when the code changes.
    const bp = attachBreakpoints(editor, monaco, win, !!options.breakpoints);
    const mark = attachMarkLine(editor, monaco, !!options.markLine, options.markLabel || '');
    const locked = attachLockedRanges(editor, monaco, options);
    const lineNotes = attachLineNotes(editor, monaco, win.document);

    return {
        addLineNote: lineNotes.add,
        clearLineNotes: lineNotes.clear,
        getValue: () => editor.getValue(),
        highlightLine: (line) => {
            editor.getModel().codelab.line = line || null;
            monaco.codelabInlayRefresh?.();
            current.set(line ? [{
                range: new monaco.Range(line, 1, line, 1),
                options: {isWholeLine: true, className: 'codelab-current-line', linesDecorationsClassName: 'codelab-current-mark',
                    overviewRuler: {color: '#d4a800', position: monaco.editor.OverviewRulerLane.Right}},
            }] : []);
            if (line) {
                editor.revealLineInCenterIfOutsideViewport(line);
            }
        },
        setValues: (values) => {
            editor.getModel().codelab.values = values || null;
            monaco.codelabInlayRefresh?.();
        },
        setValue: (value) => {
            locked.quiet(() => editor.setValue(value));
            locked.reapply();
        },
        setLockedRanges: locked.set,
        getLockedRanges: locked.get,
        // The other files of the example, for the language services (tiny_codelab/langservice): a function that gives
        // [{name, code}] of the tabs not shown, and one that gives the folder of the shown file (models/, or an empty text).
        setCompanions: (companions, folder = null) => {
            editor.getModel().codelab.companions = companions;
            editor.getModel().codelab.folder = folder;
        },
        insertText: (text) => {
            editor.pushUndoStop();
            editor.executeEdits('tiny_codelab', [{range: editor.getSelection(), text, forceMoveMarkers: true}]);
            editor.pushUndoStop();
            editor.focus();
        },
        replaceRange: (startOffset, endOffset, text) => {
            const model = editor.getModel();
            if (!model) {
                return;
            }
            const startPos = model.getPositionAt(startOffset);
            const endPos = model.getPositionAt(endOffset);
            const range = new monaco.Range(startPos.lineNumber, startPos.column, endPos.lineNumber, endPos.column);
            editor.pushUndoStop();
            editor.executeEdits('tiny_codelab_er', [{range, text, forceMoveMarkers: true}]);
            editor.pushUndoStop();
        },
        setLanguage: (value) => monaco.editor.setModelLanguage(
            editor.getModel(),
            ['plaintext', 'css', 'json', 'xml'].includes(value) ? value : (languages[value] || languages[defaultLanguage])
        ),
        setTheme: (value) => {
            const actual = resolveTheme(value);
            win.document.body.className = `theme-${actual}`;
            monaco.editor.setTheme(actual);
        },
        // Folding: all blocks closed or open (the review of a long program); resolves with true when it was possible.
        foldAll: () => editor.getAction('editor.foldAll')?.run().then(() => true, () => false),
        unfoldAll: () => editor.getAction('editor.unfoldAll')?.run().then(() => true, () => false),
        // A callback for each quick fix the user applies (the review of qtype_codelab counts them).
        onQuickFix: (callback) => {
            monaco.codelabQuickFixHook = callback;
        },
        setReadOnly: (value) => editor.updateOptions({readOnly: !!value}),
        onChange: (callback) => editor.onDidChangeModelContent(() => callback(editor.getValue())),
        focus: () => editor.focus(),
        getBreakpoints: bp.get,
        setBreakpoints: bp.set,
        onBreakpointsChange: bp.onChange,
        setBreakpointCondition: bp.setCondition,
        getMarkedLine: mark.get,
        setMarkedLine: mark.set,
        onMarkedLineChange: mark.onChange,
        setFixedHeight: (height) => {
            if (fixedHeight === null) {
                normalHeight = frame.style.height;
            }
            fixedHeight = height;
            resize();
        },
        dispose: () => {
            bp.close();
            stopShared();
            win.removeEventListener('wheel', onWheel, {capture: true});
            editor.dispose();
            frame.remove();
        },
        frame,
    };
};

/**
 * Create a read-only Monaco side-by-side diff editor in its own frame (e.g. student answer vs model solution).
 *
 * @param {HTMLElement} container
 * @param {Object} options
 * @param {string} options.original left-hand code (student's answer)
 * @param {string} options.modified right-hand code (model solution)
 * @param {string} [options.lang]
 * @param {string} [options.theme]
 * @param {string} [options.label]
 * @returns {Promise<{setTheme: function(string): void, dispose: function(): void, frame: HTMLIFrameElement}>}
 */
export const createDiffEditor = async(container, options = {}) => {
    const lang = languages[options.lang] || languages[defaultLanguage];
    const theme = resolveTheme(options.theme || 'auto');
    const lineHeight = lineHeightFor(getPrefs().fontSize, getPrefs().spacing);
    const maxLines = Math.max(
        String(options.original || '').split('\n').length,
        String(options.modified || '').split('\n').length,
        6
    );
    const height = Math.min(Math.max(maxLines * lineHeight + PADDING + 24, 160), 460);

    const frame = document.createElement('iframe');
    frame.className = 'tiny_codelab-frame';
    frame.src = frameUrl();
    frame.title = options.label || 'Code diff';
    frame.style.height = `${height}px`;
    container.replaceChildren(frame);

    const win = await frameReady(frame);
    const {monaco} = win;
    win.document.body.className = `theme-${theme}`;
    const originalModel = monaco.editor.createModel(String(options.original || ''), lang);
    const modifiedModel = monaco.editor.createModel(String(options.modified || ''), lang);
    const diffEditor = monaco.editor.createDiffEditor(win.document.getElementById('editor'), {
        theme,
        readOnly: true,
        automaticLayout: true,
        renderSideBySide: true,
        useInlineViewWhenSpaceIsLimited: true,
        minimap: {enabled: false},
        scrollBeyondLastLine: false,
        fontSize: getPrefs().fontSize,
        lineHeight,
        wordWrap: getPrefs().wrap ? 'on' : 'off',
    });
    diffEditor.setModel({original: originalModel, modified: modifiedModel});

    return {
        setTheme: (value) => {
            const actual = resolveTheme(value);
            win.document.body.className = `theme-${actual}`;
            monaco.editor.setTheme(actual);
        },
        dispose: () => {
            diffEditor.dispose();
            originalModel.dispose();
            modifiedModel.dispose();
            frame.remove();
        },
        frame,
    };
};
