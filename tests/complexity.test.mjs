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
 * Tests of tiny_codelab/complexity: sizes, inputs, the growth that fits and the measuring loop.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {MAX_TIME_N, TIME_SIZES, classify, classifyTime, makeInput, measure, parseSizes, timePoints, timeText} from '../amd/src/complexity.js';

test('sizes: whole numbers, no repeats, sorted, limited', () => {
    assert.deepEqual(parseSizes('50 10, 20;10 x -3 0'), [10, 20, 50]);
    assert.deepEqual(parseSizes(''), []);
    assert.equal(parseSizes(Array.from({length: 30}, (_, i) => i + 1).join(' ')).length, 12);
});

test('inputs: n, random, sorted, reversed; the same each time', () => {
    const a = makeInput('{n}\n{random}', 5);
    assert.equal(a, makeInput('{n}\n{random}', 5));
    const [n, list] = a.split('\n');
    assert.equal(n, '5');
    const numbers = list.split(' ').map(Number);
    assert.equal(numbers.length, 5);
    assert.ok(numbers.every((x) => x >= 1 && x <= 1000));
    assert.deepEqual(makeInput('{sorted}', 5).split(' ').map(Number), [...numbers].sort((x, y) => x - y));
    assert.deepEqual(makeInput('{reversed}', 5).split(' ').map(Number), [...numbers].sort((x, y) => y - x));
});

test('the growth that fits', () => {
    const sizes = [10, 20, 50, 100, 200, 500];
    const of = (f) => sizes.map((n) => ({n, steps: Math.round(f(n))}));
    assert.equal(classify(of((n) => 3 * n + 7)).key, 'on');
    assert.equal(classify(of((n) => n * n / 2 + n)).key, 'on2');
    assert.equal(classify(of((n) => 4 * n * Math.log2(n))).key, 'onlogn');
    assert.equal(classify(of((n) => 5 * Math.log2(n) + 2)).key, 'ologn');
    assert.equal(classify(of(() => 12)).key, 'o1');
    assert.equal(classify(of((n) => n).slice(0, 2)), null);
});

test('measuring stops at the first size that fails', async() => {
    const seen = [];
    const count = async(stdin) => {
        const n = Number(stdin.split('\n')[0]);
        seen.push(n);
        return n > 50 ? {status: 'toolong', steps: 0, message: ''} : {status: 'ok', steps: n * 2, message: ''};
    };
    const {points, problem} = await measure(count, '{n}', [10, 50, 100, 200]);
    assert.deepEqual(seen, [10, 50, 100]);
    assert.deepEqual(points.map((p) => p.steps), [20, 100, null, null]);
    assert.equal(problem.n, 100);
});

// Milliseconds measured with real programs on the CodeLab runner.
const measured = {
    'cpp o1': ['unclear', '100:8.6 1000:8.5 2000:7.6 5000:7.6 10000:7.2 20000:8.3 50000:7.1 100000:8.0 200000:8.2 500000:7.3'],
    'cpp sum': ['on', '100:9.3 1000:8.2 2000:9.4 5000:10.1 10000:12.9 20000:11.9 50000:18.4 100000:28.7 200000:51.2 500000:121.6'],
    'cpp sort': ['on', '100:8.8 1000:8.7 2000:9.7 5000:10.6 10000:13.3 20000:17.5 50000:36.5 100000:61.9 200000:110.6 500000:351.8'],
    'cpp bubble sort': ['on2', '100:9.7 1000:17.0 2000:34.2 5000:220.4 10000:766.6 20000:4144.7'],
    'java sum': ['on', '100:61.1 200:61.4 500:62.4 1000:65.1 2000:64.7 5000:68.1 10000:76.9 20000:92.2 50000:144.8 100000:211.0 ' +
        '200000:329.7 500000:622.3'],
    'java sort': ['on', '100:59.3 200:60.6 500:62.1 1000:64.3 2000:65.6 5000:70.9 10000:83.6 20000:97.9 50000:141.5 ' +
        '100000:210.6 200000:321.0 500000:656.8'],
    'java bubble sort': ['on2', '100:57.2 200:59.1 500:63.7 1000:68.6 2000:68.3 5000:98.9 10000:225.1 20000:741.8 50000:4433.8'],
    'javascript sum': ['on', '100:109.2 200:109.9 500:120.7 1000:112.5 2000:109.1 5000:109.6 10000:111.0 20000:115.8 ' +
        '50000:131.9 100000:141.0 200000:169.0 500000:259.5'],
    'javascript sort': ['on', '100:112.7 200:113.3 500:112.0 1000:110.4 2000:112.0 5000:113.3 10000:114.8 20000:118.8 ' +
        '50000:139.3 100000:198.9 200000:257.4 500000:540.6'],
    'javascript bubble sort': ['on2', '100:129.3 200:124.3 500:124.9 1000:130.5 2000:139.3 5000:152.9 10000:292.9 ' +
        '20000:1005.8 50000:4777.2'],
    // The server was busy at the beginning.
    'javascript sum, disturbed': ['unclear', '100:562.9 1000:248.0 2000:149.8 5000:128.8 10000:127.7 20000:140.5 50000:149.3'],
};

