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
 * Unit tests for tiny_codelab/print (the printed copy of the code of an example) and its print rules in styles.css.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {addPrintCopy, COPY_CLASS, PRINTABLE_CLASS} from '../amd/src/print.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * A small DOM: elements with children and classes, and a window with print listeners.
 *
 * @returns {{listeners: Map<string, Set<Function>>, element: function(string): Object}}
 */
const fakeDom = () => {
    const listeners = new Map();
    const element = (tag) => {
        const el = {
            tag, className: '', textContent: '', children: [], parent: null,
            classList: {
                set: new Set(),
                add(c) {
                    this.set.add(c);
                },
                remove(c) {
                    this.set.delete(c);
                },
                contains(c) {
                    return this.set.has(c);
                },
            },
            append(...items) {
                items.forEach((item) => {
                    item.parent = el;
                });
                el.children.push(...items);
            },
            replaceChildren(...items) {
                el.children = [];
                el.append(...items);
            },
            remove() {
                if (el.parent) {
                    el.parent.children = el.parent.children.filter((c) => c !== el);
                    el.parent = null;
                }
            },
        };
        return el;
    };
    globalThis.document = {createElement: element};
    globalThis.window = {
        addEventListener: (type, fn) => listeners.set(type, (listeners.get(type) || new Set()).add(fn)),
        removeEventListener: (type, fn) => listeners.get(type)?.delete(fn),
    };
    return {listeners, element};
};

test('the copy has the code as it is when the page is printed', () => {
    const {listeners, element} = fakeDom();
    try {
        const viewer = element('div');
        let code = 'print(1)\n\n';
        const copy = addPrintCopy(viewer, () => code);
        assert.ok(viewer.classList.contains(PRINTABLE_CLASS));
        const box = viewer.children[0];
        assert.equal(box.className, COPY_CLASS);
        assert.equal(box.children.length, 1);
        assert.equal(box.children[0].tag, 'pre');
        assert.equal(box.children[0].textContent, 'print(1)');

        code = 'print(2)';
        listeners.get('beforeprint').forEach((fn) => fn());
        assert.equal(box.children[0].textContent, 'print(2)');

        copy.remove();
        assert.equal(viewer.children.length, 0);
        assert.equal(viewer.classList.contains(PRINTABLE_CLASS), false);
        assert.equal(listeners.get('beforeprint').size, 0);
    } finally {
        delete globalThis.document;
        delete globalThis.window;
    }
});

test('several files: the name over each file, one file without its name', () => {
    const {element} = fakeDom();
    try {
        const viewer = element('div');
        addPrintCopy(viewer, () => [{name: 'index.html', text: '<p>Hi</p>'}, {name: 'app.js', text: 'go();'}]);
        const box = viewer.children[0];
        assert.deepEqual(box.children.map((c) => [c.tag, c.textContent]),
            [['div', 'index.html'], ['pre', '<p>Hi</p>'], ['div', 'app.js'], ['pre', 'go();']]);
        assert.equal(box.children[0].className, `${COPY_CLASS}-name`);

        const single = element('div');
        addPrintCopy(single, () => [{name: 'main.py', text: 'x = 1'}]);
        assert.deepEqual(single.children[0].children.map((c) => c.tag), ['pre']);
    } finally {
        delete globalThis.document;
        delete globalThis.window;
    }
});

test('styles.css: the copy only in print, the tools hidden in print, no !important', () => {
    const css = readFileSync(join(root, 'styles.css'), 'utf8');
    assert.equal(css.includes('!important'), false);
    const print = css.slice(css.indexOf('@media print'));
    assert.ok(css.indexOf('.tiny_codelab-printcode {\n    display: none;') < css.indexOf('@media print'));
    for (const selector of ['.tiny_codelab-printable > :not(.tiny_codelab-printcode)', '.tiny_codelab-console',
        '.tiny_codelab-icon-button.btn', '.tiny_codelab-printcode {\n        display: block;', 'break-inside: avoid']) {
        assert.ok(print.includes(selector), `missing in @media print: ${selector}`);
    }
});
