# Changelog

## 1.63.0 (2026-12-30)

- C# programs with a database (ADO.NET): in the dialog, a C# example has a new field, closed until it is used, with the SQL
  that makes the tables and data, also as an ER diagram. The program gets a MariaDB database of its own for every run and
  connects with MySqlConnector; the connection string is in the environment variable CODELAB_DB. It works in Run and
  Step, and there is a template with reading and adding rows.
- The run service takes that SQL, too (the field setup), for the tests of qtype_codelab 1.41.0.
- The field is there when the CodeLab runner 0.49.0 of the site is set up for it (MariaDB, libmono-system-data4.0-cil).

## 1.62.0 (2026-12-30)

- Binary files, for fread, fwrite and fseek in C and for FileStream, BinaryReader and BinaryWriter in C#. A file the program
  writes is shown under the console as bytes: the offset, 16 bytes in hexadecimal digits (8 in a narrow panel) and their
  characters. The bytes can also be read as int32, float or double (little-endian) from any byte, and the file downloaded.
- Files of an example can be binary: in the dialog type the bytes as hexadecimal digits, or press Attach a file to take a
  text or binary file from the computer (up to 64 KB). The tab of such a file shows its bytes, only to read.
- Works with Python in the browser, too. Other languages need the CodeLab runner 0.48.0; an older one refuses a binary
  input file. Jobe takes binary input files, but returns no files after a run.

## 1.61.0 (2026-12-27)

- The run service, Step and the typing help take files in folders (up to 3, as models/Shape.java) for the projects of
  assignsubmission_codelab 0.11.0, in C, C++, C#, Java, JavaScript, TypeScript and Python. It needs the CodeLab runner
  0.46.0; Jobe takes no folders, and a run there says so. Python in the browser imports from the folders, too.

## 1.60.0 (2026-12-27)

- The run service takes up to 14 files beside the program (384 KB together) for the projects of assignsubmission_codelab
  0.10.0. The CodeLab runner needs version 0.44.0 for that; Jobe takes them already. Examples in a text keep up to 5 files.

## 1.59.0 (2026-12-27)

- Memory view for Java and C#: the objects of the program with arrows to them, as for Python. Two names of one list lead
  to the same list, a linked list is a chain of objects, and binary trees, graphs and matrices are drawn as such. Changed
  cells are green from stop to stop. Needs the CodeLab runner 0.43.0; with an older runner the view stays as it was, with
  the values of each variable by themselves.

## 1.58.0 (2026-12-27)

- Types in the code: where a program leaves out a type, the editor shows it in grey after the name, as List<int> after
  var list. For var in C# and Java, auto in C and C++, loops, out var, tuples and the parameters of lambdas. Needs the
  CodeLab runner 0.41.0; with an older runner nothing changes.
- The types appear when the reader clicks into the editor and a moment after they stop typing. The setting Show hints in
  the code hides them, and an example or question without typing help does not show them.

## 1.57.0 (2026-12-27)

- Complexity for C, C++, Java, JavaScript and every other language of the CodeLab runner but SQL: the run time of the
  program is measured for sizes from 100 to 500 000, drawn against n, and the growth is named. A slow program is measured
  only as far as it gets in a reasonable time. Needs the CodeLab runner 0.40.0 and filter_codelab 1.33.0; Python in the
  browser still counts lines.
- New web service tiny_codelab_measure; one measuring counts as one run of the limit per minute.
- Seven new strings in all 29 languages.

## 1.56.0 (2026-12-27)

- Breakpoints can wait for a pass: right-click or Shift+click left of a line number, From pass 5. The program stops there
  the fifth time and every time after it. With a condition, only the passes where it holds count.
- It works for Python in the browser, and for C, C++, C#, Java, JavaScript and TypeScript with the CodeLab runner 0.38. An
  older runner stops at every pass.
- Two new strings in all 29 languages.

## 1.55.0 (2026-12-27)

- Images a program makes: PNG and SVG files in the working folder are shown under the console after Run and Step, with a
  button that downloads them. A PNG file from the server needs the CodeLab runner 0.37; an SVG file and Python in the
  browser do not. A plot in R needs no code for the file.
- An image over 1 MB is not shown, only its name. Before, a PNG file was shown as broken text.
- The web service tiny_codelab_run returns type and data for images. One new string in all 29 languages.

## 1.54.0 (2026-12-27)

- Editor: the option lens takes links of the page above any line (links), also in JavaScript and TypeScript. Used by the
  tests of one function in qtype_codelab 1.36.0.

## 1.53.0 (2026-12-27)

- Editor: with the option lockedGaps the free places between locked lines stay: a change that would remove one or make a
  new one is taken back. Used by Fill in the blanks of qtype_codelab 1.34.0.

## 1.52.2 - 2026-12-20

- Faster pages on the whole site: the internal modules of the editor are no longer part of the JavaScript that Moodle loads on every page (first.js). They are loaded only when needed.

## 1.52.1 (2026-12-14)

- Fix: the PHP signature of the Jobe request matches the runner client (a fatal error when both classes were loaded); the
  fallback from Jobe to the runner passes the command line arguments.

## 1.52.0 (2026-12-14)

- Command line arguments: a field Program arguments in the dialog, one argument per line, kept in the block (a pre of
  class codelab-args after the input). C and C++ read them as argv, Java and C# as args, Python as sys.argv, the other
  languages of the runner the way they read theirs. They go to the CodeLab runner 0.34 (Run, Step in C, C++ and C#, and
  grading), to Jobe as runargs, and to Python in the browser. At most 16 arguments of 256 characters; not for SQL.
  The web service tiny_codelab_run has a new parameter args. New strings in all 28 languages.

## 1.51.0 (2026-12-13)

