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
 * The keyboard shortcuts of the code editor, for the small help in the dialog. The keys are the same in every language;
 * the text of each is the language string "shortcut_<key>".
 *
 * @module     tiny_codelab/shortcuts-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** @type {Array<{key: string, keys: string[]}>} each key of a shortcut is shown on its own; "/" separates alternatives */
export const SHORTCUTS = [
    {key: 'comment', keys: ['Ctrl', '/']},
    {key: 'multicursor', keys: ['Alt', 'Click']},
    {key: 'nextmatch', keys: ['Ctrl', 'D']},
    {key: 'changeall', keys: ['Ctrl', 'F2']},
    {key: 'moveline', keys: ['Alt', '↑', '/', 'Alt', '↓']},
    {key: 'copyline', keys: ['Shift', 'Alt', '↓']},
    {key: 'fold', keys: ['Ctrl', 'Shift', '[', '/', 'Ctrl', 'Shift', ']']},
    {key: 'foldall', keys: ['Ctrl', 'K', 'Ctrl', '0']},
    {key: 'quickfix', keys: ['Ctrl', '.']},
    {key: 'find', keys: ['Ctrl', 'F']},
    {key: 'run', keys: ['Ctrl', 'Enter']},
    {key: 'wrap', keys: ['Alt', 'Z']},
    {key: 'zoom', keys: ['Ctrl', '+', '/', '-', '/', '0']},
];

/**
 * The rows for the template: the keys as a list of {key, plus} where the separators ("/") are not shown as keys.
 *
 * @param {string[]} texts the text of each shortcut, in the order of SHORTCUTS
 * @returns {Array<{text: string, keys: Array<{key: string, sep: boolean}>}>}
 */
export const shortcutRows = (texts) => SHORTCUTS.map((s, i) => ({
    text: texts[i],
    keys: s.keys.map((key) => ({key, sep: key === '/'})),
}));
