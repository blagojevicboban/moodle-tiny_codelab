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
 * Binary files of a program: their bytes in base64 and in hexadecimal digits, the choice between text and bytes, and the
 * view of the bytes after a run (offset, 16 bytes, their characters; or the same bytes as int32, float or double).
 *
 * A binary file is kept as {name, text, encoding: 'base64'}: its text is the base64 of its bytes. A text file has no
 * encoding, as before.
 *
 * @module     tiny_codelab/hexview-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** Type of a binary file after a run (CodeLab runner 0.48.0, Python in the browser). */
export const BINARY_TYPE = 'application/octet-stream';

/** Largest binary file, in bytes (as the runner allows). */
export const MAX_BINARY_SIZE = 65536;

/** Strings of the view, for the consoles that show files after a run. */
export const HEX_KEYS = ['hexsize', 'hexas', 'hexbytes', 'hexfrom', 'hexof', 'hexcut', 'downloadfile'];

const ROW = 16;

/** Ways to read the bytes as numbers: the size of one, how many are in a row, the width of a column, the reader. */
const NUMBERS = {
    int32: {size: 4, columns: 4, width: 13, read: (view, at) => String(view.getInt32(at, true))},
    'float': {size: 4, columns: 4, width: 16, read: (view, at) => String(Number(view.getFloat32(at, true).toPrecision(7)))},
    'double': {size: 8, columns: 2, width: 26, read: (view, at) => String(view.getFloat64(at, true))},
};

/**
 * The bytes of a base64 text; white space in it is allowed.
 *
 * @param {string} base64
 * @returns {Uint8Array} empty when the text is not valid
 */
export const fromBase64 = (base64) => {
    try {
        return Uint8Array.from(atob(String(base64).replace(/\s+/g, '')), (c) => c.charCodeAt(0));
    } catch (e) {
        return new Uint8Array(0);
    }
};

/**
 * Bytes in base64.
 *
 * @param {Uint8Array} bytes
 * @returns {string}
 */
export const toBase64 = (bytes) => {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 8192) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    }
    return btoa(binary);
};

/**
 * The bytes of a text of hexadecimal digits: 48 65 6C, with or without white space.
 *
 * @param {string} text
 * @returns {?Uint8Array} null when it is something else
 */
export const fromHex = (text) => {
    const digits = String(text).replace(/\s+/g, '');
    if (digits.length % 2 || !/^[0-9a-f]*$/i.test(digits)) {
        return null;
    }
    return Uint8Array.from(digits.match(/../g) || [], (pair) => parseInt(pair, 16));
};

const hex = (n, width = 2) => n.toString(16).toUpperCase().padStart(width, '0');

/**
 * Bytes as hexadecimal digits, 16 bytes in a line.
 *
 * @param {Uint8Array} bytes
 * @returns {string}
 */
export const toHex = (bytes) => {
    const lines = [];
    for (let at = 0; at < bytes.length; at += ROW) {
        lines.push([...bytes.subarray(at, at + ROW)].map((b) => hex(b)).join(' '));
    }
    return lines.join('\n');
};

/**
 * Whether bytes are no text: they are not UTF-8, or have control characters that no text has (the same rule as in the
 * CodeLab runner).
 *
 * @param {Uint8Array} bytes
 * @returns {boolean}
 */
export const isBinary = (bytes) => {
    try {
        // eslint-disable-next-line no-control-regex
        return /[\x00-\x06\x0E-\x1A\x1C-\x1F]/.test(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
    } catch (e) {
        return true;
    }
};

/**
 * The lines of a view of bytes: the offset, 16 bytes and their characters (a dot for the others).
 *
 * @param {Uint8Array} bytes
 * @param {number} [from] first byte
 * @param {number} [size] bytes in a line (8 where two views stand side by side)
 * @returns {string[]}
 */
export const hexLines = (bytes, from = 0, size = ROW) => {
    const lines = [];
    for (let at = from; at < bytes.length; at += size) {
        const row = [...bytes.subarray(at, at + size)];
        const digits = row.map((b, i) => (i === ROW / 2 ? ' ' : '') + hex(b)).join(' ').padEnd(size * 3);
        const letters = row.map((b) => (b >= 0x20 && b < 0x7F ? String.fromCharCode(b) : '.')).join('');
        lines.push(`${hex(at, 8)}  ${digits}  ${letters}`);
    }
    return lines;
};

/**
 * The lines of a view of bytes as numbers, little-endian as in C and C# on a PC: the offset and the numbers. Bytes at the
 * end that are too few for a number are left as hexadecimal digits.
 *
 * @param {Uint8Array} bytes
 * @param {string} type int32, float or double
 * @param {number} [from] first byte
 * @returns {string[]}
 */
export const numberLines = (bytes, type, from = 0) => {
    const {size, columns, width, read} = NUMBERS[type];
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const lines = [];
    for (let at = from; at < bytes.length; at += size * columns) {
        const cells = [];
        for (let i = at; i < Math.min(at + size * columns, bytes.length); i += size) {
            cells.push(i + size <= bytes.length ? read(view, i) : [...bytes.subarray(i)].map((b) => hex(b)).join(' '));
        }
        lines.push(`${hex(at, 8)}  ${cells.map((cell) => cell.padStart(width)).join('')}`);
    }
    return lines;
};

/**
 * The text of a file to read: a binary file as its bytes.
 *
 * @param {{text: string, encoding?: string}} file
 * @returns {string}
 */
export const readableText = (file) => (file.encoding ? hexLines(fromBase64(file.text)).join('\n') : file.text);

/**
 * An input file as the CodeLab runner takes it: a binary file without a text, so that an older runner refuses it instead
 * of writing the base64 into the file.
 *
 * @param {{name: string, text: string, encoding?: string}} file
 * @returns {Object}
 */
export const runnerFile = ({name, text, encoding}) => (encoding ? {name, encoding, data: text} : {name, text});

/**
 * A file the teacher chose on the computer, as a file of a block: its name with _ for the characters a name cannot have.
 *
 * @param {File} file
 * @returns {Promise<?{name: string, text: string, encoding?: string}>} null when it is too large
 */
export const readUpload = async(file) => {
    if (file.size > MAX_BINARY_SIZE) {
        return null;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const dot = file.name.lastIndexOf('.');
    const clean = (part) => part.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9_]/g, '_');
    const ending = dot > 0 && dot < file.name.length - 1 ? `.${clean(file.name.slice(dot + 1)).slice(0, 10)}` : '';
    const base = clean(ending ? file.name.slice(0, dot) : file.name).slice(0, 40 - ending.length) || 'file';
    const name = base + ending;
    return isBinary(bytes) ? {name, text: toBase64(bytes), encoding: 'base64'}
        : {name, text: new TextDecoder('utf-8', {ignoreBOM: true}).decode(bytes)};
};

