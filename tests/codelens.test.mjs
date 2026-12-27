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
 * Tests of finding the entry point for the CodeLens.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {entryLine, pageLinks} from '../amd/src/codelens-lazy.js';

const at = (lang, code) => entryLine(lang, code.split('\n'));

test('C and C++ main', () => {
    assert.equal(at('c', '#include <stdio.h>\n\nint main(void) {\n    return 0;\n}'), 3);
    assert.equal(at('cpp', 'void f();\nint main() {}'), 2);
});

test('Java and C# main', () => {
    assert.equal(at('java', 'class A {\n    public static void main(String[] a) {\n    }\n}'), 2);
    assert.equal(at('csharp', 'class A {\n    static void Main() {}\n}'), 2);
    assert.equal(at('csharp', 'class A {\n    static async Task Main() {}\n}'), 2);
});

test('Python main guard, only at the start of the line', () => {
    assert.equal(at('python', 'def f():\n    pass\n\nif __name__ == "__main__":\n    f()'), 4);
    assert.equal(at('python', 'x = 1\n    if __name__ == "__main__":\n'), 0);
});

test('a comment or a string is not an entry point', () => {
    assert.equal(at('c', '// int main() {\nint x;'), 0);
    assert.equal(at('java', 'String s = "public static void main(";'), 0);
});

test('no entry point and other languages', () => {
    assert.equal(at('python', 'print(1)'), 0);
    assert.equal(at('javascript', 'function main() {}'), 0);
    assert.equal(at('sql', 'select 1'), 0);
});

test('links of the page: with a text, a function and a line of the program', () => {
    const run = () => null;
    const good = {line: 2, title: 'Run the tests: 1', run};
    const lens = {links: (lines, lang) => [good, {line: 9, title: 'x', run}, {line: 1, title: '', run}, {line: 1, title: lang}]};
    assert.deepEqual(pageLinks(lens, ['a', 'b'], 'python'), [good]);
    assert.deepEqual(pageLinks({run}, ['a'], 'python'), []);
    assert.deepEqual(pageLinks(null, ['a'], 'python'), []);
});
