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
 * Unit tests of the condition and the pass of a breakpoint (tiny_codelab/monaco).
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {breakpointRule} from '../amd/src/monaco.js';

test('the pass of a breakpoint is a whole number from 1 to a million', () => {
    assert.deepEqual(breakpointRule(' i == 5 ', '3'), {condition: 'i == 5', hits: 3});
    assert.deepEqual(breakpointRule(undefined, undefined), {condition: '', hits: 1});
    for (const [given, hits] of [['', 1], ['0', 1], ['-4', 1], ['x', 1], ['2.9', 2], [1e9, 1000000]]) {
        assert.equal(breakpointRule('', given).hits, hits, String(given));
    }
    assert.equal(breakpointRule('x'.repeat(300), 1).condition.length, 200);
});
