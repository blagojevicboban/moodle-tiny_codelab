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
 * Unit tests for tiny_codelab/errorhint (explanations of Python, Java and C# errors). The messages are the output of
 * CPython 3.12 (the traceback of the Pyodide harness and of a runner), javac and java 21, and csc/dotnet 8 and mcs/mono.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {PYTHON, JAVA, CSHARP, parseErrors, hasErrorHint, errorLine, renderErrorHints,
    waitsTooLong} from '../amd/src/errorhint.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * A Python traceback of the harness, with the error on a line of the program.
 *
 * @param {number} line
 * @param {string} error
 * @returns {string}
 */
const traceback = (line, error) => `Traceback (most recent call last):
  File "<program>", line ${line}, in <module>
    x = f(a)
${error}`;

/**
 * A Python syntax error (format_exception_only of the harness).
 *
 * @param {number} line
 * @param {string} error
 * @returns {string}
 */
const syntax = (line, error) => `  File "<program>", line ${line}
    if x > 0
            ^
${error}`;

const PY = [
    ['indent_expected', syntax(2, "IndentationError: expected an indented block after 'if' statement on line 1")],
    ['indent_unexpected', syntax(2, 'IndentationError: unexpected indent')],
    ['indent_unindent', syntax(4, 'IndentationError: unindent does not match any outer indentation level')],
    ['indent_unindent', syntax(4, 'TabError: inconsistent use of tabs and spaces in indentation')],
    ['missing_colon', syntax(2, "SyntaxError: expected ':'")],
    ['unterminated_string', syntax(2, 'SyntaxError: unterminated string literal (detected at line 2)')],
    ['unclosed_bracket', syntax(2, "SyntaxError: '(' was never closed")],
    ['assign_compare', syntax(2, "SyntaxError: invalid syntax. Maybe you meant '==' or ':=' instead of '='?")],
    ['syntax', syntax(2, 'SyntaxError: invalid syntax')],
    ['unbound_local', traceback(2,
        "UnboundLocalError: cannot access local variable 'count' where it is not associated with a value")],
    ['name', traceback(2, "NameError: name 'totl' is not defined. Did you mean: 'total'?")],
    ['index', traceback(2, 'IndexError: list index out of range')],
    ['key', traceback(2, "KeyError: 'b'")],
    ['attribute', traceback(2, "AttributeError: 'str' object has no attribute 'append'")],
    ['type_concat', traceback(2, 'TypeError: can only concatenate str (not "int") to str')],
    ['type_args', traceback(2, 'TypeError: f() takes 1 positional argument but 2 were given')],
    ['type_not_callable', traceback(2, "TypeError: 'int' object is not callable")],
    ['value_int', traceback(2, "ValueError: invalid literal for int() with base 10: 'abc'")],
    ['zero_division', traceback(2, 'ZeroDivisionError: division by zero')],
    ['recursion', traceback(2, 'RecursionError: maximum recursion depth exceeded')],
    ['eof', traceback(2, 'EOFError: EOF when reading a line')],
];

const JAVA_SAMPLES = [
    ['semicolon', "Main.java:5: error: ';' expected\n        int x = 5\n                 ^\n1 error"],
    ['paren', "Main.java:5: error: ')' expected"],
    ['eof_parse', 'Main.java:5: error: reached end of file while parsing'],
    ['unclosed_string', 'Main.java:5: error: unclosed string literal'],
    ['symbol', 'Main.java:5: error: cannot find symbol\n        System.out.println(totl);\n                           ^\n' +
        '  symbol:   variable totl\n  location: class Main'],
    ['lossy', 'Main.java:5: error: incompatible types: possible lossy conversion from double to int'],
    ['incompatible', 'Main.java:5: error: incompatible types: String cannot be converted to int'],
    ['public_class', 'Prog.java:5: error: class Main is public, should be declared in a file named Main.java'],
    ['missing_return', 'Main.java:5: error: missing return statement'],
    ['not_initialized', 'Main.java:5: error: variable sum might not have been initialized'],
    ['already_defined', 'Main.java:5: error: variable x is already defined in method main(String[])'],
    ['non_static', 'Main.java:5: error: non-static method foo() cannot be referenced from a static context'],
    ['args_mismatch', 'Main.java:5: error: method add in class Main cannot be applied to given types;'],
    ['npe', 'Exception in thread "main" java.lang.NullPointerException: Cannot invoke "String.length()" because ' +
        '"<local1>" is null\n\tat Main.main(Main.java:5)'],
    ['index_bounds', 'Exception in thread "main" java.lang.ArrayIndexOutOfBoundsException: Index 5 out of bounds for ' +
        'length 5\n\tat Main.main(Main.java:5)'],
    ['arithmetic', 'Exception in thread "main" java.lang.ArithmeticException: / by zero\n\tat Main.main(Main.java:5)'],
    ['number_format', 'Exception in thread "main" java.lang.NumberFormatException: For input string: "abc"\n' +
        '\tat java.base/java.lang.NumberFormatException.forInputString(NumberFormatException.java:67)\n' +
        '\tat java.base/java.lang.Integer.parseInt(Integer.java:662)\n\tat Main.main(Main.java:5)'],
    ['number_format', 'Exception in thread "main" java.util.InputMismatchException\n' +
        '\tat java.base/java.util.Scanner.throwFor(Scanner.java:947)\n\tat Main.main(Main.java:5)'],
    ['no_input', 'Exception in thread "main" java.util.NoSuchElementException\n' +
        '\tat java.base/java.util.Scanner.throwFor(Scanner.java:945)\n\tat Main.main(Main.java:5)'],
    ['stack_overflow', 'Exception in thread "main" java.lang.StackOverflowError\n\tat Main.f(Main.java:5)'],
];

const CS_SAMPLES = [
    ['semicolon', '/tmp/x/Program.cs(5,23): error CS1002: ; expected'],
    ['brace', 'Program.cs(5,2): error CS1513: } expected'],
    ['paren', 'Program.cs(5,30): error CS1026: ) expected'],
    ['newline_const', 'Program.cs(5,27): error CS1010: Newline in constant'],
    ['name', "Program.cs(5,27): error CS0103: The name 'totl' does not exist in the current context"],
    ['convert', "Program.cs(5,17): error CS0029: Cannot implicitly convert type 'string' to 'int'"],
    ['explicit', "Program.cs(5,17): error CS0266: Cannot implicitly convert type 'double' to 'int'. An explicit " +
        'conversion exists (are you missing a cast?)'],
    ['return_paths', "Program.cs(5,16): error CS0161: 'Program.F(int)': not all code paths return a value"],
    ['unassigned', "Program.cs(5,27): error CS0165: Use of unassigned local variable 'sum'"],
    ['already_defined', "Program.cs(5,13): error CS0128: A local variable or function named 'x' is already defined in " +
        'this scope'],
    ['static', "Program.cs(5,9): error CS0120: An object reference is required for the non-static field, method, or " +
        "property 'Program.F()'"],
    ['no_member', "Program.cs(5,29): error CS1061: 'string' does not contain a definition for 'length'"],
    ['type_not_found', "Program.cs(5,9): error CS0246: The type or namespace name 'List<>' could not be found"],
    ['overload', "Program.cs(5,9): error CS1501: No overload for method 'F' takes 2 arguments"],
    ['null_ref', 'Unhandled exception. System.NullReferenceException: Object reference not set to an instance of an ' +
        'object.\n   at Program.Main() in /tmp/x/Program.cs:line 5'],
    ['index_range', 'Unhandled exception. System.IndexOutOfRangeException: Index was outside the bounds of the array.\n' +
        '   at Program.Main() in /tmp/x/Program.cs:line 5'],
    ['divide_zero', 'Unhandled exception. System.DivideByZeroException: Attempted to divide by zero.\n' +
        '   at Program.Main() in /tmp/x/Program.cs:line 5'],
    ['format', "Unhandled exception. System.FormatException: The input string 'abc' was not in a correct format.\n" +
        '   at System.Number.ThrowFormatException[TChar](ReadOnlySpan`1 value)\n' +
        '   at Program.Main() in /tmp/x/Program.cs:line 5'],
    ['arg_null', "Unhandled exception. System.ArgumentNullException: Value cannot be null. (Parameter 's')\n" +
        '   at Program.Main() in /tmp/x/Program.cs:line 5'],
    ['stack_overflow', 'Stack overflow.\nRepeat 19103 times:\n--------------------------------\n' +
        '   at Program.F(Int32)\n--------------------------------\n   at Program.Main() in /tmp/x/Program.cs:line 5'],
];

const EN = readFileSync(join(root, 'lang', 'en', 'tiny_codelab.php'), 'utf8');

for (const [name, prefix, table, samples] of [['Python', 'py', PYTHON, PY], ['Java', 'java', JAVA, JAVA_SAMPLES],
        ['C#', 'cs', CSHARP, CS_SAMPLES]]) {
    test(`${name}: every explanation has an English string and a real message`, () => {
        const keys = new Set(table.map((p) => p.key));
        for (const key of keys) {
            assert.ok(EN.includes(`$string['err_${prefix}_${key}']`), `missing lang string err_${prefix}_${key}`);
        }
        const covered = new Set();
        for (const [key, output] of samples) {
            const lang = {py: 'python', java: 'java', cs: 'csharp'}[prefix];
            for (const given of [lang, '']) {
                const hints = parseErrors(output, given);
                assert.equal(hints.length, 1, `expected 1 hint (${given || 'found'}) for: ${output}`);
                assert.equal(hints[0].lang, prefix);
                assert.equal(hints[0].key, key, `wrong key for: ${output}`);
                assert.ok(hints[0].line > 0, `no line for: ${output}`);
            }
            covered.add(key);
        }
        assert.deepEqual([...covered].sort(), [...keys].sort(), 'every explanation should have a sample');
    });
}

test('the line is the one of the program, not of the JDK or .NET', () => {
    assert.equal(parseErrors(JAVA_SAMPLES.find(([k]) => k === 'no_input')[1])[0].line, 5);
    assert.equal(parseErrors(CS_SAMPLES.find(([k]) => k === 'format')[1])[0].line, 5);
    assert.equal(errorLine(PY[0][1]), 2);
    assert.equal(errorLine("Main.java:7: error: ';' expected\nMain.java:9: error: missing return statement"), 7);
});

test('names from the message', () => {
    assert.equal(parseErrors(traceback(3, "NameError: name 'totl' is not defined"))[0].subject, 'totl');
    assert.equal(parseErrors(traceback(3, "AttributeError: 'list' object has no attribute 'add'"))[0].subject, 'add');
    assert.equal(parseErrors(JAVA_SAMPLES.find(([k]) => k === 'symbol')[1])[0].subject, 'totl');
    assert.equal(parseErrors("prog.cs(5,27): error CS0103: The name `totl' does not exist in the current context")[0]
        .subject, 'totl');
});

test('mono: one explanation for the exception printed twice', () => {
    const output = 'Unhandled Exception:\nSystem.FormatException: Input string was not in a correct format.\n' +
        '  at System.Number.ThrowOverflowOrFormatException (System.Boolean overflow, System.String overflowResourceKey)\n' +
        '[ERROR] FATAL UNHANDLED EXCEPTION: System.FormatException: Input string was not in a correct format.';
    assert.deepEqual(parseErrors(output, 'csharp'), [{lang: 'cs', key: 'format', line: 0, subject: ''}]);
});

test('several compiler errors: deduplicated and at most three', () => {
    const output = [
        "Main.java:3: error: ';' expected",
        "Main.java:3: error: ';' expected",
        'Main.java:4: error: cannot find symbol',
        '  symbol:   variable y',
        'Main.java:5: error: missing return statement',
        'Main.java:6: error: unclosed string literal',
        '4 errors',
    ].join('\n');
    assert.deepEqual(parseErrors(output, 'java'), [
        {lang: 'java', key: 'semicolon', line: 3, subject: ''},
        {lang: 'java', key: 'symbol', line: 4, subject: 'y'},
        {lang: 'java', key: 'missing_return', line: 5, subject: ''},
    ]);
});

test('no explanation for other languages, output or unknown errors', () => {
    assert.deepEqual(parseErrors(''), []);
    assert.equal(hasErrorHint("prog.c:4:15: error: expected ';' before 'return'"), false);
    assert.equal(hasErrorHint('ERROR 1146 (42S02) at line 1: Table \'cl_1.t\' doesn\'t exist'), false);
    assert.equal(hasErrorHint('Hello, world\n42'), false);
    assert.equal(hasErrorHint(traceback(2, "ModuleNotFoundError: No module named 'numpy'")), false);
    // A known language that is not explained here, and a Python error read as Java.
    assert.equal(hasErrorHint(traceback(2, 'IndexError: list index out of range'), 'c'), false);
    assert.equal(hasErrorHint(traceback(2, 'IndexError: list index out of range'), 'java'), false);
    assert.equal(hasErrorHint(traceback(2, 'IndexError: list index out of range'), 'python'), true);
});

test('the panel: title, line of the editor after the hidden lines, explanation with the name', async() => {
    // A small DOM: elements keep their children, buttons their click handler.
    const node = (tag) => ({tag, className: '', textContent: '', children: [], handlers: {},
        append(...items) {
            this.children.push(...items);
        },
        addEventListener(type, fn) {
            this.handlers[type] = fn;
        },
        get childElementCount() {
            return this.children.filter((c) => c.tag).length;
        }});
    globalThis.document = {createElement: node, createTextNode: (text) => ({textContent: text})};
    try {
        assert.equal(await renderErrorHints('Hello'), null);
        const clicked = [];
        const box = await renderErrorHints(traceback(7, "NameError: name 'totl' is not defined"),
            {lang: 'python', offset: 2, onLine: (line) => clicked.push(line)});
        assert.equal(box.tag, 'aside');
        assert.match(box.className, /tiny_codelab-errhints/);
        const [title, list] = box.children;
        // The stub of core/str gives back the keys.
        assert.equal(title.textContent, 'errhint_title');
        assert.equal(list.children.length, 1);
        const [badge, text] = list.children[0].children;
        assert.equal(badge.tag, 'button');
        badge.handlers.click();
        assert.deepEqual(clicked, [5]);
        assert.equal(text.textContent, 'err_py_name');
        // The explanation is also given to onNote with the line of the editor.
        const notes = [];
        await renderErrorHints(traceback(7, "NameError: name 'totl' is not defined"),
            {lang: 'python', offset: 2, onNote: (line, text) => notes.push([line, typeof text])});
        assert.deepEqual(notes, [[5, 'string']]);
        // Without the hidden lines (console of a Jobe run) no line number is shown.
        const plain = await renderErrorHints("Main.java:3: error: ';' expected", {lines: false});
        assert.equal(plain.children[1].children[0].children.length, 1);
    } finally {
        delete globalThis.document;
    }
});

test('a time limit is explained for Node.js only', () => {
    assert.equal(waitsTooLong('time', 'javascript'), true);
    assert.equal(waitsTooLong('time', 'typescript'), true);
    assert.equal(waitsTooLong('time', 'python'), false);
    assert.equal(waitsTooLong('runtime', 'javascript'), false);
    assert.ok(readFileSync(join(root, 'lang', 'en', 'tiny_codelab.php'), 'utf8').includes("$string['timehint_node']"));
});

