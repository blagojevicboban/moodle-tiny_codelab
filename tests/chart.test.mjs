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
 * Tests of tiny_codelab/chart: the packages a Python program imports, its strings left out, and chart file names.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {neededPackages, stripStrings, chartFileName, imageSource, MAX_CHARTS, MAX_CHART_SIZE} from '../amd/src/chart-lazy.js';

test('imports of matplotlib, numpy and pandas in their usual forms', () => {
    assert.deepEqual(neededPackages('import matplotlib.pyplot as plt\nplt.plot([1, 2])'), ['matplotlib']);
    assert.deepEqual(neededPackages('from matplotlib import pyplot\n'), ['matplotlib']);
    assert.deepEqual(neededPackages('import numpy as np, pandas as pd'), ['numpy', 'pandas']);
    assert.deepEqual(neededPackages('def f():\n    import numpy\n    return numpy.zeros(3)'), ['numpy']);
    assert.deepEqual(neededPackages('from scipy.stats import norm'), ['scipy']);
    assert.deepEqual(neededPackages('import math, random\nprint(math.pi)'), []);
});

test('an import in a string or a comment is not one', () => {
    assert.deepEqual(neededPackages('print("import matplotlib")\n# import numpy\ns = """\nimport pandas\n"""'), []);
    assert.deepEqual(neededPackages("x = 'from numpy import array'"), []);
    assert.equal(stripStrings('a = "x # y" # comment\nb = 1'), 'a = "" \nb = 1');
    assert.equal(stripStrings("s = 'it\\'s'\nimport numpy"), 's = ""\nimport numpy');
});

test('file names of charts and the limits', () => {
    assert.equal(chartFileName('Sales 2026: by month', 1, 'svg'), 'Sales-2026-by-month.svg');
    assert.equal(chartFileName('Čvorovi i grane', 2, 'png'), 'Cvorovi-i-grane.png');
    assert.equal(chartFileName('', 3, 'png'), 'chart-3.png');
    assert.equal(chartFileName('!!!', 4, 'svg'), 'chart-4.svg');
    assert.equal(MAX_CHARTS, 10);
    assert.equal(MAX_CHART_SIZE, 2 * 1024 * 1024);
});

test('images a program made: a data address for a PNG or SVG file, nothing for the rest', () => {
    const png = {name: 'a.png', text: '', size: 9, type: 'image/png', data: 'iVBORw0KGgoAAAA='};
    assert.equal(imageSource(png), 'data:image/png;base64,iVBORw0KGgoAAAA=');
    assert.equal(imageSource({...png, data: undefined}), '');
    assert.equal(imageSource({...png, data: 'PHN2Zz4='}), '');
    assert.equal(imageSource({...png, data: 'iVBORw0KGgo" onload="x'}), '');
    const text = '<svg xmlns="http://www.w3.org/2000/svg"></svg>';
    assert.equal(imageSource({name: 'b.SVG', text, size: text.length}),
        `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`);
    assert.equal(imageSource({name: 'b.svg', text, size: 70000}), '');
    assert.equal(imageSource({name: 'b.svg', text, size: 70000, type: 'image/svg+xml', data: 'PHN2Zz4='}),
        'data:image/svg+xml;base64,PHN2Zz4=');
    assert.equal(imageSource({name: 'b.svg', text: 'no image', size: 8}), '');
    assert.equal(imageSource({name: 'b.txt', text, size: text.length}), '');
});
