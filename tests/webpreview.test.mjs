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
 * Unit tests for tiny_codelab/webpreview.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleHtml, buildHtmlDocument, errorPlace, WIDTHS} from '../amd/src/webpreview.js';

/**
 * The line of the page where a text is (the first one).
 *
 * @param {string} doc
 * @param {string} text
 * @returns {number}
 */
const lineOf = (doc, text) => doc.slice(0, doc.indexOf(text)).split('\n').length;

test('line map: a fragment with an unlinked script and style, and the preview bridge', () => {
    const html = '<h1>Hi</h1>\n<p id="x">text</p>\n<script>\nboom();\n</script>';
    const {doc, lines} = assembleHtml(html, [
        {name: 'style.css', text: 'h1 {\n  color: red;\n}'},
        {name: 'app.js', text: 'const a = 1;\nmissing();\n'},
    ], 'p1');
    assert.deepEqual(lines[lineOf(doc, 'missing();')], {file: 'app.js', line: 2});
    assert.deepEqual(lines[lineOf(doc, 'color: red')], {file: 'style.css', line: 2});
    assert.deepEqual(lines[lineOf(doc, 'boom();')], {file: 'index.html', line: 4});
    assert.deepEqual(lines[lineOf(doc, '<h1>Hi')], {file: 'index.html', line: 1});
    // The lines the preview adds (the bridge, the wrapper) belong to no file.
    assert.equal(lines[lineOf(doc, 'codelabPreviewId')], null);
    assert.equal(lines[1], null);
    assert.equal(lines.length, doc.split('\n').length + 1);
});

test('line map: a whole document with linked files keeps the lines of the main file after them', () => {
    const html = '<!DOCTYPE html>\n<html>\n<head>\n<link rel="stylesheet" href="style.css">\n</head>\n<body>\n' +
        '<script src="app.js"></script>\n<script>\nlate();\n</script>\n</body>\n</html>';
    const {doc, lines} = assembleHtml(html, [
        {name: 'style.css', text: 'a {}\nb {}\nc {}'},
        {name: 'app.js', text: 'one();\ntwo();\nthree();'},
        {name: 'extra.js', text: 'extra();'},
    ], 'p2', 'page.html');
    assert.deepEqual(lines[lineOf(doc, 'three();')], {file: 'app.js', line: 3});
    assert.deepEqual(lines[lineOf(doc, 'late();')], {file: 'page.html', line: 9});
    assert.deepEqual(lines[lineOf(doc, 'extra();')], {file: 'extra.js', line: 1});
    assert.deepEqual(lines[lineOf(doc, '</html>')], {file: 'page.html', line: 12});
    // The bridge goes right after <head>, the unlinked script before </body>.
    assert.ok(doc.indexOf('codelabPreviewId') > doc.indexOf('<head>'));
    assert.ok(doc.indexOf('extra();') < doc.indexOf('</body>'));
});

test('errorPlace: the first line of the stack that is in a file of the example', () => {
    const map = [null, null, {file: 'app.js', line: 7}, null, {file: 'index.html', line: 2}];
    assert.deepEqual(errorPlace([1, 3, 2, 4], map), {file: 'app.js', line: 7});
    assert.equal(errorPlace([1, 3, 99], map), null);
    assert.equal(errorPlace(undefined, map), null);
});

test('widths: phone and tablet in pixels, then the whole width', () => {
    assert.deepEqual(WIDTHS.map((w) => [w.key, w.width]), [['phone', 375], ['tablet', 768], ['desktop', 0]]);
});

test('buildHtmlDocument wraps an HTML fragment and injects unlinked CSS and JS companion files', () => {
    const doc = buildHtmlDocument('<h1>Zdravo</h1>', [
        {name: 'style.css', text: 'h1 { color: red; }'},
        {name: 'script.js', text: 'console.log("ok");'},
    ]);
    assert.match(doc, /<!DOCTYPE html>/);
    assert.match(doc, /<style>\nh1 \{ color: red; \}\n<\/style>/);
    assert.match(doc, /<script>\nconsole\.log\("ok"\);\n<\/script>/);
    assert.match(doc, /<h1>Zdravo<\/h1>/);
});

test('buildHtmlDocument inlines linked stylesheet and script tags without duplicating them', () => {
    const html = '<!DOCTYPE html><html><head><link rel="stylesheet" href="app.css"></head>' +
        '<body><p>Hi</p><script src="./app.js"></script></body></html>';
    const doc = buildHtmlDocument(html, [
        {name: 'app.css', text: 'p { margin: 0; }'},
        {name: 'app.js', text: 'const s = "</script>";'},
    ]);
    assert.equal((doc.match(/p \{ margin: 0; \}/g) || []).length, 1);
    assert.match(doc, /<\\\/script>/);
    assert.doesNotMatch(doc, /href="app\.css"/);
    assert.doesNotMatch(doc, /src="\.\/app\.js"/);
});