/**
 * Start the download of bytes under a file name.
 *
 * @param {Uint8Array} bytes
 * @param {string} name
 */
const download = (bytes, name) => {
    const url = URL.createObjectURL(new Blob([bytes], {type: BINARY_TYPE}));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
};

let counter = 0;

/**
 * A field with its label.
 *
 * @param {string} text of the label
 * @param {HTMLElement} field
 * @returns {HTMLElement}
 */
const labelled = (text, field) => {
    const label = document.createElement('label');
    field.id = `tiny_codelab_hex_${++counter}`;
    label.htmlFor = field.id;
    label.textContent = text;
    const box = document.createElement('span');
    box.className = 'tiny_codelab-hex-field';
    box.append(label, field);
    return box;
};

/**
 * The view of a binary file: the bytes or the numbers in them, from a chosen byte, and the download of the file.
 *
 * @param {Object<string, string>} s strings, see HEX_KEYS
 * @param {{name: string, size: number, data: string}} file a file after a run (data: the bytes in base64)
 * @returns {HTMLElement}
 */
export const hexView = (s, {name, size, data}) => {
    const bytes = fromBase64(data || '');
    const root = document.createElement('div');
    root.className = 'tiny_codelab-hex';
    const type = document.createElement('select');
    type.className = 'form-select form-select-sm w-auto';
    for (const [value, text] of [['hex', s.hexbytes], ...Object.keys(NUMBERS).map((key) => [key, key])]) {
        type.append(new Option(text, value));
    }
    // A record of a file rarely starts with a double: the first byte to read is chosen too.
    const from = document.createElement('input');
    from.type = 'number';
    from.className = 'form-control form-control-sm';
    from.min = 0;
    from.max = Math.max(0, bytes.length - 1);
    from.value = 0;
    const pre = document.createElement('pre');
    pre.className = 'tiny_codelab-hex-bytes mb-1';
    pre.tabIndex = 0;
    pre.setAttribute('role', 'region');
    pre.setAttribute('aria-label', s.hexof.replace('{$a}', name));
    let row = ROW;
    const show = () => {
        const start = Math.min(Math.max(0, Math.floor(Number(from.value) || 0)), Math.max(0, bytes.length - 1));
        pre.textContent = (type.value === 'hex' ? hexLines(bytes, start, row) : numberLines(bytes, type.value, start)).join('\n');
    };
    // A narrow panel gets 8 bytes in a line, so that the characters beside them are seen without scrolling.
    let width = 0;
    const fit = () => {
        if (type.value === 'hex' && pre.offsetWidth) {
            row = ROW;
            show();
            row = pre.scrollWidth > pre.clientWidth ? ROW / 2 : ROW;
        }
        show();
    };
    new ResizeObserver(() => {
        if (pre.offsetWidth !== width) {
            width = pre.offsetWidth;
            fit();
        }
    }).observe(pre);
    type.addEventListener('change', fit);
    from.addEventListener('input', show);
    const bar = document.createElement('div');
    bar.className = 'tiny_codelab-hex-bar';
    bar.append(labelled(s.hexas, type), labelled(s.hexfrom, from));
    root.append(bar, pre);
    if (size > bytes.length) {
        // Only a part came from the server: half a file is not offered for download.
        const cut = document.createElement('div');
        cut.className = 'small';
        cut.textContent = s.hexcut.replace('{$a}', bytes.length);
        root.append(cut);
    } else {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn btn-sm btn-outline-secondary';
        button.textContent = s.downloadfile;
        button.addEventListener('click', () => download(bytes, name));
        bar.append(button);
    }
    show();
    return root;
};
