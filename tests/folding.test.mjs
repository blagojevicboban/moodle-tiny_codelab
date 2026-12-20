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
 * Tests of the folding of blocks with braces.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {braceRanges} from '../amd/src/folding-lazy.js';

test('a function folds from its header to the line before the closing brace', () => {
    const code = 'int main() {\n    int x = 1;\n    return x;\n}\n';
    assert.deepEqual(braceRanges(code), [{start: 1, end: 3}]);
});

test('nested blocks give one range each', () => {
    const code = 'void f() {\n  if (a) {\n    b();\n    c();\n  }\n}\n';
    assert.deepEqual(braceRanges(code), [{start: 2, end: 4}, {start: 1, end: 5}]);
});

test('braces in strings and comments are skipped', () => {
    const code = 'f("{");\n// {\n/* {\n */\ng(\'{\');\nh() {\n  x;\n  y;\n}\n';
    assert.deepEqual(braceRanges(code), [{start: 6, end: 8}]);
});

test('a block of one line or an empty block does not fold', () => {
    assert.deepEqual(braceRanges('if (a) { b(); }\nx() {\n}\n'), []);
});

test('a brace alone on its line folds with the line above', () => {
    const code = 'void f()\n{\n    a();\n    b();\n}\n';
    assert.deepEqual(braceRanges(code), [{start: 1, end: 4}]);
});

test('an unmatched closing brace is ignored', () => {
    assert.deepEqual(braceRanges('}\nf() {\n a;\n b;\n}\n'), [{start: 2, end: 4}]);
});
