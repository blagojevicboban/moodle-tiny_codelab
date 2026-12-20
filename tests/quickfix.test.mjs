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
 * Tests of the quick fixes: the one character a compiler names, the colon of a Python block.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {suggest} from '../amd/src/quickfix-lazy.js';

const at = (code) => {
    const lines = code.split('\n');
    return (n) => lines[n - 1] ?? '';
};

test('C#, Java and C++ messages name the missing character', () => {
    const lineAt = at('int x = 1\nint y;');
    assert.deepEqual(suggest('csharp', {message: '; expected', line: 1, column: 10}, lineAt),
        {line: 1, column: 10, text: ';'});
    assert.deepEqual(suggest('java', {message: "';' expected", line: 1, column: 10}, lineAt),
        {line: 1, column: 10, text: ';'});
    assert.deepEqual(suggest('cpp', {message: "expected ';' after expression", line: 1, column: 10}, lineAt),
        {line: 1, column: 10, text: ';'});
    assert.deepEqual(suggest('csharp', {message: ') expected', line: 1, column: 5}, lineAt),
        {line: 1, column: 5, text: ')'});
});

test('other messages and languages get no fix', () => {
    const lineAt = at('int x;');
    assert.equal(suggest('java', {message: 'cannot find symbol', line: 1, column: 1}, lineAt), null);
    assert.equal(suggest('rust', {message: "';' expected", line: 1, column: 1}, lineAt), null);
});

test('Python: the colon is added at the end of the block header', () => {
    const lineAt = at('x = 3\nif x > 2\n    print(x)');
    assert.deepEqual(suggest('python', {message: 'invalid syntax', line: 2, column: 8}, lineAt),
        {line: 2, column: 9, text: ':'});
    assert.deepEqual(suggest('python', {message: 'invalid syntax', line: 3, column: 1}, lineAt),
        {line: 2, column: 9, text: ':'});
});

test('Python: no colon when there is one, when brackets are open or the line is not a header', () => {
    assert.equal(suggest('python', {message: 'x', line: 1, column: 1}, at('if x > 2:')), null);
    assert.equal(suggest('python', {message: 'x', line: 1, column: 1}, at('if (x > 2')), null);
    assert.equal(suggest('python', {message: 'x', line: 1, column: 1}, at('x = 3 +')), null);
    assert.equal(suggest('python', {message: 'x', line: 1, column: 1}, at('if x == "a"')), null);
});

test('Python: else without a colon', () => {
    assert.deepEqual(suggest('python', {message: 'x', line: 1, column: 5}, at('else')),
        {line: 1, column: 5, text: ':'});
});
