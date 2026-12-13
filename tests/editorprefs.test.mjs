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
 * Unit tests for tiny_codelab/editorprefs: the shared editor settings, their steps, storage and announcements.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';

// A browser storage with remembered settings, before the module reads it.
const stored = new Map([['tiny_codelab_zoom', '18'], ['tiny_codelab_spacing', '7'], ['tiny_codelab_wrap', '1']]);
globalThis.window = {localStorage: {getItem: (k) => stored.get(k) ?? null, setItem: (k, v) => stored.set(k, v)}};

const {getPrefs, zoom, space, toggleWrap, resetPrefs, onPrefsChange, lineHeightFor, describe, FONT_SIZE, ZOOM_SIZES,
    SPACINGS} = await import('../amd/src/editorprefs.js');

test('the remembered settings are read; an unknown spacing is normal', () => {
    assert.deepEqual(getPrefs(), {fontSize: 18, spacing: 1, wrap: true, hints: true, ghost: true});
});

test('font size and spacing go in steps, stop at the ends, are stored and told', () => {
    const changes = [];
    const stop = onPrefsChange((prefs, what) => changes.push([what, prefs[what]]));
    zoom(1);
    assert.equal(getPrefs().fontSize, 20);
    assert.equal(stored.get('tiny_codelab_zoom'), '20');
    zoom(100);
    assert.equal(getPrefs().fontSize, ZOOM_SIZES[ZOOM_SIZES.length - 1]);
    zoom(100);
    space(1);
    space(1);
    assert.equal(getPrefs().spacing, 1.5);
    assert.equal(stored.get('tiny_codelab_spacing'), '1.5');
    space(-100);
    assert.equal(getPrefs().spacing, SPACINGS[0]);
    toggleWrap();
    assert.equal(getPrefs().wrap, false);
    toggleWrap(false);
    // A change to the same value is not told again.
    assert.deepEqual(changes, [['fontSize', 20], ['fontSize', 32], ['spacing', 1.25], ['spacing', 1.5],
        ['spacing', 1], ['wrap', false]]);
    stop();
    zoom(-1);
    assert.equal(changes.length, 6);
});

test('back to the defaults', () => {
    space(2);
    toggleWrap(true);
    resetPrefs();
    assert.deepEqual(getPrefs(), {fontSize: FONT_SIZE, spacing: 1, wrap: false, hints: true, ghost: true});
});

test('line height follows the font size and the spacing', () => {
    assert.equal(lineHeightFor(14), 19);
    assert.equal(lineHeightFor(14, 1.5), 29);
    assert.equal(lineHeightFor(28, 2), 76);
});

test('what screen readers hear', () => {
    const s = {prefs_fontsize: 'Font size', prefs_fontsize_value: '{$a} px', prefs_spacing: 'Line spacing',
        prefs_spacing_value: '{$a}x', prefs_wrap_on: 'Long lines are wrapped', prefs_wrap_off: 'Long lines are not wrapped'};
    assert.equal(describe(s, {fontSize: 16, spacing: 1, wrap: false}, 'fontSize'), 'Font size: 16 px');
    assert.equal(describe(s, {fontSize: 16, spacing: 1.25, wrap: false}, 'spacing'), 'Line spacing: 1.25x');
    assert.equal(describe(s, {fontSize: 16, spacing: 1, wrap: true}, 'wrap'), 'Long lines are wrapped');
});
