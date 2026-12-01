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
 * A printed copy of the code of an example, for pages printed as worksheets.
 *
 * The code on the page is in an editor in a frame (at most 30 lines are shown, in the colours of the editor's theme),
 * and the original block is hidden with the hidden attribute, which Bootstrap hides with !important. So the viewer gets
 * a plain copy of its code: hidden on the screen, the only part of the viewer shown when the page is printed (the
 * print rules in styles.css). The copy is filled again just before printing, so it has the code as the reader has it.
 *
 * @module     tiny_codelab/print
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** Class of a viewer that has a printed copy: in print, only the copy of its children is shown. */
export const PRINTABLE_CLASS = 'tiny_codelab-printable';

/** Class of the printed copy. */
export const COPY_CLASS = 'tiny_codelab-printcode';

/**
 * Add a printed copy of the code to a viewer.
 *
 * @param {HTMLElement} root the viewer; in print, its other children are hidden
 * @param {function(): (string|Array<{name: string, text: string}>)} code the code now: the program, or its files (a
 *     name over each file)
 * @returns {{update: function(): void, remove: function(): void}} fill the copy now; take the copy and the listener away
 */
export const addPrintCopy = (root, code) => {
    const copy = document.createElement('div');
    copy.className = COPY_CLASS;
    const update = () => {
        const value = code();
        const files = Array.isArray(value) ? value : [{name: '', text: String(value ?? '')}];
        copy.replaceChildren(...files.flatMap((file) => {
            const pre = document.createElement('pre');
            pre.textContent = file.text.replace(/\s+$/, '');
            if (!file.name || files.length < 2) {
                return [pre];
            }
            const name = document.createElement('div');
            name.className = `${COPY_CLASS}-name`;
            name.textContent = file.name;
            return [name, pre];
        }));
    };
    update();
    root.classList.add(PRINTABLE_CLASS);
    root.append(copy);
    window.addEventListener('beforeprint', update);
    return {
        update,
        remove: () => {
            window.removeEventListener('beforeprint', update);
            copy.remove();
            root.classList.remove(PRINTABLE_CLASS);
        },
    };
};