- CodeLens: links Run and Step above main (C, C++, Java, C#) or the main block (Python), calling what the buttons of the
  page call. Option lens of createEditor; used by filter_codelab 1.29.
- Inline completions: the grey rest of a line, accepted with Tab, for what a beginner writes the same way every time: the
  colon or brace that ends a block header, the range of a counting loop, the parameters of main, the main guard of Python.
  Rules only, nothing is sent anywhere and nothing solves the exercise. New setting Suggest the rest of a line in Editor
  settings; off without typing help.
- Notes under lines: a note of a teacher has its own colour (kind teacher); addLineNote and clearLineNotes show a note between lines, and the explanation of a compiler error
  now also stands under its line.
- Inlay hints: parameter names in calls and, while stepping, the values of the variables at the end of the line. New
  setting Show hints in the code in Editor settings (off without typing help).
- Quick fixes: the light bulb adds the semicolon, bracket or colon the compiler names (C, C++, Java, C#, Python). The
  editor reports a used fix, so a teacher can see it in the review of an answer.
- Folding of blocks (by braces or by indentation), a minimap for programs of 40 lines or more (not on a phone) with marks
  for breakpoints, the marked line and the current line, and a small Keyboard shortcuts help in the dialog.
- New messages in all 28 languages.

## 1.50.0 (2026-12-13)

- The editor can lock whole lines (option lockedRanges, with lockedLabel): they are shown but cannot be changed. A change
  that touches a locked line is taken back at once; new lines next to the locked part are allowed. Used by qtype_codelab 1.31
  to show the code before and after the answer.

## 1.49.0 (2026-12-13)

- The editor can mark one line (option markLine, used by Find the bug in qtype_codelab 1.30): a click left of the line
  numbers marks the line, a second click removes the mark, and the mark moves with its line while the code is edited.
  On a touch screen a tap on a line number marks too, and the keyboard has Alt+M for the line of the cursor.

## 1.48.1 (2026-12-08)

- The Edit and Data buttons and the VIEW title in the ER diagram are language strings now, so they can be translated.

## 1.48.0 (2026-12-06)

- Two JavaScript templates with NPM packages: lodash and dayjs, and csv-parse reading a CSV file. They need CodeLab
  runner version 0.33.0.
- A new JavaScript template shows the order of the output of the event loop and a timer that has to be stopped.
- A JavaScript or TypeScript run that ends with time limit exceeded gets a short explanation under the console.
- The web service that runs a program takes the optional SQL parameters setup and steps (practice accounts and their
  steps) and passes them on to the runner, version 0.32.1 or newer.

## 1.47.0 (2026-12-06)

- Two JavaScript templates of a Node.js HTTP server: routes with a query parameter, and a JSON API with GET and POST.
  Each sends requests to its own server and then closes it. On the CodeLab runner they need version 0.32.0.

## 1.46.0 (2026-12-05)

- More templates in the dialog: for JavaScript switch, loops, objects, strings, Set and Map, dates, Promise with
  async/await and events; the ciphers Caesar, Vigenère, columnar transposition and Playfair; LINQ in C#.
- Templates with files: a program of two modules (JavaScript and Python) and reading and writing a CSV file
  (JavaScript and Python). Such a template also adds its files to the block. On the CodeLab runner the modules need
  version 0.31.0.
- Python in the browser: a second run in the same page now imports the files of the block as they are, also after a
  file has changed.

## 1.45.3 - 2026-12-05 (stable)
- Added pix/icon.svg, the plugin icon for the admin pages.

## 1.45.2 (2026-12-02)

- The description of the language parameter of the run service is wrapped (code checker).

## 1.45.1 (2026-12-02)

- The language web is offered when the runner reports it, also on a site that grades the other languages on Jobe (the
  languages of the runner itself are asked, and the list of the runner keeps web).

## 1.45.0 (2026-12-02)

- The language web, only for grading: HTML/CSS/JS answers of qtype_codelab are checked with JavaScript assertions in
  jsdom on the CodeLab runner 0.30.0 (interactive::GRADED). The run service and the grading send it to the runner when
  the runner reports it; it is never offered for examples, which keep the Web Lab preview.

## 1.44.0 (2026-12-01)

- Charts of matplotlib with Python in the browser (tiny_codelab/chart): a program that imports matplotlib, numpy,
  pandas, scipy, sympy, networkx, sklearn or PIL loads them from the Pyodide folder before it runs (only then, with
  the status Loading ...); each plt.show() shows the open figures under the console as images, with their title and
  the buttons Download SVG and Download PNG (drawn at twice the size, on white). A figure left open at the end is shown
  too, and in Step a chart appears at the plt.show() of that step.
- The chart is an img of a blob of the SVG, so nothing of it runs as a script; the images are freed when the console is
  emptied for the next run. At most 10 charts of 2 MB each per run.
- The same in filter_codelab examples and qtype_codelab questions with Python in the browser, without changes there.
  A site with its own copy of Pyodide needs the package files of matplotlib and numpy in that folder.

## 1.43.0 (2026-12-01)

- Trees and graphs in the memory view (tiny_codelab/memgraph): objects with left and right fields (also l and r,
  lchild and rchild) are drawn as a binary tree, top down, with null children as small dots, the nodes changed in the
  last step marked and the nodes variables point to outlined with their arrows. C, C++ and Python alike, as the
  structs of C are followed through their pointers.
- A variable named adj, graph, g or edges that holds an adjacency list (a list of lists of indexes, pairs of index
  and weight, or a dict of lists of its keys) is drawn as a graph: on a circle up to 12 nodes, otherwise by a force
  layout without randomness; arrows for a directed graph, weights on the edges; integer variables such as u, v and cur
  are written at their node, visited nodes (visited, seen) are filled and distances (dist) are written under the nodes.
- A square matrix named adj, graph, g, m or w keeps its table with a Table and Graph switch; 0 and INF are no edge.
- Each tree and graph has a label and a list of its edges for screen readers; more than 60 nodes stay a table.

## 1.42.0 (2026-12-01)

- Error explanations for Python, Java and C# (tiny_codelab/errorhint): 20 Python, 19 Java and 20 C# compiler and run
  errors are explained for beginners under the console, with a link to the line, as for C, C++ and MariaDB. The new
  errorHints option turns them off for blocks and questions without typing help.
- Print: a page with examples prints as a worksheet, only the code with the file names, without toolbars, consoles,
  debugger and SQL panels (tiny_codelab/print).
- Web Lab: the preview can be shown as a phone (375 px), a tablet (768 px) or at full width, and errors of the page
  name their tab and line, for example app.js, line 4.
- Download all files of a multi-file example as a ZIP archive (tiny_codelab/zip).
- Editor settings (tiny_codelab/editorprefs): font size, line spacing and word wrap in a keyboard-accessible menu; every
  change is read out to screen readers.

## 1.41.1 (2026-12-01)

- The number field of Generate in the ER data form passes the Mustache HTML check (no size attribute); 1.40.0 and
  1.41.0 failed it.

## 1.41.0 (2026-12-01)

- Relational algebra to SQL (tiny_codelab/relalg, template tiny_codelab/relalg): selection, projection, rename, natural
  and theta join, product, union, difference and intersection, written with symbols (buttons) or words, become SQL for
  MariaDB and run on the tables of the example; projection keeps distinct rows; errors tell where reading stopped.

## 1.40.0 (2026-12-01)

- Sample data generator (tiny_codelab/sqlgen): Generate in the ER data form fills N rows from the name and type of each
  column (names, cities, e-mails, phones, dates, prices, grades); keys go on after the existing ones and foreign keys
  take the keys of the table they refer to.
- Import CSV in the ER diagram: a CSV file (comma, semicolon or tab, quotes, decimal commas) becomes a new table with
  guessed column types and its rows as INSERT INTO.
- Views, triggers, procedures and functions: the SQL parser follows DELIMITER of the mariadb client; CREATE VIEW is a
  dashed card with lines to the tables it reads, triggers are a TRG badge on their table, procedures and functions are
  listed under the diagram; views are offered by the SQL typing help.

## 1.39.0 (2026-12-01)

- SQL transactions (tiny_codelab/sqltxn, template tiny_codelab/sqltxn): two sessions, A and B, on one database of the
  CodeLab runner 0.29.0 side by side; a statement that waits for a lock of the other session shows waiting until
  that session runs COMMIT or ROLLBACK.
- Query plan (tiny_codelab/sqlplan, template tiny_codelab/sqlplan): MariaDB ANALYZE of the last SELECT, each line
  explained (every row, a whole index, through an index, rows expected and read, sorting, temporary tables) and a
  tip about CREATE INDEX when a large table is read row by row.
- Explanations of three more MariaDB errors: lock wait timeout (1205), deadlock (1213) and statement time (1969).
- Product names stay Latin in the Serbian Cyrillic strings.

## 1.38.0 (2026-12-01)

- SQL step by step (tiny_codelab/sqlstep, template tiny_codelab/sqlstep): the last SELECT of the code is shown in the
  order the database works it out (FROM and JOIN, WHERE, GROUP BY with the size of each group, HAVING and SELECT,
  ORDER BY, LIMIT), each step with its query and its result table. All steps run in one batch run on the CodeLab
  runner with a marker before each; subqueries stay whole; UNION and WITH are reported. Strings in all 29 languages.

## 1.37.0 (2026-12-01)

- SQL typing help that knows the schema (tiny_codelab/sqlcomplete): tables and columns from the hidden setup and from
  the code, only the columns of one table after `alias.`, only tables after FROM, JOIN, INTO, UPDATE and REFERENCES,
  MariaDB functions with their parameters and SQL keywords. Editors take the option `sqlSetup`.
- Explanations of 29 common MariaDB errors for beginners (tiny_codelab/sqlhint), like the compiler error explanations:
  the column, table or value of the message is named, and the line of the statement links to the editor. Shown under
  the console after an SQL run on the interactive server and in batch results; strings in all 29 languages.

## 1.36.2 (2026-12-01)

- ER diagram: tables can be dragged with the mouse again (the drag stopped after the first move because the diagram
  redraws the table under the pointer); the cursor over a table is now move.
- ER diagram: a click (or Enter) on the warning badge of a table opens the list of Schema Linter warnings.

## 1.36.1 (2026-12-01)

- Fixed lazy dynamic import of `tiny_codelab/erdiagram` in RequireJS (used full AMD module name instead of relative path):
  in 1.36.0 the ER diagram tab and the dialog's ER button failed with "No define call for erdiagram".
- ER diagram: a new table (+ Table, + Relation N:M or a typed CREATE TABLE) is placed below any table it would cover
  instead of on top of it.
- ER diagram: when a new table lands outside the visible part of the canvas, the diagram fits itself again.

## 1.36.0 (2026-12-01)

- Interactive SQL ER diagram viewer and editor (tiny_codelab/sqlddl, tiny_codelab/erdiagram, tiny_codelab/ermodals):
  renders Crow's Foot and Chen notations from CREATE TABLE, ALTER TABLE and DROP TABLE scripts with topological
  auto-layout, drag and drop, pan/zoom/pinch, keyboard accessibility, Light/Dark themes and SVG/PNG export.
- Bidirectional SQL and ER synchronization: visual table, column, relationship (1:1, 1:N, N:M with automatic junction
  table) and sample INSERT row editing updates only the affected DDL statement span with Monaco Undo/Redo while keeping
  comments, INSERT data and SELECT queries untouched.
- Teacher ER diagram editor in the TinyMCE CodeLab dialog next to the hidden SQL setup, with layout saved in a hidden
  companion block (codelab-erlayout) that is never sent to the runner.
- Pedagogical SQL tools: Query-to-ER JOIN highlighting, Schema Linter warnings (missing PK, FK/PK type mismatch,
  VARCHAR without length, circular FK, INSERT mismatch, locked setup table edits), and three starter SQL database
  templates (School gradebook, Library database, Online shop).

## 1.35.2 (2026-11-30)

- The address of the interactive server (and of a Cloud key) must be wss://. ws:// is accepted only for localhost and
  private network addresses, so the shared secret and the students' programs do not cross the internet unencrypted.

## 1.35.1 (2026-11-28)

- Step debugger enabled for JavaScript (Node.js) and TypeScript on CodeLab runner 0.27+ and CodeLab Cloud (breakpoints,
  Step into/over/out, Call stack, Variables and Watch expressions).
- Fixed alphabetical order of the `hidediff` language key across all 29 languages.

## 1.35.0 (2026-11-28)

- SQL Schema / Tables viewer (tiny_codelab/sqlschema): parses hidden CREATE TABLE and INSERT INTO setup scripts
  client-side and renders table cards with columns, data types, PK/FK badges, foreign-key references and up to 5 sample
  rows in Light and Dark mode.
- Side-by-side Monaco diff editor helper (createDiffEditor in tiny_codelab/monaco) for comparing student code with
  model solutions in quiz review.

## 1.34.1 (2026-11-27)

- Complete Dark mode styling for all CodeLab panels (Memory view, Call tree, Trace and Variables tables, Complexity
  chart, AI error hints, Web preview, full screen and dark native scrollbars) when the viewer uses vs-dark or hc-black.

## 1.34.0 (2026-11-26)

- Step for Java: with the CodeLab runner 0.26 or newer (and CodeLab Cloud), Java examples and answers run line by line
  as C, C++ and C# do: breakpoints and conditional breakpoints, Step over and out, the call stack, the variables and
  Watch expressions. Arrays, lists, maps, sets and objects are shown with their contents. The runner uses its own
  debugger on the Java Debug Interface of the JDK; Run and grading stay as they were.

## 1.33.1 (2026-11-26)

- Memory view of C#: an object shown by its type only ({Teacher}) is a value of its variable, no longer drawn as an
  array of one element.

## 1.33.0 (2026-11-26)

- Step for C#: with the CodeLab runner 0.25 or newer (and CodeLab Cloud), C# examples and answers run line by line as
  C and C++ do: breakpoints and conditional breakpoints, Step over and out, the call stack, the variables and Watch
  expressions. Arrays, two-dimensional arrays, lists, dictionaries, sets and objects are shown with their contents
  ({3, 1, 2}, {["Ana"] = 16}, {Value = 1, Next = {Node}}). The runner uses netcoredbg on .NET for Step; Run and
  grading stay as they were. A runner without it runs C# without stopping.

## 1.32.0 (2026-11-26)

- Panels below or beside the code, as in VS Code: two new icon buttons in the toolbar of an example that runs (Panels
  below the code, Panels beside the code). On a block at least 960 pixels wide the panels (Step with the timeline and
  the variables, Complexity, Flowchart, the input and the console) go beside the code by default; the reader's choice
  is kept in the browser and applies to every example. On a narrower block (a page with side blocks, a phone) the
  panels stay below the code and the buttons are hidden. A bar between the columns changes their widths with the
  mouse or the arrow keys (kept too), and the code column stays in view while the panels scroll when it fits the
  window. On the whole screen the editor then takes the whole height (module tiny_codelab/layout).

## 1.31.1 (2026-11-25)

- Test the servers: with a connection key, the hosted runner is named CodeLab Cloud with the site id and the server of
  the key, instead of CodeLab runner, so it is clear that the hosted runner is the one tested.

## 1.31.0 (2026-11-25)

- Free 30-day trial of the hosted runner with one click: while no connection key is set, the Hosted runner section
  of the settings has the button Get a free 30-day trial. Only on that click the address of the site and the e-mail
  address of the administrator are sent to trial.codelabedu.com (CodeLab Cloud). The trial server checks that the
  request comes from this site (it asks trialcheck.php about a random value the site made for ten minutes), and the
  connection key it answers with is set by itself. One trial per site. The Privacy API lists the new data.

## 1.30.0 (2026-11-25)

- Hosted runner settings: instead of one line, a box with the plan and its status, a bar of the runs of this month,
  the editor sessions and the quiz grading apart, the programs allowed at once, the end date with the days left and
  the site id and the server of the connection key. Numbers and dates follow the language of the site, and the plan
  status is translated. The box is yellow from 80 % of the runs or 7 days before the end date, and red when the plan is
  over its runs, suspended or expired (template tiny_codelab/cloud_usage).
- The description of the section says more simply when quizzes are graded on the hosted runner, and the section of
  the own Jobe server tells when a connection key is set above.

## 1.29.0 (2026-11-25)

- Matrices in the memory view: a list of lists of values (Python) or an array of arrays (C, C++, std::vector of
  vectors) is drawn as one table instead of one box per row. The numbers are shaded from the smallest to the largest
  (a heat map, as in the Algorithm plugins), the index variables of its rows stand beside them and those of its
  columns under them (only names used as t[i][j] in the program), and the cell t[i][j] is outlined. The cells written
  by the last step are marked, and a variable that points to one row (row = t[1]) gets an arrow to that row.
- A Python list whose rows are one and the same list ([[0] * 3] * 3) stays drawn with arrows and gets a warning:
  changing one row changes them all.

## 1.28.0 (2026-11-25)

- C and C++ typing help from clangd on the CodeLab runner 0.24.0 or newer, like C# and Java: completion of the real
  members of every struct, class and library type (std::vector, std::string, the reader's own types) and of the names
  in scope, the overloads and parameters of a call, tooltips with the declaration and the comments of the glibc and
  libstdc++ headers, and the compiler's errors and warnings while typing (also wrong printf formats). The runner checks
  the program with the language standard and the compiler profile of the example (the Visual Studio profile knows
  conio.h and scanf_s), and the other .c, .h and .cpp files of a multi-file example are found by #include. The built-in
  beginner tooltips (printf formats, keywords) stay next to those of clangd.
- New option `build` of the Monaco editor: the compiler profile and the standard of a C or C++ example, sent with each
  request of the language service (filter_codelab 1.19 passes those of the example; without it the runner's defaults,
  C11 and C++17, are used).

## 1.27.0 (2026-11-25)

- Java typing help from the CodeLab runner 0.23.0 or newer, like C# in 1.26: completion of the real members of every
  type (instance members after a value, static ones after a class, the names in scope), the overloads and parameters
  of a call, tooltips with the declaration and the Javadoc of the JDK, and the compiler's errors and warnings while
  typing. The runner checks the program with the compiler of its JDK, the one that runs and grades it; the file is
  named after its public class, and the other Java files of a multi-file example are included.
- The client of the language services is now `tiny_codelab/langservice` (was `roslyn`), one connection per language.

## 1.26.0 (2026-11-24)

- C# typing help from Roslyn on the CodeLab runner 0.22.0 or newer: completion of the real members of every .NET type
  and of the reader's own classes, the overloads and parameters of a call, tooltips with the declaration and the
  documentation of .NET, and the errors and warnings of the compiler marked while typing (in the language of the page
  where Roslyn has it). The program is checked as C# 7.3 against .NET Framework 4.7.2, the API of Mono that runs and
  grades it, and the other C# files of a multi-file example are included. Web service `tiny_codelab_analysis` gives a
  token for one connection; it is not a run and does not count against the rate limit. Without the service, or with
  typing help off, the built-in help stays.

## 1.25.1 (2026-11-24)

- Breakpoints and stack frames in companion C/C++ files (CodeLab runner 0.21.0+): Step switches to the tab of the file
  that runs next, breakpoints are kept per tab and the stack shows `file:line` for frames in companion files.
- Fixed: a pause in the main program was skipped when a companion file tab with fewer lines was shown; a pause in a
  file that has no tab now goes on instead of marking a line in the wrong tab.

## 1.25.0 (2026-11-24)

- Conditional breakpoints in the debugger (Python in the browser and C/C++ on CodeLab runner 0.20.0+): right-click or
  Shift+click the gutter next to a line number to enter a condition such as `i == 7`; conditional breakpoints show an
  amber ring with a hover tooltip and move with their line when code is edited.
- Watch expressions in the debugger panel (Python in the browser and C/C++ on CodeLab runner 0.20.0+): add custom
  expressions such as `a[i]` or `total + i` to track their values across steps, with live evaluation while paused,
  change highlighting and timeline history.
- Updated all 29 interface languages with strings for conditional breakpoints and watch expressions.
- Compiler error hints now also match GCC's `expected ',' or ';'` semicolon diagnostic.

## 1.24.0 (2026-11-23)

- Interface translated into 14 more languages (29 total): added Portuguese (Brazil), Turkish, Dutch, Russian, Ukrainian,
  Romanian, Hungarian, Bulgarian, Greek, Albanian, Japanese, Simplified Chinese, Korean and Arabic.
- Sandboxed HTML / CSS / JS live preview in the browser (no execution server required): renders HTML with companion CSS
  and JS tabs inside a strictly sandboxed iframe (`sandbox="allow-scripts allow-forms"`, no `allow-same-origin`) with a
  bridged console and error panel.
- 17 new programming languages on the CodeLab runner (27 languages total): TypeScript, Bash, Go, Rust, R, Ruby, Lua,
  Kotlin, Perl, Octave, Julia, Scheme, Dart, Scala, Elixir, Swift and Haskell, each automatically offered when installed
  on the runner.
- Rebuilt the bundled Monaco Editor with native syntax highlighting for the new languages, HTML, CSS and XML.

## 1.23.1 (2026-11-23)

- Java without a public class: the program file is named after the class with `main` (for example `class Zadatak`),
  so Jobe can run it. Before, the file was `Main.java` and Jobe found no class `Main` to run. CodeLab runner 0.16.1
  names the file the same way.

## 1.23.0 (2026-11-23)

- Compiler profiles for C and C++: GCC, Clang, or an MSVC compatibility mode with the headers and safe functions of
  Visual Studio (conio.h, windows.h, scanf_s with sizes, fopen_s, strcpy_s), and the language standard (C99 to C23,
  C++11 to C++23), per example or for the whole site; Jobe gets the same headers and arguments.
- Safe mode for C and C++ on the CodeLab runner 0.12.0: AddressSanitizer and UndefinedBehaviorSanitizer report
  out-of-bounds access, use after free, null pointers, division by zero and integer overflow, and the editor marks the
  line.
- Explanations of 40 common GCC and Clang compiler and linker errors in plain language, with short examples, under the
  compiler output, in all 15 languages.
- Multi-file examples: companion source, header and data files open as tabs above the editor; extra C, C++, Java and C#
  source files are compiled together on Jobe and on the runner.
- Peak memory of a run from the CodeLab runner 0.13.0 is passed on to the test results.
- Heap leaks: blocks not freed when a C or C++ program ends under Step (runner 0.15.0) are marked in the memory view,
  with an alert.

## 1.22.0 (2026-11-23)

- Files of an example: teachers can attach up to 5 input files (64 KB each) to a CodeLab block in the dialog. They are
  written into the working folder before each run in Python in the browser (Pyodide), on the CodeLab runner (0.10.0,
  both interactive sessions and `POST /run`) and on Jobe (`file_list`).
- Output files: regular files created or changed by the program in Pyodide or on the CodeLab runner are listed under
  the console with their line count and text.

## 1.21.0 (2026-11-22)

- The interface in 12 more languages: German, French, Spanish, Italian, Portuguese, Polish, Croatian, Bosnian,
  Slovenian, Macedonian, Slovak and Czech (15 with English and Serbian). The Serbian files got the 7 strings of the
  editor theme that they lacked.
- Runs for grading on the CodeLab runner 0.9.0 keep the time of the run, and the run service returns it, so
  qtype_codelab can show the time of each test and apply a time limit per test. Jobe gives no time; nothing else
  changes.
- devtools/demo-video: scripts that record the demo reel of the plugins (not in the ZIP).

## 1.20.0 (2026-11-22)

- Accessibility: in Windows high contrast the console, the debugger, the memory view, the call tree, the trace table,
  the AI explanation and the complexity panel follow the system colours, and what only a colour showed (changed
  variables, the current step, repeated calls, the bars of an array) gets a border or a dashed line. More contrast and
  reduced motion are followed too; with reduced motion the turtle draws at once.
- Screen readers hear the end of a run with the start of its output, instead of every line while it is written. The
  console of the dialog, the trace table and the memory view can be reached and scrolled with the keyboard.
- The requests to the CodeLab runner (health, grading, status and usage) all go through one helper, so a runner on a
  private address or localhost works the same for each of them.
- README: MySQL (MariaDB) is listed among the languages.

## 1.19.0 (2026-11-22)

- AI explanations of errors in quizzes: allowed only for a CodeLab question of that quiz with the option AI
  explanations (qtype_codelab 1.12); the web service tiny_codelab_ai_hint takes the question id and checks it.
  Everywhere else in a quiz the button is still never shown.

## 1.18.0 (2026-11-22)

- Every block saved with the dialog gets an id (class codelab-id- and eight letters or digits), kept when the block is
  edited. filter_codelab 1.13 keys the readers' copies by it, so they stay with their example when examples are added
  or moved on the page.

## 1.17.0 (2026-11-22)

- AI explanations of errors (optional, off by default): with an AI provider of the site (Site administration, General,
  AI), a button under a compiler message or an error in the console of an example asks the AI to explain it. The AI
  gets the program and the messages of the console, and is told to answer in the language of the user, in a few
  sentences, without writing the corrected program. Settings AI explanations of errors and AI explanations per hour
  (10 by default), capability tiny/codelab:aihint, web service tiny_codelab_ai_hint. Never offered in a quiz. The AI
  policy of Moodle is accepted first when the user has not done it yet.

## 1.16.0 (2026-11-22)

- Templates in the CodeLab dialog: a list beside the language inserts a small complete program. C, C++, Python, Java
  and C# have six: reading an array (sum, minimum, maximum), bubble sort, binary search, a matrix with the sums of its
  rows, records (the best student) and recursion (factorial); JavaScript, PHP and Pascal have the first and the last.
  An empty editor gets the template and, when the input is empty, an input that fits it; otherwise the template goes
  in at the cursor. The names are in English, Serbian Latin and Serbian Cyrillic.

## 1.15.0 (2026-11-22)

- Turtle graphics for Python in the browser: `import turtle` gives a module that follows the standard one (the real
  module needs Tk, which the browser does not have). The turtle starts at (0, 0) looking east; forward, back, left,
  right, goto, setx, sety, setheading, home, circle (with extent and steps), penup, pendown, pencolor, fillcolor, color,
  pensize, speed, begin_fill and end_fill, dot, write, hideturtle, showturtle, position, heading, distance, towards,
  clear and reset, as module functions and as methods of Turtle objects; Screen with bgcolor and colormode, and done,
  mainloop and exitonclick do nothing.
- The drawing appears under the console while the program runs, fitted to the panel. Lines are animated by speed()
  (0 draws at once), and Step shows the turtle draw line by line. After 20000 lines the rest is only counted.
- Typing help knows the turtle functions.

## 1.14.0 (2026-11-22)

- Call tree in the debugger: while a program is followed step by step (Python in the browser, C and C++ under gdb on
  the CodeLab runner), every call of a function is drawn under the call that made it, with its arguments read from the
  function's parameters. In Python a finished call shows the value it returned. The running call is blue, the calls
  waiting for it light blue, and a call made again with the same arguments is amber, so repeated work (fib(2) in
  fib(4)) is easy to see. A summary counts the calls, the repeated ones and the deepest level; after 200 calls the rest
  are only counted.
- The tree follows Step back and the slider of the timeline, and a click on a call goes to its first stop.
- The filter and the question type use this debugger, so they get the call tree with this version.

## 1.13.4 (2026-11-21)

Fixes for the Moodle Plugins review:

- The speed test on the page Test the servers sends its runs through Moodle's HTTP client instead of calling curl
  directly, so the proxy settings of the site apply (#2).
- The arrows of the memory view and the icons of the toolbar are built as SVG elements, not from HTML strings (#3).
- The description says who provides the optional hosted runner, that it is a paid plan and where to ask for a key (#4).

## 1.13.3 (2026-11-20)

- Zoom in the code editor: Ctrl + mouse wheel (or a touchpad pinch), Ctrl + plus, Ctrl + minus and Ctrl + 0 for the
  default size. The block grows with the text, all editors on the page follow, and the browser remembers the size.
  The browser no longer zooms the whole page when Ctrl + wheel is used over an editor.
- Alt+Z turns word wrap on and off, as in Visual Studio Code; remembered like the zoom.
- Sticky scroll (the lines of the enclosing function and loop stay on top while scrolling), coloured bracket pairs and
  a guide line for the brackets around the cursor.
- Tooltips in the code editor, when the mouse rests on the code:
  - while a program is followed step by step, the value of a variable at the shown step (also when an older step is
    shown with Step back);
  - help for beginners on keywords (for, while, int, double, def, range ...), operators (= and ==, %, &&, ++, &, / between
    whole numbers, // and ** in Python) and on every part of a printf / scanf format such as %5.2lf (width, precision,
    & in scanf, %lf for double);
  - whole numbers in decimal, hexadecimal, binary and octal, and the code of a character such as 'A'.
  Help and numbers follow the typing help: a block or question without typing help shows only the values of a step.
  The texts are in English, Serbian Latin and Serbian Cyrillic.
- The filter and the question type use this editor, so they get all of it with this version.

## 1.13.2 (2026-11-20)

- Output panel: the text has its own dark colour on the light panel. Before, it took the colour of the page around the
  block, so a block on a dark part of a page (white text) printed white text on a light grey panel. The input line of
  an interactive program takes the colour of the panel too.
- No emoji in the block labels: the label above a block reads CodeLab and the language, and the stdin label has no
  keyboard sign.

## 1.13.1 (2026-11-18)

- Hosted runner: the settings page showed no usage and the runner status had no version or sessions, because the
  signed GET /usage and /health were sent without a nonce, which a hosted runner (CODELAB_REQUIRE_NONCE=1) refuses.
  Both are now signed with a nonce (every runner since 0.6.0 accepts it), and a usage the hosted runner does not give
  is shown with the reason instead of an empty box.
- Settings page: the hosted runner comes first after the server choice, with its own heading for the Jobe server,
  languages and editor below it. The runner status tells that the connection key is used (not the address, the
  secret or CODELAB_SECRETS above). The Jobe status says when Jobe is not used (Server for running and grading:
  CodeLab runner), and no Jobe server is only information when a runner runs the programs.
- Texts that still spoke only of Jobe now name the server for running and grading: the Jobe server, the languages,
  Python in the browser, the runner address and description, and the hosted runner (Automatic already uses it when
  the Jobe server is empty). English, Serbian Latin and Cyrillic.

## 1.13.0 (2026-11-16)

- Running and grading without Jobe: with CodeLab runner 0.8.0 the runner runs all eight languages and SQL to their
  end for grading. New setting Server for running and grading (Automatic, Jobe, CodeLab runner; class
  tiny_codelab\local\backend), used by the web service run, the language lists and qtype_codelab. Automatic uses Jobe
  when it is set and sends a run to the runner when Jobe cannot be reached or answers with a server error.
- Test the servers (test.php, linked on the settings page): whether Jobe and the runner answer, the version of each
  language, a small program in each that must print 42, and a benchmark of 10 different C programs sent together
  (median, slowest, runs per minute). Template tiny_codelab/servertest; jobe and runner_client get request() and parse().
- Hosted runner (optional): one connection key sets the address, the secret and the site of a hosted runner; the
  settings page shows its plan and monthly usage (GET /usage) and warns about a key that is not valid. The states
  quota, suspended and expired are shown to the reader and leave quiz answers for the teacher.
- Runner client: the versions of the languages from the signed /health, a run refused as busy is sent once more after
  3 s, a longer wait for the runner's queue, the limits of a question (CPU time, memory) on the runner.
- Privacy text: grading may also go to the runner. CI: Mustache lint.

## 1.12.0 (2026-11-12)

- Memory view of C and C++ with CodeLab runner 0.6.0: pointers are arrows. A pointer into an array points to it with
  its name under the cell (p walking through a), a pointer to a variable is shown as &name, objects on the heap are
  drawn with arrows through their pointer fields (a linked list of nodes), and NULL is written as such. With an older
  runner nothing changes.
- Open in CodeLab of tiny_algorithm: a new CodeLab example in the same editor starts from the code of the flowchart,
  with a note (new module tiny_codelab/importcode, Node tests).
- Runner security: each session token is for one language (the server refuses another), the settings page shows the
  id of the site for a secret of its own on a shared runner (CODELAB_SECRETS), and runs for grading (SQL) carry the
  site and a nonce, so a request cannot be sent again; with a runner older than 0.6.0 they are sent once more as before.
  The state of the server shows its version.

## 1.11.0 (2026-11-12)

- Bridge to the algorithm plugins: the settings for JavaScript say whether tiny_algorithm 2.13 or newer is installed
  (runtime::flowchart()), so filter_codelab 1.11 can draw a Python example as a flowchart. tiny_algorithm stays
  optional: without it nothing changes.
- Strings of the Flowchart button.

## 1.8.0 (2026-11-12)

- Complexity: a Python program is run in the browser for several sizes n (10 … 500, or the reader's own) with an
  input made from a template ({n}, {random}, {sorted}, {reversed}); the lines it runs are counted (the same on every
  computer, unlike time), drawn against n beside the curves n, n log n and n², and the growth that fits best is named
  (It grows like O(n²)). Keep for comparison draws a second version on the same chart; a table shows the counts.
- New module tiny_codelab/complexity and countLines in tiny_codelab/python; Node tests run with a small loader
  (tests/register.mjs) that stands in for Moodle's core modules.

## 1.7.0 (2026-11-12)

- Memory view in the debugger (Memory, under the variables): the frames with their variables and the objects they
  point to, with arrows, as in Python Tutor. Lists, tuples and arrays are rows of cells (numbers also as bars), the
  cells changed by the last step are green, and the variables used as an index in the program (a[i], a[j + 1]) are
  shown under their cell.
- Python in the browser: objects keep their identity (two names of one list point to the same box), with dicts, sets
  and objects of classes (a linked list of nodes).
- C and C++ on the CodeLab runner: arrays, arrays of arrays (as a grid), structs and std::vector, read from the values
  of gdb; no new runner needed.
- The memory view moves with Step back and the timeline of 1.6.
- New module tiny_codelab/memview with Node unit tests.

## 1.6.0 (2026-11-12)

- Step back and a timeline for the debugger, as in the algorithm plugins: every stop of a Step run is recorded (line,
  call stack, variables, output), so Step back, Step forward and a slider "Step N of M" move along the run, for Python
  in the browser and for C and C++ on the CodeLab runner. The editor marks the line of the shown step and the console
  shows the output as it was then.
- The record stays after the program ended: the slider goes over the whole run, up to the end of the program.
- Step again with the same input: a new Step run that gets the same input lines again, without typing.
- A click on a row number of the trace table shows that step; the row of the shown step is marked.
- New module tiny_codelab/timeline with Node unit tests (a new CI job).

## 1.5.1 (2026-11-08)

- Input on phones: the line where a running program reads its input has a check button, and the Go / Send key of a
  phone keyboard sends the line (phone keyboards often send no Enter key). It never submits a quiz page around it.
- Full screen button shows an icon (its name is the title), and the page behind it no longer scrolls on phones.
- New module tiny_codelab/icons for the tool buttons of the viewer (restore, copy, theme, full screen).
- A failed session request shows the real error message instead of a general error.

## 1.5.0 (2026-11-08)

- Support for VS Code themes: Visual Studio Light (`vs`), Visual Studio Dark (`vs-dark`), and High Contrast Dark (`hc-black`).
- New administrator setting "Theme" (`tiny_codelab/theme`): choose between Auto (matches site and system dark mode), Light, Dark, or High Contrast.
- Theme selector in the TinyMCE dialog: teachers can assign a specific theme to any code block.
- Styled pre.codelab blocks as modern IDE cards in the TinyMCE editor with language badges, Run indicators, and dark card styling for dark themes.

## 1.4.0 (2026-11-07)

- Debugger of Step, as in the algorithm plugins, for Python in the browser and C and C++ on the CodeLab runner
  0.5.0: breakpoints (a click left of the line number; Run stops there), Step over, Step out, automatic steps with a
  speed, the call stack (a frame shows its variables) and a trace table of the values after each step.
- A clear message when the interactive server cannot be reached (instead of "the server is busy").

## 1.3.0 (2026-11-06)

- SQL (MySQL / MariaDB) examples on the CodeLab runner 0.4.0: a hidden setup with the tables and data (a new field
  of the dialog), the reader's SQL shown as by the mysql client. Each run starts from the same data.
- Run of SQL through the web service goes to the runner (Moodle's server signs the request), for Run the tests.
- Full screen for the editor with its buttons and console (examples and question attempts), as in the algorithm plugins.
- Monaco bundle with MySQL and SQL highlighting.

## 1.2.0 (2026-11-06)

- Step for C and C++ on the CodeLab runner (gdb on the server): the line that runs next is marked in the editor
  and the variables of the function are shown, as for Python in the browser; the input is typed when the program
  asks for it. Needs CodeLab runner 0.2.0 with gdb.

## 1.1.0 (2026-11-06)

- Interactive programs: with a CodeLab runner beside Jobe (new settings), Run of C, C++, Java and C# keeps the
  program running and the reader types its input in the console while it runs. Web service tiny_codelab_session gives a
  signed token for one session. Without the runner nothing changes.

## 1.0.0 (2026-11-06)

- First stable release. No change in the code since 0.6.1; filter_codelab and qtype_codelab 1.0.0 need this version.

## 0.6.1 (2026-11-06)

- C and C++ programs written in Visual Studio run on Jobe: scanf_s, fscanf_s, sscanf_s, printf_s and fprintf_s are
  mapped to the standard functions.

## 0.6.0 (2026-11-06)

- The settings page shows the state of the Jobe server: whether it answers, its languages and their versions, and
  whether a test program is accepted (a wrong API key is found).
- New setting Languages. Teachers are offered only the languages turned on that the Jobe server has; Python also when it
  runs in the browser. Examples and questions keep their language.
- A run in a language the server does not have ends with a clear message.

## 0.5.0 (2026-11-06)

- Python typing help from Jedi (level 2), in Pyodide in its own Web Worker: completion of everything Python knows,
  also the methods of the reader's own variables, the parameters of the reader's own functions, and syntax errors
  marked in the editor. It loads when the reader first types; until then the typing help of level 1 is used. On when
  Python in the browser is on.

## 0.4.0 (2026-11-06)

- New languages: JavaScript (Node.js), Pascal and PHP, as offered by Jobe. Node.js gets a 1000 MB memory limit on
  Jobe, because V8 reserves more memory at start than Jobe's default limit allows.
- Python in the browser also in the dialog: Step, Stop and the variables, as in the filter.
- Step can pass over hidden code before the code of the editor (used by the question type).
- Privacy: the download of Pyodide from the jsDelivr CDN is declared.

## 0.3.0 (2026-11-06)

- Python in the browser (Pyodide 314.0.7 in a Web Worker): `input()` asks in the console while the program runs,
  Step goes line by line with the variables, Stop ends the program. Settings: Python in the browser, Address of Pyodide.

## 0.2.0 (2026-11-06)

- Monaco editor 0.57.0 (own bundle with the CodeLab languages) in an iframe, typing help for C, C++, Python, Java and C#.
- Jobe client, web service tiny_codelab_run with a rate limit per user, settings, and the dialog with Run.

## 0.1.0 (2026-11-05)

- First skeleton of the plugin.
