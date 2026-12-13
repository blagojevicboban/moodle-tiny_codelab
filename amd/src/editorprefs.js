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
 * The reader's settings of the code editors: font size, line spacing and word wrap. All editors of the page share
 * them, and this browser keeps them (localStorage) for the next pages. They change with the keys of the editor
 * (Ctrl + plus / minus / 0, Alt + Z) or in the Editor settings menu (settingsButton), which says each change to screen
 * readers.
 *
 * @module     tiny_codelab/editorprefs
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {getStrings} from 'core/str';
import {component} from './common';
import {setIcon} from './icons';

/** Font size and line height of the default setting, in pixels. */
export const FONT_SIZE = 14;
const LINE_HEIGHT = 19;

/** Font sizes of the zoom steps. */
export const ZOOM_SIZES = [10, 11, 12, 13, 14, 16, 18, 20, 22, 24, 28, 32];

/** Line spacings, times the normal line height of the font size. */
export const SPACINGS = [1, 1.25, 1.5, 1.75, 2];

const STORE_ZOOM = 'tiny_codelab_zoom';
const STORE_SPACING = 'tiny_codelab_spacing';
const STORE_WRAP = 'tiny_codelab_wrap';
const STORE_HINTS = 'tiny_codelab_hints';
const STORE_GHOST = 'tiny_codelab_ghost';

/**
 * Read a remembered value of this browser (private windows can refuse the storage).
 *
 * @param {string} key
 * @returns {?string}
 */
const recall = (key) => {
    try {
        return window.localStorage.getItem(key);
    } catch (e) {
        return null;
    }
};

/**
 * Remember a value in this browser.
 *
 * @param {string} key
 * @param {string} value
 */
const remember = (key, value) => {
    try {
        window.localStorage.setItem(key, value);
    } catch (e) {
        // Nothing to do: the setting only lasts until the page is left.
    }
};

/**
 * The settings, read from the browser the first time they are needed.
 *
 * @type {?{fontSize: number, spacing: number, wrap: boolean, hints: boolean, ghost: boolean}}
 */
let state = null;

/** Who is told about a change: the editors and the open menus. */
const listeners = new Set();

/**
 * The current settings.
 *
 * @returns {{fontSize: number, spacing: number, wrap: boolean, hints: boolean, ghost: boolean}}
 */
export const getPrefs = () => {
    if (!state) {
        const size = Number(recall(STORE_ZOOM));
        const spacing = Number(recall(STORE_SPACING));
        state = {
            fontSize: ZOOM_SIZES.includes(size) ? size : FONT_SIZE,
            spacing: SPACINGS.includes(spacing) ? spacing : 1,
            wrap: recall(STORE_WRAP) === '1',
            // Hints in the code (parameter names, values of a step) are on unless the user turned them off.
            hints: recall(STORE_HINTS) !== '0',
            // The grey rest of a line, accepted with Tab (tiny_codelab/ghost), is on unless the user turned it off.
            ghost: recall(STORE_GHOST) !== '0',
        };
    }
    return {...state};
};

/**
 * Line height of a font size and a line spacing.
 *
 * @param {number} fontSize
 * @param {number} [spacing]
 * @returns {number}
 */
export const lineHeightFor = (fontSize, spacing = 1) => Math.round(fontSize * LINE_HEIGHT / FONT_SIZE * spacing);

/**
 * Be told of each change of the settings.
 *
 * @param {function(Object, string): void} fn gets the settings and what changed (fontSize, spacing or wrap)
 * @returns {function(): void} stops telling
 */
export const onPrefsChange = (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
};

/**
 * Store a change and tell the listeners.
 *
 * @param {string} what fontSize, spacing or wrap
 * @param {*} value
 * @param {string} storeKey
 * @param {string} stored
 */
const change = (what, value, storeKey, stored) => {
    getPrefs();
    if (state[what] === value) {
        return;
    }
    state[what] = value;
    remember(storeKey, stored);
    listeners.forEach((fn) => fn(getPrefs(), what));
};

/**
 * One step along a list of values from the current one, clamped to its ends.
 *
 * @param {number[]} list
 * @param {number} current
 * @param {number} steps
 * @returns {number}
 */
const stepIn = (list, current, steps) => {
    const index = Math.max(list.indexOf(current), 0);
    return list[Math.min(Math.max(index + steps, 0), list.length - 1)];
};

/**
 * Change the font size by some zoom steps, or back to the default (0).
 *
 * @param {number} steps
 */
export const zoom = (steps) => {
    const next = steps === 0 ? FONT_SIZE : stepIn(ZOOM_SIZES, getPrefs().fontSize, steps);
    change('fontSize', next, STORE_ZOOM, String(next));
};

