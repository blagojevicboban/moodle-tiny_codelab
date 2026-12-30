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
 * Tests of tiny_codelab/codetemplates: every template has code, a known key and a lang string.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {TEMPLATES, TEMPLATE_KEYS, templatesFor, filesToAdd} from '../amd/src/codetemplates-lazy.js';

const strings = readFileSync(new URL('../lang/en/tiny_codelab.php', import.meta.url), 'utf8');

test('templates of every language: known keys, code, input with a final newline', () => {
    for (const [lang, list] of Object.entries(TEMPLATES)) {
        for (const [key, t] of Object.entries(list)) {
            assert.ok(TEMPLATE_KEYS.includes(key), `${lang} ${key}`);
            assert.ok(t.code.trim().length > 20, `${lang} ${key}`);
            assert.ok(t.stdin === '' || t.stdin.endsWith('\n'), `${lang} ${key}`);
            assert.ok(!/\t/.test(t.code), `${lang} ${key} has tabs`);
        }
    }
    for (const key of TEMPLATE_KEYS) {
        assert.ok(strings.includes(`$string['tpl_${key}']`), key);
    }
});

test('the main languages have all templates, in order; SQL has database templates', () => {
    const progKeys = ['readarray', 'bubble', 'binary', 'matrix', 'record', 'recursion'];
    const ciphers = ['cipher_caesar', 'cipher_vigenere', 'cipher_transposition', 'cipher_playfair'];
    const topics = ['js_switch', 'js_loops', 'js_objects', 'js_strings', 'js_collections', 'js_date', 'js_async',
        'js_events', 'js_eventloop', 'js_server', 'js_api', 'js_npm', 'js_csvparse'];
    for (const lang of ['c', 'cpp', 'python', 'java', 'csharp']) {
        const more = {python: ['modules', 'csvfile'], csharp: ['cs_linq', 'cs_database']}[lang] || [];
        assert.deepEqual(templatesFor(lang).map((t) => t.key), [...progKeys, ...more, ...ciphers]);
    }
    assert.deepEqual(templatesFor('javascript').map((t) => t.key),
        [...progKeys, ...topics, 'modules', 'csvfile', ...ciphers]);
    for (const lang of ['php', 'pascal']) {
        assert.deepEqual(templatesFor(lang).map((t) => t.key), ['readarray', 'recursion', ...ciphers]);
    }
    assert.deepEqual(templatesFor('mysql').map((t) => t.key), ['sql_school', 'sql_library', 'sql_shop']);
});

/**
 * Run a JavaScript template with its input, or with another one.
 *
 * @param {string} key
 * @param {string} [stdin]
 * @returns {string[]} The lines it prints.
 */
const runJs = (key, stdin) => {
    const t = TEMPLATES.javascript[key];
    const dir = mkdtempSync(join(tmpdir(), 'codelab-tpl-'));
    try {
        writeFileSync(join(dir, 'main.js'), t.code);
        (t.files || []).forEach((f) => writeFileSync(join(dir, f.name), f.text));
        const out = execFileSync(process.execPath, ['main.js'], {cwd: dir, input: stdin ?? t.stdin, encoding: 'utf8'});
        return out.trimEnd().split('\n');
    } finally {
        rmSync(dir, {recursive: true, force: true});
    }
};

/**
 * The templates that need the NPM packages of the CodeLab runner (runner 0.33.0): they run here only when the packages
 * are found, for example with NODE_PATH=<runner>/vendor/npm/node_modules.
 */
const NPM_KEYS = ['js_npm', 'js_csvparse'];
const hasPackages = () => {
    try {
        const require = createRequire(import.meta.url);
        return ['lodash', 'dayjs', 'csv-parse/sync'].every((name) => require.resolve(name));
    } catch {
        return false;
    }
};
const noPackages = !hasPackages() && 'the NPM packages of the runner are not on NODE_PATH';

test('every JavaScript template runs with its input', () => {
    for (const {key} of templatesFor('javascript').filter(({key}) => noPackages === false || !NPM_KEYS.includes(key))) {
        assert.ok(runJs(key).join('').length > 0, key);
    }
    assert.deepEqual(runJs('bubble'), ['1 3 4 8 9']);
    assert.deepEqual(runJs('binary'), ['4']);
    assert.deepEqual(runJs('matrix'), ['6', '15']);
    assert.deepEqual(runJs('record'), ['Jelena 4.9']);
});

