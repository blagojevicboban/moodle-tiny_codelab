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
 * A small ZIP writer for the files of an example: the files are stored without compression (an example is a few
 * kilobytes of text), with their CRC-32 and UTF-8 names, so every unzip program and the file managers of Windows,
 * macOS and Linux open it. No library.
 *
 * @module     tiny_codelab/zip-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

let crcTable = null;

/**
 * CRC-32 (IEEE 802.3) of some bytes, as ZIP needs it.
 *
 * @param {Uint8Array} bytes
 * @returns {number} unsigned 32-bit value
 */
export const crc32 = (bytes) => {
    if (!crcTable) {
        crcTable = new Uint32Array(256);
        for (let n = 0; n < 256; n++) {
            let c = n;
            for (let k = 0; k < 8; k++) {
                // eslint-disable-next-line no-bitwise
                c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
            }
            crcTable[n] = c;
        }
    }
    let crc = 0xFFFFFFFF;
    for (const b of bytes) {
        // eslint-disable-next-line no-bitwise
        crc = crcTable[(crc ^ b) & 0xFF] ^ (crc >>> 8);
    }
    // eslint-disable-next-line no-bitwise
    return (crc ^ 0xFFFFFFFF) >>> 0;
};

/**
 * Date and time of a file in the MS-DOS form of ZIP (local time, two-second steps).
 *
 * @param {Date} date
 * @returns {{time: number, date: number}}
 */
const dosTime = (date) => ({
    // eslint-disable-next-line no-bitwise
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    // eslint-disable-next-line no-bitwise
    date: ((Math.max(date.getFullYear(), 1980) - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
});

/**
 * A safe name of a file in the archive: no folders above it, no backslashes, no empty name.
 *
 * @param {string} name
 * @param {number} index
 * @returns {string}
 */
const entryName = (name, index) => {
    const parts = String(name || '').replace(/\\/g, '/').split('/').filter((p) => p && p !== '.' && p !== '..');
    return parts.join('/') || `file${index + 1}.txt`;
};

/**
 * Make a ZIP archive of some files: texts, or bytes of binary files.
 *
 * @param {Array<{name: string, text?: string, bytes?: Uint8Array}>} files
 * @param {Date} [date] the time of the files (now)
 * @returns {Uint8Array}
 */
export const makeZip = (files, date = new Date()) => {
    const encoder = new TextEncoder();
    const {time, date: day} = dosTime(date);
    const locals = [];
    const centrals = [];
    let offset = 0;
    const seen = new Set();
    files.forEach((file, index) => {
        let name = entryName(file.name, index);
        // Two tabs with the same name would overwrite each other when unpacked.
        for (let n = 2; seen.has(name.toLowerCase()); n++) {
            name = entryName(file.name, index).replace(/(\.[^./]*)?$/, `-${n}$1`);
        }
        seen.add(name.toLowerCase());
        const nameBytes = encoder.encode(name);
        const data = file.bytes || encoder.encode(String(file.text ?? ''));
        const crc = crc32(data);
        const local = new DataView(new ArrayBuffer(30));
        local.setUint32(0, 0x04034b50, true);
        local.setUint16(4, 20, true); // Version needed: 2.0.
        local.setUint16(6, 0x0800, true); // The name is UTF-8.
        local.setUint16(8, 0, true); // Stored.
        local.setUint16(10, time, true);
        local.setUint16(12, day, true);
        local.setUint32(14, crc, true);
        local.setUint32(18, data.length, true);
        local.setUint32(22, data.length, true);
        local.setUint16(26, nameBytes.length, true);
        local.setUint16(28, 0, true);
        locals.push(new Uint8Array(local.buffer), nameBytes, data);

        const central = new DataView(new ArrayBuffer(46));
        central.setUint32(0, 0x02014b50, true);
        central.setUint16(4, 20, true); // Made by: 2.0, MS-DOS attributes.
        central.setUint16(6, 20, true);
        central.setUint16(8, 0x0800, true);
        central.setUint16(10, 0, true);
        central.setUint16(12, time, true);
        central.setUint16(14, day, true);
        central.setUint32(16, crc, true);
        central.setUint32(20, data.length, true);
        central.setUint32(24, data.length, true);
        central.setUint16(28, nameBytes.length, true);
        central.setUint32(42, offset, true);
        centrals.push(new Uint8Array(central.buffer), nameBytes);
        offset += 30 + nameBytes.length + data.length;
    });
    const centralSize = centrals.reduce((sum, part) => sum + part.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, centralSize, true);
    end.setUint32(16, offset, true);
    const parts = [...locals, ...centrals, new Uint8Array(end.buffer)];
    const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
    let at = 0;
    parts.forEach((part) => {
        out.set(part, at);
        at += part.length;
    });
    return out;
};

/**
 * Let the browser save a ZIP archive of some files.
 *
 * @param {Array<{name: string, text?: string, bytes?: Uint8Array}>} files
 * @param {string} filename name of the archive
 */
export const downloadZip = (files, filename) => {
    const url = URL.createObjectURL(new Blob([makeZip(files)], {type: 'application/zip'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
};
