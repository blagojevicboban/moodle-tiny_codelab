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
 * Tests of the inlay hints: names of parameters in calls and the values of a step.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {keptTypes, leavesTypesOut, mask, parameterHints, valuesText} from '../amd/src/inlay-lazy.js';

const labels = (lang, code) => parameterHints(lang, code).map((h) => `${h.line}:${h.column}:${h.label}`);

test('strings and comments are masked', () => {
    assert.equal(mask('x = "a(b" # c(d)', 'python'), 'x = "   "       ');
    assert.equal(mask('f(1); // g(2, 3)', 'c'), 'f(1);           ');
});

test('Python calls get the names of the parameters', () => {
    const code = 'def area(width, height, unit="cm"):\n    return width * height\n\nprint(area(3, 4))\nx = area(2, height=5)\n';
    assert.deepEqual(labels('python', code), ['4:12:width:', '4:15:height:', '5:10:width:']);
});

test('a hint is not shown when the argument has the name already, or for one parameter', () => {
    const code = 'def add(a, b):\n    return a + b\ndef sq(x):\n    return x * x\nprint(add(a, 2), sq(3))\n';
    assert.ok(!labels('python', code).some((l) => l.endsWith('a:')));
    assert.ok(!labels('python', code).some((l) => l.endsWith('x:')));
});

test('self and starred parameters are skipped, calls inside strings are ignored', () => {
    const code = 'def f(self, a, *rest):\n    pass\ns = "f(1, 2)"\nf(1, 2, 3)\n';
    assert.deepEqual(labels('python', code), ['4:6:a:']);
});

test('C functions: the definition and a prototype are not calls', () => {
    const code = 'int power(int base, int exp);\nint power(int base, int exp) {\n    return 1;\n}\nint main() {\n    int r = power(2, 10);\n    return 0;\n}\n';
    assert.deepEqual(labels('c', code), ['6:19:base:', '6:22:exp:']);
});

test('JavaScript functions and arrows', () => {
    const code = 'function mix(a, b) { return a + b; }\nconst scale = (n, k) => n * k;\nmix(1, 2);\nscale(3, 4);\n';
    assert.deepEqual(labels('javascript', code), ['3:5:a:', '3:8:b:', '4:7:n:', '4:10:k:']);
});

test('Java methods with overloads give no hints', () => {
    const code = 'static int f(int a, int b) { return a; }\nstatic int f(int a, int b, int c) { return a; }\nint x = f(1, 2);\n';
    assert.deepEqual(labels('java', code), []);
});

test('other languages give no hints', () => {
    assert.deepEqual(parameterHints('pascal', 'procedure p(a, b);'), []);
});

test('the values of the variables of a line', () => {
    assert.equal(valuesText('python', 'total = total + price * 2', {total: '10', price: '3', other: '1'}), 'total = 10, price = 3');
    assert.equal(valuesText('python', 'print("total")', {total: '10'}), '');
    assert.equal(valuesText('python', 'x = 1', null), '');
    assert.equal(valuesText('c', 'a = obj.price;', {price: '3', a: '1'}), 'a = 1');
});

test('types are asked for only where the program leaves one out', () => {
    assert.ok(leavesTypesOut('csharp', ['int a = 1;', 'var b = 2;']));
    assert.ok(leavesTypesOut('csharp', ['list.ForEach(x => Show(x));']));
    assert.ok(leavesTypesOut('java', ['list.forEach(x -> show(x));']));
    assert.ok(leavesTypesOut('cpp', ['for (auto x : v) {']));
    assert.ok(!leavesTypesOut('java', ['int variable = 1; // var x', 'String s = "var x";']));
    assert.ok(!leavesTypesOut('cpp', ['int automatic = 1;']));
    assert.ok(!leavesTypesOut('javascript', ['var x = 1;']));
});

test('type hints follow their lines while the program changes', () => {
    const items = [{line: 1, column: 6, label: ': int'}, {line: 3, column: 6, label: ': string'}];
    const before = ['var a = 1;', 'x();', 'var b = "";'];
    const lines = (after) => keptTypes(items, before, after).map((t) => `${t.line}${t.label}`);
    assert.deepEqual(lines(before), ['1: int', '3: string']);
    assert.deepEqual(lines(['var a = 1;', '', 'x();', 'y();', 'var b = "";']), ['1: int', '5: string']);
    assert.deepEqual(lines(['var a = 1;', 'var b = "";']), ['1: int', '2: string']);
    assert.deepEqual(lines(['var ab = 1;', 'x();', 'var b = "";']), ['3: string']);
    assert.deepEqual(lines(['']), []);
    assert.deepEqual(keptTypes([{line: 2, column: 6, label: ': int'}], ['a', 'a'], ['a']), []);
});
