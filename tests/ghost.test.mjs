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
 * Tests of the inline completions of a line.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {suggest} from '../amd/src/ghost-lazy.js';

const s = (lang, before, after = '') => suggest(lang, before, after);

test('Python: the colon that ends a header', () => {
    assert.equal(s('python', 'if x > 3'), ':');
    assert.equal(s('python', '    for i in range(10)'), ':');
    assert.equal(s('python', 'def f(a, b)'), ':');
    assert.equal(s('python', 'else'), ':');
    assert.equal(s('python', 'while name != "q"'), ':');
});

test('Python: no colon where the line is not finished or has one', () => {
    assert.equal(s('python', 'if x >'), null);
    assert.equal(s('python', 'if x and'), null);
    assert.equal(s('python', 'if x > 3:'), null);
    assert.equal(s('python', 'if (x > 3'), null);
    assert.equal(s('python', 'x = 3'), null);
});

test('Python: counting loop, def and the main guard', () => {
    assert.equal(s('python', 'for i in'), ' range(');
    assert.equal(s('python', 'for i in '), 'range(');
    assert.equal(s('python', 'for i in range('), 'n):');
    assert.equal(s('python', 'def main('), '):');
    assert.equal(s('python', 'if __name__'), ' == "__main__":');
    assert.equal(s('python', 'if __name__ == '), '"__main__":');
});

test('C-like: the brace after a header and the frame of a loop', () => {
    assert.equal(s('c', 'if (x > 3)'), ' {');
    assert.equal(s('java', '    while (i < n)'), ' {');
    assert.equal(s('cpp', 'for (int i = 0;'), ' i < n; i++) {');
    assert.equal(s('cpp', 'for (int i = 0; '), 'i < n; i++) {');
    assert.equal(s('csharp', 'for (int i = 0; i < n;'), ' i++) {');
    assert.equal(s('javascript', 'for (let k = 0; k < len; '), 'k++) {');
    assert.equal(s('c', '} else'), ' {');
});

test('C-like: main with its parameters', () => {
    assert.equal(s('c', 'int main('), 'void) {');
    assert.equal(s('java', '    public static void main('), 'String[] args) {');
    assert.equal(s('csharp', 'static void Main('), 'string[] args) {');
});

test('nothing after text, in an empty line, or in another language', () => {
    assert.equal(s('python', 'if x > 3', ')'), null);
    assert.equal(s('python', '   '), null);
    assert.equal(s('sql', 'select'), null);
    assert.equal(s('c', 'if (x > 3) {'), null);
    assert.equal(s('c', 'if (f(x)'), null);
});