test('the HTTP server templates ask their own server and end', () => {
    assert.deepEqual(runJs('js_server'),
        ['/hello 200 Hello, world!', '/hello?name=Ana 200 Hello, Ana!', '/other 404 not found']);
    const one = '{"id":1,"title":"learn Node.js"}';
    const two = '{"id":2,"title":"write a server"}';
    assert.deepEqual(runJs('js_api'), [`GET 200 [${one}]`, `POST 201 ${two}`, 'POST 400 {"error":"the body is not JSON"}',
        `GET 200 [${one},${two}]`]);
});

test('the NPM package templates use only the packages of the white list', () => {
    for (const key of NPM_KEYS) {
        const used = [...TEMPLATES.javascript[key].code.matchAll(/require\('([^'.][^']*)'\)/g)].map((m) => m[1]);
        assert.ok(used.length > 0, key);
        for (const name of used) {
            assert.match(name, /^(lodash|dayjs|csv-parse(\/sync)?|fs)$/, key);
        }
    }
});

test('the NPM package templates print their results', {skip: noPackages}, () => {
    assert.deepEqual(runJs('js_npm'), ['math: homework, exercises', 'physics: report', 'programming: project', 'subjects: 3',
        'exercises 07.12.2026 in 1 days', 'report 08.12.2026 in 2 days', 'homework 10.12.2026 in 4 days',
        'project 20.12.2026 in 14 days', 'a week later: 2026-12-13']);
    assert.deepEqual(runJs('js_csvparse'),
        ['Ana 4.67', 'Marko 3.67', 'Jelena 4.67', 'best: Ana', 'written: grades_average.csv']);
});

test('the event loop template prints in the order its numbers say, and its timer is stopped', () => {
    const lines = runJs('js_eventloop');
    assert.deepEqual(lines.slice(0, 6).map((line) => line[0]), ['1', '2', '3', '4', '5', '6']);
    assert.deepEqual(lines.slice(6), ['tick 1', 'tick 2', 'tick 3', 'the timer is stopped, the program ends']);
});

test('ciphers: known results, and decryption gives the text back', () => {
    assert.deepEqual(runJs('cipher_caesar', '3\nAttack at dawn, xyz!\n'),
        ['Dwwdfn dw gdzq, abc!', 'Attack at dawn, xyz!']);
    assert.deepEqual(runJs('cipher_vigenere', 'LEMON\nATTACKATDAWN\n'), ['LXFOPVEFRNHR', 'ATTACKATDAWN']);
    assert.deepEqual(runJs('cipher_transposition', 'ZEBRAS\nWe are discovered. Flee at once\n'),
        ['EVLNACDTESEAROFODEECWIREE', 'WEAREDISCOVEREDFLEEATONCE']);
    assert.deepEqual(runJs('cipher_playfair', 'playfair example\nHide the gold in the tree stump\n'),
        ['BMODZBXDNABEKUDMUIXMMOUVIF', 'HIDETHEGOLDINTHETREXESTUMP']);
});

test('C keeps its escapes (printf with a newline)', () => {
    assert.ok(TEMPLATES.c.readarray.code.includes('printf("%d %d %d\\n"'));
});

test('templates with files: names a block keeps, a module that is imported, a CSV that is read', () => {
    for (const list of Object.values(TEMPLATES)) {
        for (const t of Object.values(list)) {
            for (const f of t.files || []) {
                assert.match(f.name, /^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)?$/);
                assert.ok(f.text.endsWith('\n'), f.name);
            }
        }
    }
    assert.deepEqual(runJs('modules'), ['circle: 28.27', 'square around it: 36']);
    assert.deepEqual(runJs('csvfile'),
        ['name average', 'Ana 4.67', 'Marko 3.67', 'Jelena 4.67', 'written: grades_average.csv']);
});

test('the files of a template are added when their names are free and there is room', () => {
    const template = {files: [{name: 'a.js', text: '1\n'}, {name: 'b.js', text: '2\n'}]};
    assert.deepEqual(filesToAdd(template, [], 5).map((f) => f.name), ['a.js', 'b.js']);
    assert.deepEqual(filesToAdd(template, [{name: 'a.js'}], 5).map((f) => f.name), ['b.js']);
    assert.deepEqual(filesToAdd(template, [{name: 'x'}], 2).map((f) => f.name), ['a.js']);
    assert.deepEqual(filesToAdd({}, [], 5), []);
});