/**
 * Change the line spacing by some steps, or back to normal (0).
 *
 * @param {number} steps
 */
export const space = (steps) => {
    const next = steps === 0 ? 1 : stepIn(SPACINGS, getPrefs().spacing, steps);
    change('spacing', next, STORE_SPACING, String(next));
};

/**
 * Turn word wrap on or off.
 *
 * @param {boolean} [on] the new value (default: the other one)
 */
export const toggleWrap = (on) => {
    const next = on === undefined ? !getPrefs().wrap : !!on;
    change('wrap', next, STORE_WRAP, next ? '1' : '0');
};

/**
 * Turn the grey hints in the code (names of parameters, values of the step) on or off.
 *
 * @param {boolean} [on] the new value (default: the other one)
 */
export const toggleHints = (on) => {
    const next = on === undefined ? !getPrefs().hints : !!on;
    change('hints', next, STORE_HINTS, next ? '1' : '0');
};

/**
 * Turn the grey rest of a line (accepted with Tab) on or off.
 *
 * @param {boolean} [on] the new value (default: the other one)
 */
export const toggleGhost = (on) => {
    const next = on === undefined ? !getPrefs().ghost : !!on;
    change('ghost', next, STORE_GHOST, next ? '1' : '0');
};

/**
 * Everything back to the default.
 */
export const resetPrefs = () => {
    zoom(0);
    space(0);
    toggleWrap(false);
    toggleHints(true);
    toggleGhost(true);
};

const KEYS = ['prefs_title', 'prefs_fontsize', 'prefs_fontsize_value', 'prefs_spacing', 'prefs_spacing_value',
    'prefs_smaller', 'prefs_larger', 'prefs_less', 'prefs_more', 'prefs_wrap', 'prefs_reset', 'prefs_wrap_on',
    'prefs_wrap_off', 'prefs_hints', 'prefs_hints_on', 'prefs_hints_off', 'prefs_ghost', 'prefs_ghost_on', 'prefs_ghost_off'];

let strings = null;

/**
 * Strings, loaded once.
 *
 * @returns {Promise<Object<string, string>>}
 */
const loadStrings = async() => {
    if (!strings) {
        const values = await getStrings(KEYS.map((key) => ({key, component})));
        strings = Object.fromEntries(KEYS.map((key, i) => [key, values[i]]));
    }
    return strings;
};

/** The live region of the page that says the changes. */
let live = null;

/**
 * Say a text to screen readers (a polite live region of the page, made once).
 *
 * @param {string} text
 */
const say = (text) => {
    if (!live || !live.isConnected) {
        live = document.createElement('div');
        live.className = 'visually-hidden sr-only';
        live.setAttribute('aria-live', 'polite');
        live.setAttribute('role', 'status');
        document.body.append(live);
    }
    // The same text twice in a row would not be said again.
    live.textContent = '';
    setTimeout(() => {
        live.textContent = text;
    }, 50);
};

/**
 * What a change is, as screen readers say it.
 *
 * @param {Object<string, string>} s strings
 * @param {{fontSize: number, spacing: number, wrap: boolean, hints: boolean, ghost: boolean}} prefs
 * @param {string} what
 * @returns {string}
 */
export const describe = (s, prefs, what) => {
    if (what === 'fontSize') {
        return `${s.prefs_fontsize}: ${s.prefs_fontsize_value.replace('{$a}', String(prefs.fontSize))}`;
    }
    if (what === 'spacing') {
        return `${s.prefs_spacing}: ${s.prefs_spacing_value.replace('{$a}', String(prefs.spacing))}`;
    }
    if (what === 'ghost') {
        return prefs.ghost ? s.prefs_ghost_on : s.prefs_ghost_off;
    }
    if (what === 'hints') {
        return prefs.hints ? s.prefs_hints_on : s.prefs_hints_off;
    }
    return prefs.wrap ? s.prefs_wrap_on : s.prefs_wrap_off;
};

/** Whether the changes are said already. */
let saying = false;

/**
 * Say each change of the settings to screen readers, from the keys of an editor or from a menu. Only the first call
 * of a page does something.
 */
export const announceChanges = () => {
    if (saying) {
        return;
    }
    saying = true;
    onPrefsChange(async(prefs, what) => {
        const s = await loadStrings();
        say(describe(s, prefs, what));
    });
};

/**
 * A small button.
 *
 * @param {string} text
 * @param {string} label
 * @param {function(): void} action
 * @returns {HTMLButtonElement}
 */
const smallButton = (text, label, action) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-outline-secondary btn-sm';
    b.textContent = text;
    b.setAttribute('aria-label', label);
    b.title = label;
    b.addEventListener('click', action);
    return b;
};

