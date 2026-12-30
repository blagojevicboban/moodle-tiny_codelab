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
 * Templates of the CodeLab dialog: small complete programs of school programming (reading an array, sorting, binary
 * search, a matrix, records, recursion, classic ciphers) for each language, with an input that fits them. JavaScript
 * also has the topics of its lessons (switch, loops, objects, strings, collections, dates, async, events, HTTP
 * servers), C# LINQ. Some templates come with files: a second module of JavaScript and Python, a CSV file that
 * Node.js and Python read. The names of the templates are lang strings tpl_<key>; the code itself is the same in
 * every language of the interface.
 *
 * @module     tiny_codelab/codetemplates-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {CIPHER_TEMPLATES} from './ciphertemplates-lazy';

/** Order of the templates in the list. */
export const TEMPLATE_KEYS = [
    'readarray', 'bubble', 'binary', 'matrix', 'record', 'recursion',
    'js_switch', 'js_loops', 'js_objects', 'js_strings', 'js_collections', 'js_date', 'js_async', 'js_events', 'js_eventloop',
    'js_server', 'js_api', 'js_npm', 'js_csvparse',
    'cs_linq', 'cs_database', 'modules', 'csvfile',
    'cipher_caesar', 'cipher_vigenere', 'cipher_transposition', 'cipher_playfair',
    'sql_school', 'sql_library', 'sql_shop',
];

const ARRAY_IN = '5\n3 8 1 9 4\n';
const BINARY_IN = '7\n2 5 8 12 16 23 38\n16\n';
const MATRIX_IN = '2 3\n1 2 3\n4 5 6\n';
const GRADES_CSV = 'name,math,physics,programming\nAna,5,4,5\nMarko,3,4,4\nJelena,5,5,4\n';

