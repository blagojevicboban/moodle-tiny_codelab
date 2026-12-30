# CodeLab for TinyMCE (tiny_codelab)

**Website:** [CodeLab on CodeLab Edu](https://codelabedu.com/) · [playground](https://play.codelabedu.com) · [free question packs](https://codelabedu.com/packs)

[![Moodle Plugin CI](https://github.com/blagojevicboban/moodle-tiny_codelab/actions/workflows/ci.yml/badge.svg)](https://github.com/blagojevicboban/moodle-tiny_codelab/actions/workflows/ci.yml)
[![Moodle](https://img.shields.io/badge/Moodle-4.5%20to%205.3-orange.svg)](https://moodle.org)
[![PHP](https://img.shields.io/badge/PHP-8.2%2B-purple.svg)](https://php.net)
[![License](https://img.shields.io/badge/License-GPL%20v3-blue.svg)](LICENSE)

**CodeLab** adds runnable program examples to Moodle. With this TinyMCE plugin, teachers insert an example into any text.
The example is written in the code editor of VS Code ([Monaco](https://microsoft.github.io/monaco-editor/)).
Readers can then edit and run it on the page (with [filter_codelab](https://github.com/blagojevicboban/moodle-filter_codelab)).

Languages (**26 programming languages plus HTML / CSS / JS**): **C**, **C++**, **Python**, **Java**, **C#**, **JavaScript** (Node.js), **Pascal**, **PHP**,
**MySQL (MariaDB)**, **HTML / CSS / JS** (sandboxed live preview in the browser), plus **TypeScript**, **Bash**, **Go**,
**Rust**, **R**, **Ruby**, **Lua**, **Kotlin**, **Perl**, **Octave**, **Julia**, **Scheme**, **Dart**, **Scala**,
**Elixir**, **Swift** and **Haskell** on the CodeLab runner (each offered automatically when installed on the server).

This plugin is also the core of the CodeLab plugins. The filter and the question type use its editor, its runner and its
Jobe client.

> Status: **stable**.

> **Live demo:** [demo.codelabedu.com](https://demo.codelabedu.com) (look around as a guest, or use `teacher` / `student` with password `Demo-2026`; reset every night)

> **Video:** [CodeLab for Moodle — Live Coding, Debugger, Memory View & Auto-Grading](https://youtu.be/gtgCy4W-2Dc)

![CodeLab for Moodle interactive demo](docs/screenshots/hero.gif)

## Screenshots

| Trees in Memory View | Weighted Graphs (Dijkstra) |
|---|---|
| ![Binary tree in memory view](docs/screenshots/binary-tree.png) | ![Graph Dijkstra in memory view](docs/screenshots/graph-dijkstra.png) |

| Browser matplotlib Charts | Class View (Projector Mode) |
|---|---|
| ![matplotlib in the browser](docs/screenshots/matplotlib-chart.png) | ![Class view projector mode](docs/screenshots/class-view-projector.png) |

| JavaScript with csv-parse and Files | NPM Packages (lodash & dayjs) |
|---|---|
| ![JavaScript with csv-parse and CSV files](docs/screenshots/js-npm-csv.png) | ![JavaScript with lodash and dayjs](docs/screenshots/js-npm-packages.png) |

![Multi-file Node.js modules](docs/screenshots/js-multifile-modules.png)

## Features

- **Code editor** with syntax highlighting, line numbers, brackets and search, as in VS Code.
  Zoom with Ctrl + mouse wheel or Ctrl + plus / minus, word wrap with Alt+Z, sticky scroll and coloured bracket pairs.
- **Tooltips** on the code: values of variables while stepping, help for beginners on keywords, operators and printf / scanf
  formats, and numbers in decimal, hexadecimal, binary and octal.
- **Panels below or beside the code**, as in VS Code: on a block at least 960 pixels wide the debugger, the variables,
  the input and the console of an example go to the right of the code by default. Two icon buttons in the toolbar choose
  the place (kept in the browser for all examples), and a bar between the columns changes the widths with the mouse or
  the arrow keys. Narrower blocks keep the panels below.
- **VS Code Themes**: Light (`vs`), Dark (`vs-dark`), High Contrast Dark (`hc-black`), and Auto detection.
- **Modern IDE Cards**: Clean card formatting in the TinyMCE editor with language badges and Run indicators.
- **Typing help** for every language:
  - keywords;
  - snippets (`main`, `for`, `if`...);
  - library functions with their parameters (`printf`, `Console.WriteLine`, `Math.`...);
  - members of strings, lists and `Scanner`.

  It can be turned off for a single example (for tests).
- **Python typing help from [Jedi](https://jedi.readthedocs.io)**, when Python in the browser is on:
  - completion of everything Python knows, also the methods of the reader's own variables;
  - the parameters of the reader's own functions while a call is typed;
  - syntax errors marked in the editor.

  Jedi runs in Pyodide in its own worker and loads when the reader first types. Until then, the help above is used.
- **C and C++ typing help** on the CodeLab runner 0.24.0 or newer (with clangd): the same four kinds of help as for C#
  below, checked with the standard (C99 to C23, C++11 to C++23) and the compiler profile of the example; the other
  files of a multi-file example are found by `#include "..."`. The beginner tooltips of level 1 stay beside them.
- **Java typing help** on the CodeLab runner 0.23.0 or newer: the same four kinds of help as for C# below, from the
  compiler of the runner's JDK (the one that runs and grades the programs), with the Javadoc of the JDK in the tooltips.
- **C# typing help from Roslyn** on the CodeLab runner 0.22.0 or newer (with the .NET 8 runtime):
  - completion of the real members of every .NET type and of the reader's own classes and variables;
  - the overloads and the parameters of a call while it is typed;
  - tooltips with the declaration and the documentation of .NET classes and methods;
  - errors and warnings of the compiler marked while typing, in the language of the page where Roslyn has it.

  The program is checked as C# 7.3 against .NET Framework 4.7.2, the API of Mono that runs and grades it, and is never
  run for this. One process on the runner serves all readers; the connection opens when a reader first types or points
  at the code. Without it, or with typing help off, the help above is used.
- **Types in the code** (runner 0.41.0 or newer): where a C#, Java, C or C++ program leaves out a type (`var`, `auto`, the
  parameters of a lambda), the editor shows it in grey after the name: `var list: List<int> = ...`. The types come when the
  reader clicks into the editor and a moment after they stop typing. *Show hints in the code* in the editor settings hides
  them; without typing help they are not shown.
- **Run** from the dialog with an input field. Programs are compiled and run on a
  [Jobe](https://github.com/trampgeek/jobe) server.
- **Python in the browser** ([Pyodide](https://pyodide.org)):
  - `input()` asks for the input while the program runs;
  - **Step** runs the program line by line and shows its variables;
  - **Stop** also ends an endless loop.

  It needs a browser with JavaScript Promise Integration (Chrome and Edge 137+). Other browsers use Jobe.
- **Default input** of an example: readers start from it.
- Rate limit of runs per user, and a size limit of programs.
- **Interface in 29 languages**: English, Serbian (Latin and Cyrillic), German, French, Spanish, Italian, Portuguese,
  Portuguese (Brazil), Polish, Croatian, Bosnian, Slovenian, Macedonian, Slovak, Czech, Turkish, Dutch, Russian,
  Ukrainian, Romanian, Hungarian, Bulgarian, Greek, Albanian, Japanese, Simplified Chinese, Korean and Arabic.
- **Accessibility**: Windows high contrast, more contrast and reduced motion are followed by every panel; screen readers
  hear the end of a run with the start of its output; the console, the trace table, the call tree and the memory view
  can be scrolled with the keyboard.

## Markup

An example is a `pre` element whose settings are class names, because Moodle's HTML cleaning keeps class names:

```html
<pre class="codelab codelab-lang-c codelab-run">#include <stdio.h> ...</pre>
<pre class="codelab-stdin">3 4</pre>
```

| Class | Meaning |
|---|---|
| `codelab-lang-…` | `c`, `cpp`, `python`, `java`, `csharp`, `javascript`, `pascal` or `php` |
| `codelab-run` | readers can edit and run the example (without it, the code is only shown) |
| `codelab-noassist` | no typing help, only syntax highlighting |
| `codelab-stdin` | the default input, in its own `pre` right after the example |
| `codelab-base64` | the file in this `pre` (`codelab-file codelab-file-data-bin`) is binary, its bytes are in base64 |

## Settings

*Site administration → Plugins → Text editors → TinyMCE editor → CodeLab*

| Setting | Default | Meaning |
|---|---|---|
| Server for running and grading | Automatic | *Automatic*: Jobe when it is set, otherwise the CodeLab runner, and the runner when Jobe does not answer; *Jobe*; *CodeLab runner* (no Jobe needed, runner 0.8.0+) |
| Test the servers | | Link to a page that checks Jobe and the runner: languages and versions, a program in each, and a benchmark of 10 runs sent together |
| Jobe server | (empty) | Address of the Jobe server, for example `https://jobe.example.org` |
| Jobe API key | (empty) | Key sent in the `X-API-KEY` header |
| State of the Jobe server | | Shows whether the server answers, its languages, and whether a test program is accepted |
| Languages | all | Languages teachers can choose; those the Jobe server does not have are left out (Python not, when it runs in the browser) |
| CPU time | 5 s | Time limit of one run |
| Python in the browser | on | Run Python with Pyodide in the reader's browser |
| Address of Pyodide | (empty: jsDelivr) | Folder with a copy of Pyodide on your own server |
| Runs per minute | 20 | Rate limit of runs per user |
| Address of the interactive server | (empty) | WebSocket address of a [CodeLab runner](https://github.com/blagojevicboban/codelab-runner), for example `wss://runner.example.org` |
| Secret of the interactive server | (empty) | The secret shared with the runner (`CODELAB_SECRET`) |
| State of the interactive server | | Shows whether the runner answers and its languages |
| Hosted runner: connection key | (empty) | Key given by the provider of a hosted runner; sets the address, the secret and the site id instead of the two settings above. The settings page then shows the plan and the monthly usage. Without a key, the button Get a free 30-day trial asks trial.codelabedu.com for one (the site address and the admin e-mail are sent only on that click) |

C and C++ are compiled without warnings as errors (`-w`) and with the maths library (`-lm`). The Visual Studio functions
`scanf_s`, `fscanf_s`, `sscanf_s`, `printf_s` and `fprintf_s` are mapped to the standard ones.

## Interactive programs (optional)

Jobe gets the whole input before the run and returns the output at the end, so a program cannot ask for its input while
it runs. With a [CodeLab runner](https://github.com/blagojevicboban/codelab-runner) beside Jobe, **Run** of C, C++, Java and C# programs keeps the
program running: the prompts appear in the console and the reader types the input line by line, as in a terminal
(*End of input* or Ctrl+D closes it). **Step** runs C and C++ line by line there (gdb on the runner): the line that
runs next is marked and the variables of the function are shown, as for Python. This works in the editor dialog, in examples (filter_codelab) and in the attempt of a
question (qtype_codelab). The text in the input field is sent first. Grading and *Run the tests* use the server of the
setting *Server for running and grading*: Jobe, or the runner itself (runner 0.8.0 runs all eight languages to their
end, with inputs of megabytes, and gave the same results as Jobe on 1,416 tests of real courses).

The runner is a small Node.js server that runs each program in a bubblewrap sandbox; see its README for the
installation. Moodle gives the browser a signed token for one session, valid for 60 seconds.

## SQL (optional)

With a CodeLab runner that has MariaDB, the language **MySQL (MariaDB)** is offered. An SQL example has a hidden
*setup* (the tables and data, a field of the dialog) that runs before the reader's SQL; the result is shown as by the
mysql client. Every run gets a fresh database with the same data. qtype_codelab grades SQL questions on the runner.

C# programs can use a database too (ADO.NET, CodeLab runner 0.49.0 set up for it): the dialog of a C# example then has
the field *Database of the program* for the tables and data. Every run gets a fresh database, and the program connects
with MySqlConnector and the connection string from the environment variable `CODELAB_DB`:

```csharp
using (var connection = new MySqlConnection(Environment.GetEnvironmentVariable("CODELAB_DB")))
```

A comment alone in the field (`-- empty`) gives an empty database. The program may have four connections open at once,
and a statement may run 5 seconds.

## Step and the debugger

**Step** runs a program line by line: Python in the browser, C and C++ on the CodeLab runner (gdb), C# on the CodeLab
runner 0.25 or newer (netcoredbg) and Java on the CodeLab runner 0.26 or newer (its JDI debugger); arrays, lists,
dictionaries and objects of C# and Java are shown with their contents. The line that runs
next is marked in the editor, and the debugger panel (below the console, or beside the code on a wide page) shows:

- **Step over** (a call runs without stopping in it), **Step out** (to the end of the current function) and
  **Auto step** with a speed slider; **Run** while paused goes on to the next breakpoint or the end;
- the **call stack**, innermost call first: a click on a call shows its variables (useful for recursion);
- the **variables** of the function, the changed ones marked;
- the **trace table**: the line and the values after each step.
- **Step back**, **Step forward** and a slider *Step N of M* over the recorded stops (also after the program ended):
  the editor marks the line of the shown step and the console shows the output as it was then; **Step again with
  the same input** starts a new Step run with the input of the last one;
- **Memory**: the frames and the objects their variables point to, with arrows (Python in the browser: lists, dicts,
  sets, objects of classes, two names of one object; Java and C# with the CodeLab runner 0.43: the same, with arrays
  and collections; C and C++: arrays, matrices, structs, std::vector). Lists and
  arrays are cells (numbers also as bars), changed cells are green, index variables (a[i]) stand under their cell.
  A matrix (a list of lists, a 2D array) is one table shaded from the smallest to the largest number, with the row
  and column index variables (t[i][j]) beside and under it and their cell outlined; rows that are one and the same
  Python list ([[0] * 3] * 3) get a warning;
- **Call tree** (when the program calls a function): every call drawn under the call that made it, with its arguments
  and, in Python, the value it returned. The running call is blue, the calls waiting for it light blue, and calls made
  again with the same arguments are amber (the repeated work of a recursive Fibonacci). The tree follows Step back and
  the slider; a click on a call shows its first stop. It is built from the stops, so calls run with Step over or Run
  without a stop inside are not drawn.

**AI explanations of errors** (optional, off by default): with an AI provider of the site (Site administration,
General, AI) and the setting *AI explanations of errors*, a button under a compiler message or an error in the console
of an example asks the AI to explain it. The AI gets the program and the console messages, answers in the language of
the user and is told never to write the fix. A limit per user and hour (10 by default), the capability
`tiny/codelab:aihint`. In a quiz only for a CodeLab question with the option *AI explanations*
(qtype_codelab 1.12).

**Templates** (dialog): a list beside the language inserts a small complete program with a fitting input: reading an
array, bubble sort, binary search, a matrix, records and recursion (C, C++, Python, Java, C#, JavaScript; PHP and
Pascal the first and the last). JavaScript also has switch, loops, objects, strings, Set and Map, dates, Promise with
async/await, events, the order of the output of the event loop and two HTTP servers (they send requests to themselves
with `fetch`; the CodeLab runner needs version 0.32.0 for it) and two programs with NPM packages (lodash and dayjs, and
csv-parse; the runner needs version 0.33.0, and Jobe has no packages); C# has LINQ; JavaScript and Python have a program
of two modules and one that reads a CSV file and writes another (such templates also add their files). All these
languages have the ciphers Caesar, Vigenère, columnar transposition and Playfair, which read a key and a text and print
the encrypted and the decrypted text. An empty editor gets the template, otherwise it goes in at the cursor.

**Turtle graphics** (Python in the browser): `import turtle` draws under the console, as with the standard module
(forward, left, circle, goto, penup, color, begin_fill, dot, write, Turtle objects, Screen with bgcolor). Lines are
animated by `speed()` (0 draws at once), and Step shows the drawing line by line.

**Binary files**: a file of an example can be binary (Files in the dialog, the box *Binary*): type the bytes as hexadecimal
digits, `01 00 C0 3F`, or press *Attach a file* to take a file from the computer, up to 64 KB. A binary file the program
writes is shown under the console as bytes with their characters, or as int32, float or double (little-endian) from any byte,
and can be downloaded. For `fread`, `fwrite` and `fseek` in C or `BinaryReader` and `BinaryWriter` in C#; the CodeLab runner
needs version 0.48.0, and Python in the browser works without it. Jobe takes binary input files, but returns no files.

**Complexity** (Python in the browser, button of the example): the program runs for sizes n = 10 … 500 with an input
from a template (`{n}`, `{random}`, `{sorted}`, `{reversed}`), the lines it runs are counted and drawn against n beside
n, n log n and n², and the growth is named. **Keep for comparison** puts a second version on the same chart.

In the other languages (C, C++, Java, JavaScript and all others of the CodeLab runner but SQL; runner 0.40.0 or newer) the
same button measures the **run time**: the runner compiles the program once, makes the inputs itself (n = 100 … 500 000)
and counts the shortest of up to five runs of each size. The measuring ends by itself once a size takes 1.5 s, so a slow
program is not measured for the big sizes, and the curve that fits is drawn beside the times. A time holds the start of the
program too and is approximate: O(n) and O(n log n) are named together, and when the time hardly changes the reader is told
to try bigger sizes. One measuring counts as one run of the limit per minute. A site with Jobe only has no such button.

A click left of a line number sets or removes a **breakpoint** (a red dot); Run then stops there, also without Step.
A right-click or Shift+click there sets a condition (`i == 5`) and the pass from which the program stops.

The editor can also mark **one line** (option `markLine`, used by the Find the bug question of qtype_codelab): a click left of
the line numbers marks the line and a second click removes the mark; on a touch screen a tap on a line number does it, and
Alt+M marks the line of the cursor. The mark moves with its line while the code above it is edited.

## Manual

The [CodeLab manual](docs/MANUAL.md) covers the three plugins for teachers, students and administrators:
examples, quiz questions, Step and the debugger, settings, the CodeLab runner and the error messages.

## Installation

1. Install **tiny_codelab** first, then **filter_codelab** and **qtype_codelab**.
2. In the settings of tiny_codelab, set the address and the API key of your Jobe server.
3. **Important: switch the filter on.** Go to *Site administration → Plugins → Filters → Manage filters* and set
   **CodeLab** to **On**. Until the filter is on, readers see the examples as plain code: they cannot edit or run them.

## Requirements

- Moodle 4.5 to 5.3
- PHP 8.2+
- A Jobe server for running programs (Python in the browser works without it)

## The CodeLab plugins

| Plugin | What it does |
|---|---|
| **tiny_codelab** (this plugin) | Inserts examples in the TinyMCE editor; the core of the others |
| [filter_codelab](https://github.com/blagojevicboban/moodle-filter_codelab) | Turns examples into code editors that readers can edit and run |
| [qtype_codelab](https://github.com/blagojevicboban/moodle-qtype_codelab) | Programming question: the student's program is graded on the teacher's tests |

Install tiny_codelab first.

## Privacy

Programs and their input are sent to the Jobe server set by the administrator. Nothing is stored in Moodle.
When Python runs in the browser, the reader's browser downloads Pyodide from the address in the settings. By default that
is the jsDelivr CDN. The browser does not send the program or its input there.

## Third-party libraries

- [Monaco Editor](https://github.com/microsoft/monaco-editor) 0.57.0, MIT. It is bundled in `thirdparty/monaco`, with
  the CodeLab languages only. Build it with `devtools/codelab-monaco/build.sh`.
- [Pyodide](https://pyodide.org) 314.0.7, MPL 2.0, with its Jedi package (MIT). They are not bundled: the browser
  loads them from the address in the settings.

## Support the project

This plugin is free and open source, and every feature in it stays free. If it is useful in your teaching, you can support its development:

- [Sponsor on GitHub](https://github.com/sponsors/blagojevicboban)
- [Donate via PayPal](https://paypal.me/blagojevicboban)

A donation is voluntary. It does not unlock features or buy support. Bug reports and ideas are just as welcome in the issue tracker of this repository.

## License

GNU GPL v3 or later. © 2026 Boban Blagojević
