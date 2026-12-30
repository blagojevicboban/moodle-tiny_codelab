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
 * Unit tests for tiny_codelab/hexview-lazy, and for binary files in a block, in the check of the dialog, in the ZIP
 * archive and in the worker of Python.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {fromBase64, fromHex, hexLines, isBinary, numberLines, readableText, readUpload, runnerFile, toBase64,
    toHex} from '../amd/src/hexview-lazy.js';
import {filesProblem} from '../amd/src/common.js';
import {filesOf} from '../amd/src/embed.js';
import {crc32, makeZip} from '../amd/src/zip-lazy.js';

const all = Uint8Array.from({length: 256}, (_, i) => i);

test('bytes to base64 and hexadecimal digits, and back', () => {
    const large = Uint8Array.from({length: 65536}, (_, i) => i % 251);
    for (const bytes of [new Uint8Array(0), all, large]) {
        assert.deepEqual(fromBase64(toBase64(bytes)), bytes);
        assert.deepEqual(fromHex(toHex(bytes)), bytes);
        assert.equal(toBase64(bytes), Buffer.from(bytes).toString('base64'));
    }
    assert.equal(toHex(all).split('\n')[1], '10 11 12 13 14 15 16 17 18 19 1A 1B 1C 1D 1E 1F');
    assert.deepEqual(fromHex('48656c'), fromHex('48 65\n6C'));
    assert.equal(fromHex('4'), null);
    assert.equal(fromHex('4G'), null);
    assert.equal(fromBase64('%%').length, 0);
});

test('text or bytes, by the rule of the runner', () => {
    const bytes = (...values) => Uint8Array.from(values);
    assert.equal(isBinary(bytes()), false);
    assert.equal(isBinary(new TextEncoder().encode('Žaba 1\t2\r\n')), false);
    assert.equal(isBinary(bytes(5, 0, 0, 0)), true);
    assert.equal(isBinary(bytes(0xE8, 0x61)), true);
});

test('the lines of the view: offset, 16 bytes, characters', () => {
    const lines = hexLines(all);
    assert.equal(lines.length, 16);
    assert.equal(lines[4], '00000040  40 41 42 43 44 45 46 47  48 49 4A 4B 4C 4D 4E 4F  @ABCDEFGHIJKLMNO');
    assert.equal(lines[15].slice(-16), '.'.repeat(16));
    // A short last line keeps the characters in their column.
    const short = hexLines(Uint8Array.from([72, 105, 0]));
    assert.equal(short[0].indexOf('Hi.'), lines[4].indexOf('@ABC'));
    assert.deepEqual(hexLines(all, 254), [`000000FE  FE FF${' '.repeat(45)}..`]);
    assert.deepEqual(hexLines(new Uint8Array(0)), []);
    assert.deepEqual(hexLines(Uint8Array.from([...Array(8).fill(65), 66]), 0, 8),
        ['00000000  41 41 41 41 41 41 41 41   AAAAAAAA', '00000008  42                        B']);
});

test('the bytes as int32, float and double, little-endian, from a chosen byte', () => {
    // A record of C: {int n; float x; double y;}, then two bytes more.
    const buffer = Buffer.alloc(18);
    buffer.writeInt32LE(-7, 0);
    buffer.writeFloatLE(0.1, 4);
    buffer.writeDoubleLE(2.5, 8);
    buffer[17] = 255;
    const bytes = new Uint8Array(buffer);
    const cells = (type, from) => numberLines(bytes, type, from).map((line) => line.trim().split(/\s{2,}/));
    assert.equal(cells('int32')[0][1], '-7');
    assert.deepEqual(cells('int32')[1], ['00000010', '00 FF']);
    assert.equal(cells('float', 4)[0][1], '0.1');
    assert.equal(cells('double', 8)[0][1], '2.5');
    // Also for bytes that are a part of a larger buffer.
    assert.equal(numberLines(bytes.subarray(8, 16), 'double')[0].trim().split(/\s+/)[1], '2.5');
});

test('files: for the runner, to read, chosen on the computer', async() => {
    const file = {name: 'a.bin', text: 'AAH/', encoding: 'base64'};
    assert.deepEqual(runnerFile(file), {name: 'a.bin', encoding: 'base64', data: 'AAH/'});
    assert.deepEqual(runnerFile({name: 'a.txt', text: 'x'}), {name: 'a.txt', text: 'x'});
    assert.match(readableText(file), /^00000000 {2}00 01 FF/);
    assert.equal(readableText({text: 'x'}), 'x');
    const upload = (name, bytes) => readUpload(new File([bytes], name));
    assert.deepEqual(await upload('Моји подаци.dat', Uint8Array.from([1, 0])),
        {name: '___________.dat', text: 'AQA=', encoding: 'base64'});
    assert.deepEqual(await upload('ocene-2ž.txt', 'pet'), {name: 'ocene_2z.txt', text: 'pet'});
    assert.equal((await upload(`${'a'.repeat(60)}.bin`, 'x')).name.length, 40);
    assert.equal(await upload('a.bin', new Uint8Array(65537)), null);
});

test('a block with a binary file', () => {
    const file = {nodeName: 'PRE', textContent: 'AAH/\nAAE=\n', nextElementSibling: null};
    const classes = ['codelab-file', 'codelab-file-a-bin', 'codelab-base64'];
    file.classList = Object.assign([...classes], {contains: (c) => classes.includes(c)});
    const [{element, ...found}] = filesOf({nextElementSibling: file});
    assert.equal(element, file);
    assert.deepEqual(found, {name: 'a.bin', text: 'AAH/AAE=', encoding: 'base64'});
});

test('the dialog measures the bytes and refuses bad digits', () => {
    const file = (size) => [{name: 'a.bin', encoding: 'base64', text: toBase64(new Uint8Array(size))}];
    assert.equal(filesProblem(file(65536)), null);
    assert.deepEqual(filesProblem(file(65537)), {key: 'filetoolarge', a: 'a.bin'});
    assert.deepEqual(filesProblem([{name: 'a.bin', text: '', encoding: 'base64', bad: true}]), {key: 'badhex', a: 'a.bin'});
});

test('the ZIP archive has the bytes of a binary file', () => {
    const zip = makeZip([{name: 'a.bin', bytes: all}]);
    assert.equal(new DataView(zip.buffer).getUint32(14, true), crc32(all));
    assert.deepEqual(zip.subarray(30 + 5, 30 + 5 + 256), all);
});