/** @type {Object<string, Object<string, {code: string, stdin: string, files: (Array|undefined)}>>} */
const PROGRAMS = {
    c: {
        readarray: {stdin: ARRAY_IN, code: String.raw`#include <stdio.h>

int main(void)
{
    int n;
    scanf("%d", &n);
    int a[100];
    for (int i = 0; i < n; i++) {
        scanf("%d", &a[i]);
    }
    int sum = 0, min = a[0], max = a[0];
    for (int i = 0; i < n; i++) {
        sum += a[i];
        if (a[i] < min) {
            min = a[i];
        }
        if (a[i] > max) {
            max = a[i];
        }
    }
    printf("%d %d %d\n", sum, min, max);
    return 0;
}
`},
        bubble: {stdin: ARRAY_IN, code: String.raw`#include <stdio.h>

int main(void)
{
    int n;
    scanf("%d", &n);
    int a[100];
    for (int i = 0; i < n; i++) {
        scanf("%d", &a[i]);
    }
    for (int i = 0; i < n - 1; i++) {
        for (int j = 0; j < n - 1 - i; j++) {
            if (a[j] > a[j + 1]) {
                int t = a[j];
                a[j] = a[j + 1];
                a[j + 1] = t;
            }
        }
    }
    for (int i = 0; i < n; i++) {
        printf("%d ", a[i]);
    }
    printf("\n");
    return 0;
}
`},
        binary: {stdin: BINARY_IN, code: String.raw`#include <stdio.h>

int main(void)
{
    int n, x;
    scanf("%d", &n);
    int a[100];
    for (int i = 0; i < n; i++) {
        scanf("%d", &a[i]);
    }
    scanf("%d", &x);
    int low = 0, high = n - 1, found = -1;
    while (low <= high) {
        int mid = (low + high) / 2;
        if (a[mid] == x) {
            found = mid;
            break;
        } else if (a[mid] < x) {
            low = mid + 1;
        } else {
            high = mid - 1;
        }
    }
    printf("%d\n", found);
    return 0;
}
`},
        matrix: {stdin: MATRIX_IN, code: String.raw`#include <stdio.h>

int main(void)
{
    int rows, cols;
    scanf("%d %d", &rows, &cols);
    int m[10][10];
    for (int i = 0; i < rows; i++) {
        for (int j = 0; j < cols; j++) {
            scanf("%d", &m[i][j]);
        }
    }
    for (int i = 0; i < rows; i++) {
        int sum = 0;
        for (int j = 0; j < cols; j++) {
            sum += m[i][j];
        }
        printf("%d\n", sum);
    }
    return 0;
}
`},
        record: {stdin: '', code: String.raw`#include <stdio.h>

struct student {
    char name[20];
    double grade;
};

int main(void)
{
    struct student s[3] = {{"Ana", 4.5}, {"Marko", 3.8}, {"Jelena", 4.9}};
    int best = 0;
    for (int i = 1; i < 3; i++) {
        if (s[i].grade > s[best].grade) {
            best = i;
        }
    }
    printf("%s %.1f\n", s[best].name, s[best].grade);
    return 0;
}
`},
        recursion: {stdin: '5\n', code: String.raw`#include <stdio.h>

long factorial(int n)
{
    if (n <= 1) {
        return 1;
    }
    return n * factorial(n - 1);
}

int main(void)
{
    int n;
    scanf("%d", &n);
    printf("%ld\n", factorial(n));
    return 0;
}
`},
    },
    cpp: {
        readarray: {stdin: ARRAY_IN, code: String.raw`#include <iostream>
#include <vector>
using namespace std;

int main()
{
    int n;
    cin >> n;
    vector<int> a(n);
    for (int i = 0; i < n; i++) {
        cin >> a[i];
    }
    int sum = 0, mn = a[0], mx = a[0];
    for (int x : a) {
        sum += x;
        mn = min(mn, x);
        mx = max(mx, x);
    }
    cout << sum << " " << mn << " " << mx << endl;
    return 0;
}
`},
        bubble: {stdin: ARRAY_IN, code: String.raw`#include <iostream>
#include <vector>
using namespace std;

int main()
{
    int n;
    cin >> n;
    vector<int> a(n);
    for (int i = 0; i < n; i++) {
        cin >> a[i];
    }
    for (int i = 0; i < n - 1; i++) {
        for (int j = 0; j < n - 1 - i; j++) {
            if (a[j] > a[j + 1]) {
                swap(a[j], a[j + 1]);
            }
        }
    }
    for (int x : a) {
        cout << x << " ";
    }
    cout << endl;
    return 0;
}
`},
        binary: {stdin: BINARY_IN, code: String.raw`#include <iostream>
#include <vector>
using namespace std;

int main()
{
    int n, x;
    cin >> n;
    vector<int> a(n);
    for (int i = 0; i < n; i++) {
        cin >> a[i];
    }
    cin >> x;
    int low = 0, high = n - 1, found = -1;
    while (low <= high) {
        int mid = (low + high) / 2;
        if (a[mid] == x) {
            found = mid;
            break;
        } else if (a[mid] < x) {
            low = mid + 1;
        } else {
            high = mid - 1;
        }
    }
    cout << found << endl;
    return 0;
}
`},
        matrix: {stdin: MATRIX_IN, code: String.raw`#include <iostream>
#include <vector>
using namespace std;

int main()
{
    int rows, cols;
    cin >> rows >> cols;
    vector<vector<int>> m(rows, vector<int>(cols));
    for (int i = 0; i < rows; i++) {
        for (int j = 0; j < cols; j++) {
            cin >> m[i][j];
        }
    }
    for (int i = 0; i < rows; i++) {
        int sum = 0;
        for (int j = 0; j < cols; j++) {
            sum += m[i][j];
        }
        cout << sum << endl;
    }
    return 0;
}
`},
        record: {stdin: '', code: String.raw`#include <iostream>
#include <string>
#include <vector>
using namespace std;

struct Student {
    string name;
    double grade;
};

int main()
{
    vector<Student> s = {{"Ana", 4.5}, {"Marko", 3.8}, {"Jelena", 4.9}};
    Student best = s[0];
    for (const Student &x : s) {
        if (x.grade > best.grade) {
            best = x;
        }
    }
    cout << best.name << " " << best.grade << endl;
    return 0;
}
`},
        recursion: {stdin: '5\n', code: String.raw`#include <iostream>
using namespace std;

long long factorial(int n)
{
    if (n <= 1) {
        return 1;
    }
    return n * factorial(n - 1);
}

int main()
{
    int n;
    cin >> n;
    cout << factorial(n) << endl;
    return 0;
}
`},
    },
    python: {
        readarray: {stdin: ARRAY_IN, code: String.raw`n = int(input())
a = list(map(int, input().split()))
print(sum(a), min(a), max(a))
`},
        bubble: {stdin: ARRAY_IN, code: String.raw`n = int(input())
a = list(map(int, input().split()))
for i in range(n - 1):
    for j in range(n - 1 - i):
        if a[j] > a[j + 1]:
            a[j], a[j + 1] = a[j + 1], a[j]
print(*a)
`},
        binary: {stdin: BINARY_IN, code: String.raw`n = int(input())
a = list(map(int, input().split()))
x = int(input())
low, high, found = 0, n - 1, -1
while low <= high:
    mid = (low + high) // 2
    if a[mid] == x:
        found = mid
        break
    elif a[mid] < x:
        low = mid + 1
    else:
        high = mid - 1
print(found)
`},
        matrix: {stdin: MATRIX_IN, code: String.raw`rows, cols = map(int, input().split())
m = [list(map(int, input().split())) for _ in range(rows)]
for row in m:
    print(sum(row))
`},
        record: {stdin: '', code: String.raw`class Student:
    def __init__(self, name, grade):
        self.name = name
        self.grade = grade


students = [Student("Ana", 4.5), Student("Marko", 3.8), Student("Jelena", 4.9)]
best = max(students, key=lambda s: s.grade)
print(best.name, best.grade)
`},
        recursion: {stdin: '5\n', code: String.raw`def factorial(n):
    if n <= 1:
        return 1
    return n * factorial(n - 1)


n = int(input())
print(factorial(n))
`},
        modules: {stdin: '3\n', files: [{name: 'geometry.py', text: String.raw`import math


def circle_area(r):
    return math.pi * r * r


def rectangle_area(a, b):
    return a * b
`}], code: String.raw`# The functions are in the file geometry.py, one of the files of this program.
from geometry import circle_area, rectangle_area

r = float(input())
print(f"circle: {circle_area(r):.2f}")
print(f"square around it: {rectangle_area(2 * r, 2 * r):g}")
`},
        csvfile: {stdin: '', files: [{name: 'grades.csv', text: GRADES_CSV}], code: String.raw`import csv
import os

with open("grades.csv", newline="") as f:
    rows = list(csv.reader(f))

results = [["name", "average"]]
for name, *grades in rows[1:]:
    average = sum(map(int, grades)) / len(grades)
    results.append([name, f"{average:.2f}"])

base, extension = os.path.splitext("grades.csv")
target = base + "_average" + extension
with open(target, "w", newline="") as f:
    csv.writer(f, lineterminator="\n").writerows(results)

for row in results:
    print(*row)
print("written:", target)
`},
    },
    java: {
        readarray: {stdin: ARRAY_IN, code: String.raw`import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int n = in.nextInt();
        int[] a = new int[n];
        for (int i = 0; i < n; i++) {
            a[i] = in.nextInt();
        }
        int sum = 0, min = a[0], max = a[0];
        for (int x : a) {
            sum += x;
            min = Math.min(min, x);
            max = Math.max(max, x);
        }
        System.out.println(sum + " " + min + " " + max);
    }
}
`},
        bubble: {stdin: ARRAY_IN, code: String.raw`import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int n = in.nextInt();
        int[] a = new int[n];
        for (int i = 0; i < n; i++) {
            a[i] = in.nextInt();
        }
        for (int i = 0; i < n - 1; i++) {
            for (int j = 0; j < n - 1 - i; j++) {
                if (a[j] > a[j + 1]) {
                    int t = a[j];
                    a[j] = a[j + 1];
                    a[j + 1] = t;
                }
            }
        }
        StringBuilder out = new StringBuilder();
        for (int x : a) {
            out.append(x).append(' ');
        }
        System.out.println(out.toString().trim());
    }
}
`},
        binary: {stdin: BINARY_IN, code: String.raw`import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int n = in.nextInt();
        int[] a = new int[n];
        for (int i = 0; i < n; i++) {
            a[i] = in.nextInt();
        }
        int x = in.nextInt();
        int low = 0, high = n - 1, found = -1;
        while (low <= high) {
            int mid = (low + high) / 2;
            if (a[mid] == x) {
                found = mid;
                break;
            } else if (a[mid] < x) {
                low = mid + 1;
            } else {
                high = mid - 1;
            }
        }
        System.out.println(found);
    }
}
`},
        matrix: {stdin: MATRIX_IN, code: String.raw`import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int rows = in.nextInt(), cols = in.nextInt();
        int[][] m = new int[rows][cols];
        for (int i = 0; i < rows; i++) {
            for (int j = 0; j < cols; j++) {
                m[i][j] = in.nextInt();
            }
        }
        for (int[] row : m) {
            int sum = 0;
            for (int x : row) {
                sum += x;
            }
            System.out.println(sum);
        }
    }
}
`},
        record: {stdin: '', code: String.raw`public class Main {
    static class Student {
        String name;
        double grade;

        Student(String name, double grade) {
            this.name = name;
            this.grade = grade;
        }
    }

    public static void main(String[] args) {
        Student[] s = {new Student("Ana", 4.5), new Student("Marko", 3.8), new Student("Jelena", 4.9)};
        Student best = s[0];
        for (Student x : s) {
            if (x.grade > best.grade) {
                best = x;
            }
        }
        System.out.println(best.name + " " + best.grade);
    }
}
`},
        recursion: {stdin: '5\n', code: String.raw`import java.util.Scanner;

public class Main {
    static long factorial(int n) {
        if (n <= 1) {
            return 1;
        }
        return n * factorial(n - 1);
    }

    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int n = in.nextInt();
        System.out.println(factorial(n));
    }
}
`},
    },
    csharp: {
        readarray: {stdin: ARRAY_IN, code: String.raw`using System;
using System.Linq;

class Program
{
    static void Main()
    {
        int n = int.Parse(Console.ReadLine());
        int[] a = Console.ReadLine().Split(' ', StringSplitOptions.RemoveEmptyEntries).Select(int.Parse).ToArray();
        Console.WriteLine($"{a.Sum()} {a.Min()} {a.Max()}");
    }
}
`},
        bubble: {stdin: ARRAY_IN, code: String.raw`using System;
using System.Linq;

class Program
{
    static void Main()
    {
        int n = int.Parse(Console.ReadLine());
        int[] a = Console.ReadLine().Split(' ', StringSplitOptions.RemoveEmptyEntries).Select(int.Parse).ToArray();
        for (int i = 0; i < n - 1; i++)
        {
            for (int j = 0; j < n - 1 - i; j++)
            {
                if (a[j] > a[j + 1])
                {
                    int t = a[j];
                    a[j] = a[j + 1];
                    a[j + 1] = t;
                }
            }
        }
        Console.WriteLine(string.Join(" ", a));
    }
}
`},
        binary: {stdin: BINARY_IN, code: String.raw`using System;
using System.Linq;

class Program
{
    static void Main()
    {
        int n = int.Parse(Console.ReadLine());
        int[] a = Console.ReadLine().Split(' ', StringSplitOptions.RemoveEmptyEntries).Select(int.Parse).ToArray();
        int x = int.Parse(Console.ReadLine());
        int low = 0, high = n - 1, found = -1;
        while (low <= high)
        {
            int mid = (low + high) / 2;
            if (a[mid] == x)
            {
                found = mid;
                break;
            }
            else if (a[mid] < x)
            {
                low = mid + 1;
            }
            else
            {
                high = mid - 1;
            }
        }
        Console.WriteLine(found);
    }
}
`},
        matrix: {stdin: MATRIX_IN, code: String.raw`using System;
using System.Linq;

class Program
{
    static void Main()
    {
        int[] size = Console.ReadLine().Split(' ', StringSplitOptions.RemoveEmptyEntries).Select(int.Parse).ToArray();
        int rows = size[0], cols = size[1];
        int[,] m = new int[rows, cols];
        for (int i = 0; i < rows; i++)
        {
            int[] row = Console.ReadLine().Split(' ', StringSplitOptions.RemoveEmptyEntries).Select(int.Parse).ToArray();
            for (int j = 0; j < cols; j++)
            {
                m[i, j] = row[j];
            }
        }
        for (int i = 0; i < rows; i++)
        {
            int sum = 0;
            for (int j = 0; j < cols; j++)
            {
                sum += m[i, j];
            }
            Console.WriteLine(sum);
        }
    }
}
`},
        record: {stdin: '', code: String.raw`using System;

class Student
{
    public string Name;
    public double Grade;

    public Student(string name, double grade)
    {
        Name = name;
        Grade = grade;
    }
}

class Program
{
    static void Main()
    {
        Student[] s = { new Student("Ana", 4.5), new Student("Marko", 3.8), new Student("Jelena", 4.9) };
        Student best = s[0];
        foreach (Student x in s)
        {
            if (x.Grade > best.Grade)
            {
                best = x;
            }
        }
        Console.WriteLine(best.Name + " " + best.Grade);
    }
}
`},
        recursion: {stdin: '5\n', code: String.raw`using System;

class Program
{
    static long Factorial(int n)
    {
        if (n <= 1)
        {
            return 1;
        }
        return n * Factorial(n - 1);
    }

    static void Main()
    {
        int n = int.Parse(Console.ReadLine());
        Console.WriteLine(Factorial(n));
    }
}
`},
        'cs_database': {
            stdin: '4\n',
            setup: String.raw`CREATE TABLE student (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    average DECIMAL(4,2) NOT NULL
);

INSERT INTO student (name, average) VALUES
    ('Ana', 4.80),
    ('Marko', 3.50),
    ('Jelena', 4.20);
`,
            code: String.raw`using System;
using MySqlConnector;

class Program
{
    static void Main()
    {
        decimal limit = decimal.Parse(Console.ReadLine());
        using (var connection = new MySqlConnection(Environment.GetEnvironmentVariable("CODELAB_DB")))
        {
            connection.Open();

            var insert = new MySqlCommand("INSERT INTO student (name, average) VALUES (@name, @average)", connection);
            insert.Parameters.AddWithValue("@name", "Mila");
            insert.Parameters.AddWithValue("@average", 4.95m);
            Console.WriteLine("Rows added: " + insert.ExecuteNonQuery());

            var select = new MySqlCommand(
                "SELECT name, average FROM student WHERE average > @limit ORDER BY average DESC", connection);
            select.Parameters.AddWithValue("@limit", limit);
            using (var reader = select.ExecuteReader())
            {
                while (reader.Read())
                {
                    Console.WriteLine(reader.GetString("name") + " " + reader.GetDecimal("average"));
                }
            }
        }
    }
}
`,
        },
        'cs_linq': {stdin: '5\nAna 5\nMarko 3\nJelena 5\nPetar 2\nMila 4\n', code: String.raw`using System;
using System.Collections.Generic;
using System.Linq;

class Program
{
    static void Main()
    {
        int n = int.Parse(Console.ReadLine());
        var students = Enumerable.Range(0, n)
            .Select(i => Console.ReadLine().Split(' '))
            .Select(p => new { Name = p[0], Grade = int.Parse(p[1]) })
            .ToList();

        // Where filters, OrderBy sorts, Select takes what is needed.
        var passed = students.Where(s => s.Grade > 2).OrderByDescending(s => s.Grade).ThenBy(s => s.Name);
        Console.WriteLine("passed: " + string.Join(", ", passed.Select(s => s.Name)));

        // The same in the query syntax.
        var best = from s in students where s.Grade == 5 orderby s.Name select s.Name;
        Console.WriteLine("best: " + string.Join(", ", best));

        Console.WriteLine($"sum: {students.Sum(s => s.Grade)}, highest: {students.Max(s => s.Grade)}");

        foreach (var group in students.GroupBy(s => s.Grade).OrderByDescending(g => g.Key))
        {
            Console.WriteLine($"grade {group.Key}: {group.Count()}");
        }
    }
}
`},
    },
    javascript: {
        readarray: {stdin: ARRAY_IN, code: String.raw`const lines = require('fs').readFileSync(0, 'utf8').split('\n');
const n = Number(lines[0]);
const a = lines[1].trim().split(/\s+/).slice(0, n).map(Number);
const sum = a.reduce((s, x) => s + x, 0);
console.log(sum, Math.min(...a), Math.max(...a));
`},
        bubble: {stdin: ARRAY_IN, code: String.raw`const lines = require('fs').readFileSync(0, 'utf8').split('\n');
const n = Number(lines[0]);
const a = lines[1].trim().split(/\s+/).slice(0, n).map(Number);
for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < n - 1 - i; j++) {
        if (a[j] > a[j + 1]) {
            [a[j], a[j + 1]] = [a[j + 1], a[j]];
        }
    }
}
console.log(a.join(' '));
`},
        binary: {stdin: BINARY_IN, code: String.raw`const lines = require('fs').readFileSync(0, 'utf8').split('\n');
const n = Number(lines[0]);
const a = lines[1].trim().split(/\s+/).slice(0, n).map(Number);
const x = Number(lines[2]);
let low = 0;
let high = n - 1;
let found = -1;
while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (a[mid] === x) {
        found = mid;
        break;
    } else if (a[mid] < x) {
        low = mid + 1;
    } else {
        high = mid - 1;
    }
}
console.log(found);
`},
        matrix: {stdin: MATRIX_IN, code: String.raw`const lines = require('fs').readFileSync(0, 'utf8').split('\n');
const [rows, cols] = lines[0].trim().split(/\s+/).map(Number);
const m = [];
for (let i = 1; i <= rows; i++) {
    m.push(lines[i].trim().split(/\s+/).slice(0, cols).map(Number));
}
for (const row of m) {
    console.log(row.reduce((sum, x) => sum + x, 0));
}
`},
        record: {stdin: '', code: String.raw`class Student {
    constructor(name, grade) {
        this.name = name;
        this.grade = grade;
    }
}

const students = [new Student('Ana', 4.5), new Student('Marko', 3.8), new Student('Jelena', 4.9)];
let best = students[0];
for (const s of students) {
    if (s.grade > best.grade) {
        best = s;
    }
}
console.log(best.name, best.grade);
`},
        recursion: {stdin: '5\n', code: String.raw`const n = Number(require('fs').readFileSync(0, 'utf8').trim());

function factorial(k) {
    if (k <= 1) {
        return 1;
    }
    return k * factorial(k - 1);
}

console.log(factorial(n));
`},
        'js_switch': {stdin: '6\n', code: String.raw`const day = Number(require('fs').readFileSync(0, 'utf8').trim());

switch (day) {
    case 1:
        console.log('Monday');
        break;
    case 2:
        console.log('Tuesday');
        break;
    case 3:
        console.log('Wednesday');
        break;
    case 4:
        console.log('Thursday');
        break;
    case 5:
        console.log('Friday');
        break;
    case 6:
    case 7:
        console.log('Weekend');
        break;
    default:
        console.log('Unknown day');
}
`},
        'js_loops': {stdin: ARRAY_IN, code: String.raw`const lines = require('fs').readFileSync(0, 'utf8').split('\n');
const a = lines[1].trim().split(/\s+/).map(Number);

// for: when the index is needed.
let sum = 0;
for (let i = 0; i < a.length; i++) {
    sum += a[i];
}
console.log('sum:', sum);

// for...of goes through the values of an array.
let max = a[0];
for (const x of a) {
    if (x > max) {
        max = x;
    }
}
console.log('max:', max);

// for...in goes through the keys of an object.
const grades = {math: 5, physics: 4, english: 3};
for (const subject in grades) {
    console.log(subject, grades[subject]);
}

// while: the condition is checked before each pass.
let n = a[0];
let digits = 0;
while (n > 0) {
    n = Math.floor(n / 10);
    digits++;
}
console.log('digits of the first number:', digits);

// do...while: the body runs at least once.
let power = 1;
do {
    power *= 2;
} while (power < sum);
console.log('first power of 2 not less than the sum:', power);
`},
        'js_objects': {stdin: '', code: String.raw`const book = {
    title: 'Na Drini cuprija',
    author: 'Ivo Andric',
    year: 1945,
    age(now) {
        return now - this.year;
    },
};

console.log(book.title, '-', book['author']);
console.log('age:', book.age(2026));

book.pages = 400;
delete book.year;
console.log(Object.keys(book).join(', '));

const {title, pages} = book;
console.log(title, pages);

const copy = {...book, title: 'Prokleta avlija'};
console.log(copy.title, '|', book.title);

console.log(JSON.stringify({title, pages}));
`},
        // Lines in quotes: the template literal of this program cannot stand inside one.
        'js_strings': {stdin: 'Programming is a skill that is learned\n', code: [
            'const text = require(\'fs\').readFileSync(0, \'utf8\').trim();',
            'const words = text.split(/\\s+/);',
            '',
            'console.log(\'length:\', text.length);',
            'console.log(\'words:\', words.length);',
            'console.log(text.toUpperCase());',
            'console.log(\'first word:\', words[0]);',
            'console.log(\'contains "is":\', text.includes(\'is\'));',
            'console.log(text.replaceAll(\'is\', \'IS\'));',
            'console.log(\'reversed:\', [...text].reverse().join(\'\'));',
            '',
            'const longest = words.reduce((a, b) => (b.length > a.length ? b : a));',
            '// A template literal puts values into a string.',
            'console.log(`longest word: ${longest} (${longest.length} letters)`);',
            '',
        ].join('\n')},
        'js_collections': {stdin: 'red green blue green red green\n', code: String.raw`// Input: words in one line.
const words = require('fs').readFileSync(0, 'utf8').trim().split(/\s+/);

// A Set keeps each value once.
const unique = new Set(words);
console.log('different words:', unique.size);
console.log([...unique].join(' '));
console.log('has blue:', unique.has('blue'));

// A Map keeps pairs of a key and a value, in the order of insertion.
const count = new Map();
for (const w of words) {
    count.set(w, (count.get(w) || 0) + 1);
}
for (const [word, times] of count) {
    console.log(word, times);
}

const sorted = [...count].sort((a, b) => b[1] - a[1]);
console.log('most frequent:', sorted[0][0]);
`},
        'js_date': {stdin: '2026-12-04\n', code: String.raw`// Input: a date as YYYY-MM-DD.
const [y, m, d] = require('fs').readFileSync(0, 'utf8').trim().split('-').map(Number);

// Months are counted from 0. UTC keeps the result the same in every time zone.
const date = new Date(Date.UTC(y, m - 1, d));
const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
console.log(date.toISOString().slice(0, 10), 'is a', days[date.getUTCDay()]);

const newYear = new Date(Date.UTC(y + 1, 0, 1));
const msPerDay = 24 * 60 * 60 * 1000;
console.log('days to the new year:', (newYear - date) / msPerDay);

const later = new Date(date);
later.setUTCDate(later.getUTCDate() + 100);
console.log('100 days later:', later.toISOString().slice(0, 10));
`},
        'js_async': {stdin: '', code: String.raw`// A promise that is fulfilled with a value after some milliseconds.
const delay = (ms, value) => new Promise((resolve) => setTimeout(() => resolve(value), ms));

const fail = (ms) => new Promise((resolve, reject) => setTimeout(() => reject(new Error('no answer')), ms));

async function main() {
    // One after the other: the times add up.
    console.log(await delay(100, 'first'));
    console.log(await delay(50, 'second'));

    // At the same time: as long as the slowest one, results in the order of the list.
    const all = await Promise.all([delay(100, 'A'), delay(50, 'B')]);
    console.log(all.join(' '));

    try {
        await fail(10);
    } catch (e) {
        console.log('error:', e.message);
    }
}

main().then(() => console.log('done'));
console.log('main has started');
`},
        'js_events': {stdin: '', code: String.raw`const EventEmitter = require('events');

class Thermometer extends EventEmitter {
    measure(value) {
        this.emit('value', value);
        if (value > 30) {
            this.emit('hot', value);
        }
    }
}

const t = new Thermometer();
t.on('value', (v) => console.log('measured', v));
// once: the listener runs only the first time.
t.once('hot', (v) => console.log('warning, hot:', v));
t.on('error', (e) => console.log('error:', e.message));

for (const v of [22, 31, 35]) {
    t.measure(v);
}
t.emit('error', new Error('the sensor is not connected'));
console.log('listeners of value:', t.listenerCount('value'));
`},
        'js_server': {stdin: '', code: String.raw`const http = require('http');

const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/hello') {
        res.writeHead(200, {'Content-Type': 'text/plain; charset=utf-8'});
        res.end('Hello, ' + (url.searchParams.get('name') || 'world') + '!');
    } else {
        res.writeHead(404, {'Content-Type': 'text/plain; charset=utf-8'});
        res.end('not found');
    }
});

// The example sends requests to its own server and then closes it. In a question keep only server.listen(3000):
// the tests send the requests.
server.listen(0, async () => {
    const base = 'http://127.0.0.1:' + server.address().port;
    for (const path of ['/hello', '/hello?name=Ana', '/other']) {
        const res = await fetch(base + path);
        console.log(path, res.status, await res.text());
    }
    server.close();
    server.closeAllConnections();
});
`},
        'js_api': {stdin: '', code: String.raw`const http = require('http');

const todos = [{id: 1, title: 'learn Node.js'}];

// Every answer has a status, headers and a body, here JSON.
function send(res, status, data) {
    res.writeHead(status, {'Content-Type': 'application/json'});
    res.end(JSON.stringify(data));
}

const server = http.createServer((req, res) => {
    if (req.url !== '/api/todos') {
        return send(res, 404, {error: 'not found'});
    }
    if (req.method === 'GET') {
        return send(res, 200, todos);
    }
    if (req.method !== 'POST') {
        return send(res, 405, {error: 'method not allowed'});
    }
    // The body of a request arrives in parts.
    let body = '';
    req.on('data', (chunk) => body += chunk);
    req.on('end', () => {
        try {
            const {title} = JSON.parse(body);
            if (!title) {
                return send(res, 400, {error: 'a title is needed'});
            }
            const todo = {id: todos.length + 1, title};
            todos.push(todo);
            send(res, 201, todo);
        } catch (e) {
            send(res, 400, {error: 'the body is not JSON'});
        }
    });
});

// The example sends requests to its own server and then closes it. In a question keep only server.listen(3000):
// the tests send the requests.
server.listen(0, async () => {
    const show = async (method, body) => {
        const res = await fetch('http://127.0.0.1:' + server.address().port + '/api/todos', {method, body});
        console.log(method, res.status, await res.text());
    };
    await show('GET');
    await show('POST', JSON.stringify({title: 'write a server'}));
    await show('POST', 'not JSON');
    await show('GET');
    server.close();
    server.closeAllConnections();
});
`},
        'js_eventloop': {stdin: '', code: String.raw`// The numbers show the order of the output, not the order of the lines.
console.log('1 the program starts');

setTimeout(() => console.log('6 timeout of 20 ms'), 20);
setTimeout(() => console.log('5 timeout of 0 ms: after the promises'), 0);

Promise.resolve().then(() => console.log('4 then of a resolved promise'));
process.nextTick(() => console.log('3 process.nextTick: before the promises'));

console.log('2 the rest of the program runs first');

// A timer that repeats keeps the program running until it is stopped.
setTimeout(() => {
    let ticks = 0;
    const timer = setInterval(() => {
        ticks++;
        console.log('tick', ticks);
        if (ticks === 3) {
            // Without this line the program does not end: time limit exceeded.
            clearInterval(timer);
            console.log('the timer is stopped, the program ends');
        }
    }, 10);
}, 40);
`},
        'js_npm': {stdin: '', code: String.raw`// lodash and dayjs, NPM packages of the CodeLab runner.
// The next template uses csv-parse. No other package can be used.
// A server without the packages (Jobe) reports: Cannot find module.
const _ = require('lodash');
const dayjs = require('dayjs');

const tasks = [
    {title: 'homework', subject: 'math', due: '2026-12-10'},
    {title: 'report', subject: 'physics', due: '2026-12-08'},
    {title: 'project', subject: 'programming', due: '2026-12-20'},
    {title: 'exercises', subject: 'math', due: '2026-12-07'},
];

// lodash: grouping, sorting and counting.
const bySubject = _.groupBy(tasks, 'subject');
for (const [subject, list] of Object.entries(bySubject)) {
    console.log(subject + ':', _.map(list, 'title').join(', '));
}
console.log('subjects:', _.size(bySubject));

// dayjs: dates, as in the dates template, but shorter.
const today = dayjs('2026-12-06');
for (const task of _.sortBy(tasks, 'due')) {
    const due = dayjs(task.due);
    console.log(task.title, due.format('DD.MM.YYYY'), 'in', due.diff(today, 'day'), 'days');
}
console.log('a week later:', today.add(7, 'day').format('YYYY-MM-DD'));
`},
        'js_csvparse': {stdin: '', files: [{name: 'grades.csv', text: GRADES_CSV}], code: String.raw`// Reading CSV with csv-parse.
// csv-parse is an NPM package of the CodeLab runner: each row becomes an object, named by the first row.
const fs = require('fs');
const {parse} = require('csv-parse/sync');

const students = parse(fs.readFileSync('grades.csv', 'utf8'), {columns: true, cast: true});

const results = students.map(({name, ...grades}) => {
    const values = Object.values(grades);
    return {name, average: values.reduce((sum, g) => sum + g, 0) / values.length};
});

for (const {name, average} of results) {
    console.log(name, average.toFixed(2));
}
const best = results.reduce((a, b) => (b.average > a.average ? b : a));
console.log('best:', best.name);

fs.writeFileSync('grades_average.csv', 'name,average' + String.fromCharCode(10)
    + results.map((r) => r.name + ',' + r.average.toFixed(2)).join(String.fromCharCode(10)) + String.fromCharCode(10));
console.log('written: grades_average.csv');
`},
        modules: {stdin: '3\n', files: [{name: 'geometry.js', text: String.raw`// Only module.exports is seen outside.
const circleArea = (r) => Math.PI * r * r;

function rectangleArea(a, b) {
    return a * b;
}

module.exports = {circleArea, rectangleArea};
`}], code: String.raw`// The functions are in the file geometry.js, one of the files of this program.
const {circleArea, rectangleArea} = require('./geometry.js');

const r = Number(require('fs').readFileSync(0, 'utf8').trim());
console.log('circle:', circleArea(r).toFixed(2));
console.log('square around it:', rectangleArea(2 * r, 2 * r));
`},
        csvfile: {stdin: '', files: [{name: 'grades.csv', text: GRADES_CSV}], code: String.raw`const fs = require('fs');
const path = require('path');

const source = 'grades.csv';
const rows = fs.readFileSync(source, 'utf8').trim().split('\n').map((line) => line.split(','));

const results = [['name', 'average']];
for (const [name, ...grades] of rows.slice(1)) {
    const average = grades.reduce((sum, g) => sum + Number(g), 0) / grades.length;
    results.push([name, average.toFixed(2)]);
}

const {name, ext} = path.parse(source);
const target = name + '_average' + ext;
fs.writeFileSync(target, results.map((row) => row.join(',')).join('\n') + '\n');

for (const row of results) {
    console.log(row.join(' '));
}
console.log('written:', target);
`},
    },
    php: {
        readarray: {stdin: ARRAY_IN, code: String.raw`<?php
$n = (int) trim(fgets(STDIN));
$a = array_map('intval', preg_split('/\s+/', trim(fgets(STDIN))));
echo array_sum($a), " ", min($a), " ", max($a), "\n";
`},
        recursion: {stdin: '5\n', code: String.raw`<?php
function factorial($n)
{
    if ($n <= 1) {
        return 1;
    }
    return $n * factorial($n - 1);
}

$n = (int) trim(fgets(STDIN));
echo factorial($n), "\n";
`},
    },
    pascal: {
        readarray: {stdin: ARRAY_IN, code: String.raw`program ReadArray;

var
    a: array[1..100] of integer;
    n, i, sum, min, max: integer;

begin
    readln(n);
    for i := 1 to n do
        read(a[i]);
    sum := 0;
    min := a[1];
    max := a[1];
    for i := 1 to n do
    begin
        sum := sum + a[i];
        if a[i] < min then
            min := a[i];
        if a[i] > max then
            max := a[i];
    end;
    writeln(sum, ' ', min, ' ', max);
end.
`},
        recursion: {stdin: '5\n', code: String.raw`program Factorial;

function fact(n: integer): longint;
begin
    if n <= 1 then
        fact := 1
    else
        fact := n * fact(n - 1);
end;

var
    n: integer;

begin
    readln(n);
    writeln(fact(n));
end.
`},
    },
    mysql: {
        'sql_school': {
            stdin: '',
            setup: String.raw`CREATE TABLE student (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    class_name VARCHAR(10) NOT NULL
);

CREATE TABLE subject (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(80) NOT NULL UNIQUE
);

CREATE TABLE grade (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    subject_id INT NOT NULL,
    value INT NOT NULL,
    FOREIGN KEY (student_id) REFERENCES student (id) ON DELETE CASCADE,
    FOREIGN KEY (subject_id) REFERENCES subject (id) ON DELETE CASCADE
);

INSERT INTO student (id, name, class_name) VALUES
    (1, 'Ana Petrovic', '3-1'),
    (2, 'Marko Ilic', '3-1'),
    (3, 'Jelena Savic', '3-2');

INSERT INTO subject (id, title) VALUES
    (1, 'Baze podataka'),
    (2, 'Programiranje');

INSERT INTO grade (id, student_id, subject_id, value) VALUES
    (1, 1, 1, 5),
    (2, 1, 2, 5),
    (3, 2, 1, 4),
    (4, 3, 2, 5);
`,
            code: String.raw`SELECT s.name, sub.title, g.value
FROM student s
JOIN grade g ON s.id = g.student_id
JOIN subject sub ON sub.id = g.subject_id
ORDER BY s.name, sub.title;
`,
        },
        'sql_library': {
            stdin: '',
            setup: String.raw`CREATE TABLE author (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(80) NOT NULL
);

CREATE TABLE book (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(120) NOT NULL,
    author_id INT NOT NULL,
    year_published INT,
    FOREIGN KEY (author_id) REFERENCES author (id) ON DELETE CASCADE
);

CREATE TABLE member (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(80) NOT NULL,
    email VARCHAR(120) UNIQUE
);

CREATE TABLE loan (
    id INT AUTO_INCREMENT PRIMARY KEY,
    book_id INT NOT NULL,
    member_id INT NOT NULL,
    loan_date DATE NOT NULL,
    FOREIGN KEY (book_id) REFERENCES book (id) ON DELETE CASCADE,
    FOREIGN KEY (member_id) REFERENCES member (id) ON DELETE CASCADE
);

INSERT INTO author (id, name) VALUES
    (1, 'Ivo Andric'),
    (2, 'Mesa Selimovic');

INSERT INTO book (id, title, author_id, year_published) VALUES
    (1, 'Na Drini cuprija', 1, 1945),
    (2, 'Prokleta avlija', 1, 1954),
    (3, 'Dervis i smrt', 2, 1966);

INSERT INTO member (id, full_name, email) VALUES
    (1, 'Milan Jovanovic', 'milan@example.com'),
    (2, 'Sara Nikolic', 'sara@example.com');

INSERT INTO loan (id, book_id, member_id, loan_date) VALUES
    (1, 1, 1, '2026-10-01'),
    (2, 3, 2, '2026-10-05');
`,
            code: String.raw`SELECT b.title, a.name AS author, m.full_name AS borrower, l.loan_date
FROM loan l
JOIN book b ON b.id = l.book_id
JOIN author a ON a.id = b.author_id
JOIN member m ON m.id = l.member_id
ORDER BY l.loan_date;
`,
        },
        'sql_shop': {
            stdin: '',
            setup: String.raw`CREATE TABLE customer (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    city VARCHAR(60)
);

CREATE TABLE product (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    price DECIMAL(10, 2) NOT NULL
);

CREATE TABLE orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    customer_id INT NOT NULL,
    order_date DATE NOT NULL,
    FOREIGN KEY (customer_id) REFERENCES customer (id) ON DELETE CASCADE
);

CREATE TABLE order_item (
    order_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    PRIMARY KEY (order_id, product_id),
    FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES product (id) ON DELETE RESTRICT
);

INSERT INTO customer (id, name, city) VALUES
    (1, 'Nikola Kostic', 'Pirot'),
    (2, 'Mina Djordjevic', 'Nis');

INSERT INTO product (id, name, price) VALUES
    (1, 'Tastatura', 3500.00),
    (2, 'Mis', 1800.00);

INSERT INTO orders (id, customer_id, order_date) VALUES
    (1, 1, '2026-11-10'),
    (2, 2, '2026-11-12');

INSERT INTO order_item (order_id, product_id, quantity) VALUES
    (1, 1, 1),
    (1, 2, 2),
    (2, 1, 1);
`,
            code: String.raw`SELECT c.name, o.order_date, SUM(oi.quantity * p.price) AS total
FROM orders o
JOIN customer c ON c.id = o.customer_id
JOIN order_item oi ON oi.order_id = o.id
JOIN product p ON p.id = oi.product_id
GROUP BY o.id, c.name, o.order_date
ORDER BY o.order_date;
`,
        },
    },
};

/** @type {Object<string, Object<string, {code: string, stdin: string}>>} The programs and the ciphers of a language. */
export const TEMPLATES = Object.fromEntries(Object.entries(PROGRAMS)
    .map(([lang, list]) => [lang, {...list, ...CIPHER_TEMPLATES[lang]}]));

/**
 * The templates of a language, in their order.
 *
 * @param {string} lang
 * @returns {Array<{key: string, code: string, stdin: string, files: (Array|undefined)}>}
 */
export const templatesFor = (lang) => TEMPLATE_KEYS.filter((key) => TEMPLATES[lang]?.[key])
    .map((key) => ({key, ...TEMPLATES[lang][key]}));

/**
 * The files of a template to add to the files of the block: those whose name is not there yet, as far as there is room.
 *
 * @param {{files: (Array<{name: string, text: string}>|undefined)}} template
 * @param {Array<{name: string}>} present files of the block
 * @param {number} max the most files a block keeps
 * @returns {Array<{name: string, text: string}>}
 */
export const filesToAdd = (template, present, max) => (template.files || [])
    .filter((file) => !present.some((p) => p.name === file.name))
    .slice(0, Math.max(0, max - present.length));