/**
 * The Editor settings button and its menu, for a toolbar: font size and line spacing with minus and plus, word wrap,
 * back to the defaults. Escape closes the menu and gives the focus back to the button.
 *
 * @returns {Promise<HTMLElement>} the button with its menu, in an inline wrapper
 */
export const settingsButton = async() => {
    const s = await loadStrings();
    announceChanges();
    const wrapper = document.createElement('span');
    wrapper.className = 'tiny_codelab-prefs';
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'btn btn-secondary btn-sm';
    setIcon(toggle, 'settings', s.prefs_title);
    toggle.setAttribute('aria-expanded', 'false');
    const menu = document.createElement('div');
    menu.className = 'tiny_codelab-prefs-menu';
    menu.setAttribute('role', 'group');
    menu.setAttribute('aria-label', s.prefs_title);
    menu.hidden = true;
    menu.id = `tiny_codelab-prefs-${Math.random().toString(36).slice(2)}`;
    toggle.setAttribute('aria-controls', menu.id);

    const row = (labelText, value, minus, plus) => {
        const r = document.createElement('div');
        r.className = 'tiny_codelab-prefs-row';
        const label = document.createElement('span');
        label.className = 'tiny_codelab-prefs-label';
        label.textContent = labelText;
        const shown = document.createElement('span');
        shown.className = 'tiny_codelab-prefs-value';
        r.append(label, minus, shown, plus);
        return {r, shown, value};
    };
    const size = row(s.prefs_fontsize, () => s.prefs_fontsize_value.replace('{$a}', String(getPrefs().fontSize)),
        smallButton('A−', s.prefs_smaller, () => zoom(-1)), smallButton('A+', s.prefs_larger, () => zoom(1)));
    const spacing = row(s.prefs_spacing, () => s.prefs_spacing_value.replace('{$a}', String(getPrefs().spacing)),
        smallButton('−', s.prefs_less, () => space(-1)), smallButton('+', s.prefs_more, () => space(1)));
    const wrapLabel = document.createElement('label');
    wrapLabel.className = 'tiny_codelab-prefs-row form-check';
    const wrap = document.createElement('input');
    wrap.type = 'checkbox';
    wrap.className = 'form-check-input me-1';
    wrap.addEventListener('change', () => toggleWrap(wrap.checked));
    wrapLabel.append(wrap, document.createTextNode(s.prefs_wrap));
    const hintsLabel = document.createElement('label');
    hintsLabel.className = 'tiny_codelab-prefs-row form-check';
    const hints = document.createElement('input');
    hints.type = 'checkbox';
    hints.className = 'form-check-input me-1';
    hints.addEventListener('change', () => toggleHints(hints.checked));
    hintsLabel.append(hints, document.createTextNode(s.prefs_hints));
    const reset = smallButton(s.prefs_reset, s.prefs_reset, resetPrefs);
    const ghostLabel = document.createElement('label');
    ghostLabel.className = 'tiny_codelab-prefs-row form-check';
    const ghost = document.createElement('input');
    ghost.type = 'checkbox';
    ghost.className = 'form-check-input me-1';
    ghost.addEventListener('change', () => toggleGhost(ghost.checked));
    ghostLabel.append(ghost, document.createTextNode(s.prefs_ghost));

    menu.append(size.r, spacing.r, wrapLabel, hintsLabel, ghostLabel, reset);

    const update = () => {
        size.shown.textContent = size.value();
        spacing.shown.textContent = spacing.value();
        wrap.checked = getPrefs().wrap;
        hints.checked = getPrefs().hints;
        ghost.checked = getPrefs().ghost;
    };
    update();
    onPrefsChange(() => {
        if (!toggle.isConnected) {
            return;
        }
        update();
    });

    const close = (focus) => {
        menu.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
        if (focus) {
            toggle.focus();
        }
    };
    toggle.addEventListener('click', () => {
        const open = menu.hidden;
        menu.hidden = !open;
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) {
            // Under the button towards the side with room: the menu is about 16rem wide.
            menu.classList.toggle('tiny_codelab-prefs-menu-left', toggle.getBoundingClientRect().right < 16 * 16);
            menu.querySelector('button')?.focus();
        }
    });
    wrapper.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !menu.hidden) {
            e.preventDefault();
            e.stopPropagation();
            close(true);
        }
    });
    wrapper.addEventListener('focusout', (e) => {
        if (!menu.hidden && e.relatedTarget && !wrapper.contains(e.relatedTarget)) {
            close(false);
        }
    });
    wrapper.append(toggle, menu);
    return wrapper;
};
