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
 * Unit tests for tiny_codelab/zip: CRC-32 and the archive read back as an unzip program reads it.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {crc32, makeZip} from '../amd/src/zip-lazy.js';

const bytes = (text) => new TextEncoder().encode(text);

/**
 * Read a stored ZIP archive from its central directory, as unzip programs do, and check each local header.
 *
 * @param {Uint8Array} zip
 * @returns {Array<{name: string, text: string, crc: number, flags: number, time: number, date: number}>}
 */
const readZip = (zip) => {
    const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
    const end = zip.length - 22;
    assert.equal(view.getUint32(end, true), 0x06054b50, 'end of central directory');
    const count = view.getUint16(end + 10, true);
    let at = view.getUint32(end + 16, true);
    assert.equal(at + view.getUint32(end + 12, true), end, 'central directory ends where the end record starts');
    const decoder = new TextDecoder();
    const files = [];
    for (let i = 0; i < count; i++) {
        assert.equal(view.getUint32(at, true), 0x02014b50, 'central header');
        const size = view.getUint32(at + 20, true);
        const nameLength = view.getUint16(at + 28, true);
        const local = view.getUint32(at + 42, true);
        const name = decoder.decode(zip.subarray(at + 46, at + 46 + nameLength));
        assert.equal(view.getUint32(local, true), 0x04034b50, 'local header');
        assert.equal(view.getUint16(local + 8, true), 0, 'stored');
        assert.equal(view.getUint32(local + 14, true), view.getUint32(at + 16, true), 'same CRC in both headers');
        const data = zip.subarray(local + 30 + nameLength, local + 30 + nameLength + size);
        assert.equal(crc32(data), view.getUint32(at + 16, true), `CRC of ${name}`);
        files.push({name, text: decoder.decode(data), crc: view.getUint32(at + 16, true),
            flags: view.getUint16(at + 8, true), time: view.getUint16(at + 12, true), date: view.getUint16(at + 14, true)});
        at += 46 + nameLength;
    }
    return files;
};

test('crc32 has the values of the standard', () => {
    assert.equal(crc32(bytes('')), 0);
    assert.equal(crc32(bytes('123456789')), 0xCBF43926);
    assert.equal(crc32(bytes('The quick brown fox jumps over the lazy dog')), 0x414FA339);
});

test('the files come back with their names, texts and UTF-8', () => {
    const files = [
        {name: 'index.html', text: '<h1>Zdravo, svete!</h1>\n'},
        {name: 'style.css', text: 'h1 { color: #c00; }'},
        {name: 'app.js', text: 'console.log("čćžšđ ЖЏ 日本");'},
        {name: 'prazan.txt', text: ''},
    ];
    const zip = makeZip(files, new Date(2026, 11, 1, 14, 30, 20));
    const read = readZip(zip);
    assert.deepEqual(read.map((f) => [f.name, f.text]), files.map((f) => [f.name, f.text]));
    read.forEach((f) => {
        assert.equal(f.flags, 0x0800, 'UTF-8 names');
        // 14:30:20 and 2026-12-01 in the MS-DOS form.
        assert.equal(f.time, (14 << 11) | (30 << 5) | 10);
        assert.equal(f.date, ((2026 - 1980) << 9) | (12 << 5) | 1);
    });
});

test('names are made safe and kept apart', () => {
    const read = readZip(makeZip([
        {name: '../../etc/passwd', text: 'a'},
        {name: 'src\\Main.java', text: 'b'},
        {name: 'app.js', text: 'c'},
        {name: 'APP.js', text: 'd'},
        {name: '', text: 'e'},
    ]));
    assert.deepEqual(read.map((f) => f.name), ['etc/passwd', 'src/Main.java', 'app.js', 'APP-2.js', 'file5.txt']);
});

test('an empty list is an empty archive', () => {
    const zip = makeZip([]);
    assert.equal(zip.length, 22);
    assert.deepEqual(readZip(zip), []);
});