test('the growth of measured times', () => {
    Object.entries(measured).forEach(([name, [key, text]]) => {
        const points = text.split(' ').map((pair) => pair.split(':').map(Number)).map(([n, steps]) => ({n, steps}));
        assert.equal(classifyTime(points).key, key, name);
    });
    const cubic = [100, 200, 500, 1000].map((n) => ({n, steps: 8 + n ** 3 / 1e6}));
    assert.equal(classifyTime(cubic).key, 'on3');
    // Brute force (2 to the power n) is none of the curves.
    const power = [5, 10, 15, 20, 25, 28].map((n) => ({n, steps: 8 + 2 ** n / 1e5}));
    assert.equal(classifyTime(power).key, 'unclear');
    assert.equal(classifyTime(cubic.slice(0, 2)), null);
});

test('the points of an answer of the runner, and what the reader is told', () => {
    const s = {cxlooks: 'like {$a}', cxlinear: 'n or n log n', cxon2: 'n2', cxslow: 'slow from {$a}', cxunclear: 'unclear',
        cxunknown: 'unknown', cxerror: 'stopped at {$a->n}: {$a->error}', 'status_runtime': 'an error', 'status_error': 'x'};
    const ok = (n, time) => ({n, status: 'ok', time});
    const slow = timePoints([ok(1, 0.0123), ok(2, 1.6), {n: 3, status: 'skipped'}, {n: 4, status: 'skipped'}]);
    assert.deepEqual(slow, {points: [{n: 1, steps: 12.3}, {n: 2, steps: 1600}, {n: 3, steps: null}, {n: 4, steps: null}],
        slow: 3, problem: null});
    assert.equal(timeText(slow, null, s), 'unknown slow from 3');
    const limit = timePoints([ok(1, 0.01), {n: 2, status: 'time'}, {n: 3, status: 'skipped'}]);
    assert.equal(limit.slow, 2);
    const failed = timePoints([ok(1, 0.01), {n: 2, status: 'runtime', message: 'Segmentation fault\n'}, {n: 3, status: 'skipped'}]);
    assert.deepEqual([failed.slow, failed.problem], [null, {n: 2, status: 'runtime', message: 'Segmentation fault'}]);
    assert.equal(timeText(failed, {key: 'unclear'}, s), 'stopped at 2: an error');
    assert.equal(timeText(failed, {key: 'on2'}, s), 'like n2 stopped at 2: an error');
    const all = timePoints([ok(1, 0.01)]);
    assert.equal(timeText(all, {key: 'on'}, s), 'like n or n log n');
    assert.equal(timeText(all, {key: 'on2'}, s), 'like n2');
    // Sizes on the server may be much bigger than in the browser.
    assert.deepEqual(parseSizes('10 200000'), [10]);
    assert.deepEqual(parseSizes('10 200000', MAX_TIME_N), [10, 200000]);
    assert.deepEqual(parseSizes(TIME_SIZES.join(' '), MAX_TIME_N), TIME_SIZES);
});
