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
 * Templates of classic ciphers (Caesar, Vigenere, columnar transposition, Playfair) for every language that has
 * program templates. Each one reads the key from the first line and the text from the second, and prints the encrypted
 * text and then the decrypted one. The same input gives the same output in every language.
 *
 * Caesar and Vigenere keep the case of letters and leave other characters as they are. Transposition and Playfair
 * work on the letters A to Z only, in upper case; Playfair writes J as I and fills pairs with X (Q after an X).
 *
 * @module     tiny_codelab/ciphertemplates-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const CAESAR_IN = '3\nSastanak je u podne!\n';
const VIGENERE_IN = 'SIFRA\nSastanak je u podne!\n';
const TRANSPOSITION_IN = 'ZEBRA\nSastanak je u podne!\n';
const PLAYFAIR_IN = 'MONARHIJA\nSastanak je u podne!\n';

/** @type {Object<string, Object<string, {code: string, stdin: string}>>} */
export const CIPHER_TEMPLATES = {
    c: {
        'cipher_caesar': {stdin: CAESAR_IN, code: String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Input: the shift, then the text. */
void caesar(char *s, int shift)
{
    shift = (shift % 26 + 26) % 26;
    for (; *s; s++) {
        if (*s >= 'a' && *s <= 'z') {
            *s = 'a' + (*s - 'a' + shift) % 26;
        } else if (*s >= 'A' && *s <= 'Z') {
            *s = 'A' + (*s - 'A' + shift) % 26;
        }
    }
}

int main(void)
{
    char line[32], text[1000];
    fgets(line, sizeof line, stdin);
    fgets(text, sizeof text, stdin);
    text[strcspn(text, "\r\n")] = '\0';
    int shift = atoi(line);
    caesar(text, shift);
    printf("%s\n", text);
    caesar(text, -shift);
    printf("%s\n", text);
    return 0;
}
`},
        'cipher_vigenere': {stdin: VIGENERE_IN, code: String.raw`#include <stdio.h>
#include <string.h>

/* Input: the key (letters), then the text. sign is 1 to encrypt, -1 to decrypt. */
void vigenere(char *s, const char *key, int sign)
{
    int m = strlen(key), j = 0;
    for (; *s; s++) {
        char base;
        if (*s >= 'a' && *s <= 'z') {
            base = 'a';
        } else if (*s >= 'A' && *s <= 'Z') {
            base = 'A';
        } else {
            continue;
        }
        char k = key[j++ % m];
        int shift = k >= 'a' ? k - 'a' : k - 'A';
        *s = base + (*s - base + sign * shift + 26) % 26;
    }
}

int main(void)
{
    char key[100], text[1000];
    fgets(key, sizeof key, stdin);
    fgets(text, sizeof text, stdin);
    key[strcspn(key, "\r\n")] = '\0';
    text[strcspn(text, "\r\n")] = '\0';
    vigenere(text, key, 1);
    printf("%s\n", text);
    vigenere(text, key, -1);
    printf("%s\n", text);
    return 0;
}
`},
        'cipher_transposition': {stdin: TRANSPOSITION_IN, code: String.raw`#include <stdio.h>
#include <string.h>

/* Input: the key, then the text. The text is written in rows under the key and read column by column. */
void letters(const char *in, char *out)
{
    for (; *in; in++) {
        if (*in >= 'a' && *in <= 'z') {
            *out++ = *in - 'a' + 'A';
        } else if (*in >= 'A' && *in <= 'Z') {
            *out++ = *in;
        }
    }
    *out = '\0';
}

/* The columns in the alphabetical order of the letters of the key. */
void column_order(const char *key, int *order)
{
    int m = strlen(key);
    for (int i = 0; i < m; i++) {
        int j = i;
        while (j > 0 && key[order[j - 1]] > key[i]) {
            order[j] = order[j - 1];
            j--;
        }
        order[j] = i;
    }
}

int main(void)
{
    char line[1000], key[1000], text[1000], coded[1000], plain[1000];
    fgets(line, sizeof line, stdin);
    letters(line, key);
    fgets(line, sizeof line, stdin);
    letters(line, text);
    int m = strlen(key), n = strlen(text);
    int order[1000];
    column_order(key, order);

    int pos = 0;
    for (int c = 0; c < m; c++) {
        for (int i = order[c]; i < n; i += m) {
            coded[pos++] = text[i];
        }
    }
    coded[n] = '\0';
    printf("%s\n", coded);

    pos = 0;
    for (int c = 0; c < m; c++) {
        for (int i = order[c]; i < n; i += m) {
            plain[i] = coded[pos++];
        }
    }
    plain[n] = '\0';
    printf("%s\n", plain);
    return 0;
}
`},
        'cipher_playfair': {stdin: PLAYFAIR_IN, code: String.raw`#include <stdio.h>
#include <string.h>

/* Input: the key, then the text. */
void letters(const char *in, char *out)
{
    for (; *in; in++) {
        char c = *in;
        if (c >= 'a' && c <= 'z') {
            c = c - 'a' + 'A';
        }
        if (c >= 'A' && c <= 'Z') {
            *out++ = c == 'J' ? 'I' : c;
        }
    }
    *out = '\0';
}

/* The 5 x 5 square: the letters of the key, then the rest of the alphabet without J. */
void make_square(const char *key, char *square)
{
    char all[1100];
    strcpy(all, key);
    strcat(all, "ABCDEFGHIKLMNOPQRSTUVWXYZ");
    int n = 0;
    square[0] = '\0';
    for (int i = 0; all[i]; i++) {
        if (!strchr(square, all[i])) {
            square[n++] = all[i];
            square[n] = '\0';
        }
    }
}

/* Pairs of different letters; X (or Q after an X) fills a double letter and an odd end. */
void make_pairs(const char *text, char *pairs)
{
    int n = strlen(text), i = 0, len = 0;
    while (i < n) {
        char a = text[i];
        char b = a == 'X' ? 'Q' : 'X';
        if (i + 1 < n && text[i + 1] != a) {
            b = text[i + 1];
            i += 2;
        } else {
            i++;
        }
        pairs[len++] = a;
        pairs[len++] = b;
    }
    pairs[len] = '\0';
}

/* shift is 1 to encrypt, 4 to decrypt. */
void playfair(char *s, const char *square, int shift)
{
    for (int i = 0; s[i]; i += 2) {
        int p = strchr(square, s[i]) - square;
        int q = strchr(square, s[i + 1]) - square;
        int r1 = p / 5, c1 = p % 5, r2 = q / 5, c2 = q % 5;
        if (r1 == r2) {
            c1 = (c1 + shift) % 5;
            c2 = (c2 + shift) % 5;
        } else if (c1 == c2) {
            r1 = (r1 + shift) % 5;
            r2 = (r2 + shift) % 5;
        } else {
            int t = c1;
            c1 = c2;
            c2 = t;
        }
        s[i] = square[r1 * 5 + c1];
        s[i + 1] = square[r2 * 5 + c2];
    }
}

int main(void)
{
    char line[1000], key[1000], text[1000], square[26], pairs[2000];
    fgets(line, sizeof line, stdin);
    letters(line, key);
    fgets(line, sizeof line, stdin);
    letters(line, text);
    make_square(key, square);
    make_pairs(text, pairs);
    playfair(pairs, square, 1);
    printf("%s\n", pairs);
    playfair(pairs, square, 4);
    printf("%s\n", pairs);
    return 0;
}
`},
    },
    cpp: {
        'cipher_caesar': {stdin: CAESAR_IN, code: String.raw`#include <iostream>
#include <string>
using namespace std;

// Input: the shift, then the text.
string caesar(string s, int shift)
{
    shift = (shift % 26 + 26) % 26;
    for (char &c : s) {
        if (c >= 'a' && c <= 'z') {
            c = 'a' + (c - 'a' + shift) % 26;
        } else if (c >= 'A' && c <= 'Z') {
            c = 'A' + (c - 'A' + shift) % 26;
        }
    }
    return s;
}

int main()
{
    string line, text;
    getline(cin, line);
    getline(cin, text);
    int shift = stoi(line);
    string coded = caesar(text, shift);
    cout << coded << endl;
    cout << caesar(coded, -shift) << endl;
    return 0;
}
`},
        'cipher_vigenere': {stdin: VIGENERE_IN, code: String.raw`#include <iostream>
#include <string>
using namespace std;

// Input: the key (letters), then the text. sign is 1 to encrypt, -1 to decrypt.
string vigenere(string s, const string &key, int sign)
{
    size_t j = 0;
    for (char &c : s) {
        char base;
        if (c >= 'a' && c <= 'z') {
            base = 'a';
        } else if (c >= 'A' && c <= 'Z') {
            base = 'A';
        } else {
            continue;
        }
        char k = key[j++ % key.size()];
        int shift = k >= 'a' ? k - 'a' : k - 'A';
        c = base + (c - base + sign * shift + 26) % 26;
    }
    return s;
}

int main()
{
    string key, text;
    cin >> key;
    cin.ignore(1000, '\n');
    getline(cin, text);
    string coded = vigenere(text, key, 1);
    cout << coded << endl;
    cout << vigenere(coded, key, -1) << endl;
    return 0;
}
`},
        'cipher_transposition': {stdin: TRANSPOSITION_IN, code: String.raw`#include <algorithm>
#include <iostream>
#include <string>
#include <vector>
using namespace std;

// Input: the key, then the text. The text is written in rows under the key and read column by column.
string letters(const string &s)
{
    string out;
    for (char c : s) {
        if (c >= 'a' && c <= 'z') {
            out += c - 'a' + 'A';
        } else if (c >= 'A' && c <= 'Z') {
            out += c;
        }
    }
    return out;
}

int main()
{
    string key, text;
    getline(cin, key);
    getline(cin, text);
    key = letters(key);
    text = letters(text);
    size_t m = key.size(), n = text.size();

    // The columns in the alphabetical order of the letters of the key.
    vector<size_t> order(m);
    for (size_t i = 0; i < m; i++) {
        order[i] = i;
    }
    stable_sort(order.begin(), order.end(), [&](size_t a, size_t b) { return key[a] < key[b]; });

    string coded;
    for (size_t c : order) {
        for (size_t i = c; i < n; i += m) {
            coded += text[i];
        }
    }
    cout << coded << endl;

    string plain(n, ' ');
    size_t pos = 0;
    for (size_t c : order) {
        for (size_t i = c; i < n; i += m) {
            plain[i] = coded[pos++];
        }
    }
    cout << plain << endl;
    return 0;
}
`},
        'cipher_playfair': {stdin: PLAYFAIR_IN, code: String.raw`#include <iostream>
#include <string>
using namespace std;

// Input: the key, then the text.
string letters(const string &s)
{
    string out;
    for (char c : s) {
        if (c >= 'a' && c <= 'z') {
            c = c - 'a' + 'A';
        }
        if (c >= 'A' && c <= 'Z') {
            out += c == 'J' ? 'I' : c;
        }
    }
    return out;
}

// The 5 x 5 square: the letters of the key, then the rest of the alphabet without J.
string makeSquare(const string &key)
{
    string square;
    for (char c : key + "ABCDEFGHIKLMNOPQRSTUVWXYZ") {
        if (square.find(c) == string::npos) {
            square += c;
        }
    }
    return square;
}

// Pairs of different letters; X (or Q after an X) fills a double letter and an odd end.
string makePairs(const string &text)
{
    string pairs;
    size_t i = 0;
    while (i < text.size()) {
        char a = text[i];
        char b = a == 'X' ? 'Q' : 'X';
        if (i + 1 < text.size() && text[i + 1] != a) {
            b = text[i + 1];
            i += 2;
        } else {
            i++;
        }
        pairs += a;
        pairs += b;
    }
    return pairs;
}

// shift is 1 to encrypt, 4 to decrypt.
string playfair(string s, const string &square, int shift)
{
    for (size_t i = 0; i < s.size(); i += 2) {
        int p = square.find(s[i]), q = square.find(s[i + 1]);
        int r1 = p / 5, c1 = p % 5, r2 = q / 5, c2 = q % 5;
        if (r1 == r2) {
            c1 = (c1 + shift) % 5;
            c2 = (c2 + shift) % 5;
        } else if (c1 == c2) {
            r1 = (r1 + shift) % 5;
            r2 = (r2 + shift) % 5;
        } else {
            swap(c1, c2);
        }
        s[i] = square[r1 * 5 + c1];
        s[i + 1] = square[r2 * 5 + c2];
    }
    return s;
}

int main()
{
    string key, text;
    getline(cin, key);
    getline(cin, text);
    string square = makeSquare(letters(key));
    string coded = playfair(makePairs(letters(text)), square, 1);
    cout << coded << endl;
    cout << playfair(coded, square, 4) << endl;
    return 0;
}
`},
    },
    python: {
        'cipher_caesar': {stdin: CAESAR_IN, code: String.raw`# Input: the shift, then the text.
def caesar(text, shift):
    out = ""
    for c in text:
        if "a" <= c <= "z":
            c = chr((ord(c) - ord("a") + shift) % 26 + ord("a"))
        elif "A" <= c <= "Z":
            c = chr((ord(c) - ord("A") + shift) % 26 + ord("A"))
        out += c
    return out


shift = int(input())
text = input()
coded = caesar(text, shift)
print(coded)
print(caesar(coded, -shift))
`},
        'cipher_vigenere': {stdin: VIGENERE_IN, code: String.raw`# Input: the key (letters), then the text.
# sign is 1 to encrypt, -1 to decrypt.
def vigenere(text, key, sign):
    out = ""
    j = 0
    for c in text:
        if "a" <= c <= "z" or "A" <= c <= "Z":
            base = ord("a") if c >= "a" else ord("A")
            shift = ord(key[j % len(key)].upper()) - ord("A")
            c = chr((ord(c) - base + sign * shift) % 26 + base)
            j += 1
        out += c
    return out


key = input().strip()
text = input()
coded = vigenere(text, key, 1)
print(coded)
print(vigenere(coded, key, -1))
`},
        'cipher_transposition': {stdin: TRANSPOSITION_IN, code: String.raw`# Input: the key, then the text.
# The text is written in rows under the key and read column by column.
def letters(s):
    return "".join(c for c in s.upper() if "A" <= c <= "Z")


key = letters(input())
text = letters(input())
m, n = len(key), len(text)

# The columns in the alphabetical order of the letters of the key.
order = sorted(range(m), key=lambda i: key[i])

coded = "".join(text[c::m] for c in order)
print(coded)

plain = [""] * n
pos = 0
for c in order:
    for i in range(c, n, m):
        plain[i] = coded[pos]
        pos += 1
print("".join(plain))
`},
        'cipher_playfair': {stdin: PLAYFAIR_IN, code: String.raw`# Input: the key, then the text.
def letters(s):
    return "".join(c for c in s.upper() if "A" <= c <= "Z").replace("J", "I")


# The 5 x 5 square: the letters of the key, then the rest of the alphabet without J.
def make_square(key):
    square = ""
    for c in key + "ABCDEFGHIKLMNOPQRSTUVWXYZ":
        if c not in square:
            square += c
    return square


# Pairs of different letters; X (or Q after an X) fills a double letter and an odd end.
def make_pairs(text):
    pairs = ""
    i = 0
    while i < len(text):
        a = text[i]
        if i + 1 < len(text) and text[i + 1] != a:
            b = text[i + 1]
            i += 2
        else:
            b = "Q" if a == "X" else "X"
            i += 1
        pairs += a + b
    return pairs


# shift is 1 to encrypt, 4 to decrypt.
def playfair(s, square, shift):
    out = ""
    for i in range(0, len(s), 2):
        r1, c1 = divmod(square.index(s[i]), 5)
        r2, c2 = divmod(square.index(s[i + 1]), 5)
        if r1 == r2:
            c1, c2 = (c1 + shift) % 5, (c2 + shift) % 5
        elif c1 == c2:
            r1, r2 = (r1 + shift) % 5, (r2 + shift) % 5
        else:
            c1, c2 = c2, c1
        out += square[r1 * 5 + c1] + square[r2 * 5 + c2]
    return out


square = make_square(letters(input()))
coded = playfair(make_pairs(letters(input())), square, 1)
print(coded)
print(playfair(coded, square, 4))
`},
    },
    java: {
        'cipher_caesar': {stdin: CAESAR_IN, code: String.raw`import java.util.Scanner;

public class Main {
    static String caesar(String s, int shift) {
        shift = (shift % 26 + 26) % 26;
        StringBuilder out = new StringBuilder();
        for (char c : s.toCharArray()) {
            if (c >= 'a' && c <= 'z') {
                c = (char) ('a' + (c - 'a' + shift) % 26);
            } else if (c >= 'A' && c <= 'Z') {
                c = (char) ('A' + (c - 'A' + shift) % 26);
            }
            out.append(c);
        }
        return out.toString();
    }

    // Input: the shift, then the text.
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int shift = Integer.parseInt(in.nextLine().trim());
        String text = in.nextLine();
        String coded = caesar(text, shift);
        System.out.println(coded);
        System.out.println(caesar(coded, -shift));
    }
}
`},
        'cipher_vigenere': {stdin: VIGENERE_IN, code: String.raw`import java.util.Scanner;

public class Main {
    // sign is 1 to encrypt, -1 to decrypt.
    static String vigenere(String s, String key, int sign) {
        StringBuilder out = new StringBuilder();
        int j = 0;
        for (char c : s.toCharArray()) {
            if (c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z') {
                char base = c >= 'a' ? 'a' : 'A';
                int shift = Character.toUpperCase(key.charAt(j++ % key.length())) - 'A';
                c = (char) (base + (c - base + sign * shift + 26) % 26);
            }
            out.append(c);
        }
        return out.toString();
    }

    // Input: the key (letters), then the text.
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        String key = in.nextLine().trim();
        String text = in.nextLine();
        String coded = vigenere(text, key, 1);
        System.out.println(coded);
        System.out.println(vigenere(coded, key, -1));
    }
}
`},
        'cipher_transposition': {stdin: TRANSPOSITION_IN, code: String.raw`import java.util.Scanner;

public class Main {
    static String letters(String s) {
        return s.toUpperCase().replaceAll("[^A-Z]", "");
    }

    // Input: the key, then the text. The text is written in rows under the key and read column by column.
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        String key = letters(in.nextLine());
        String text = letters(in.nextLine());
        int m = key.length(), n = text.length();

        // The columns in the alphabetical order of the letters of the key.
        int[] order = new int[m];
        for (int i = 0; i < m; i++) {
            int j = i;
            while (j > 0 && key.charAt(order[j - 1]) > key.charAt(i)) {
                order[j] = order[j - 1];
                j--;
            }
            order[j] = i;
        }

        StringBuilder coded = new StringBuilder();
        for (int c : order) {
            for (int i = c; i < n; i += m) {
                coded.append(text.charAt(i));
            }
        }
        System.out.println(coded);

        char[] plain = new char[n];
        int pos = 0;
        for (int c : order) {
            for (int i = c; i < n; i += m) {
                plain[i] = coded.charAt(pos++);
            }
        }
        System.out.println(new String(plain));
    }
}
`},
        'cipher_playfair': {stdin: PLAYFAIR_IN, code: String.raw`import java.util.Scanner;

public class Main {
    static String letters(String s) {
        return s.toUpperCase().replaceAll("[^A-Z]", "").replace('J', 'I');
    }

    // The 5 x 5 square: the letters of the key, then the rest of the alphabet without J.
    static String makeSquare(String key) {
        String square = "";
        for (char c : (key + "ABCDEFGHIKLMNOPQRSTUVWXYZ").toCharArray()) {
            if (square.indexOf(c) < 0) {
                square += c;
            }
        }
        return square;
    }

    // Pairs of different letters; X (or Q after an X) fills a double letter and an odd end.
    static String makePairs(String text) {
        StringBuilder pairs = new StringBuilder();
        int i = 0;
        while (i < text.length()) {
            char a = text.charAt(i);
            char b = a == 'X' ? 'Q' : 'X';
            if (i + 1 < text.length() && text.charAt(i + 1) != a) {
                b = text.charAt(i + 1);
                i += 2;
            } else {
                i++;
            }
            pairs.append(a).append(b);
        }
        return pairs.toString();
    }

    // shift is 1 to encrypt, 4 to decrypt.
    static String playfair(String s, String square, int shift) {
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < s.length(); i += 2) {
            int p = square.indexOf(s.charAt(i)), q = square.indexOf(s.charAt(i + 1));
            int r1 = p / 5, c1 = p % 5, r2 = q / 5, c2 = q % 5;
            if (r1 == r2) {
                c1 = (c1 + shift) % 5;
                c2 = (c2 + shift) % 5;
            } else if (c1 == c2) {
                r1 = (r1 + shift) % 5;
                r2 = (r2 + shift) % 5;
            } else {
                int t = c1;
                c1 = c2;
                c2 = t;
            }
            out.append(square.charAt(r1 * 5 + c1)).append(square.charAt(r2 * 5 + c2));
        }
        return out.toString();
    }

    // Input: the key, then the text.
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        String square = makeSquare(letters(in.nextLine()));
        String coded = playfair(makePairs(letters(in.nextLine())), square, 1);
        System.out.println(coded);
        System.out.println(playfair(coded, square, 4));
    }
}
`},
    },
    csharp: {
        'cipher_caesar': {stdin: CAESAR_IN, code: String.raw`using System;

class Program
{
    static string Caesar(string s, int shift)
    {
        shift = (shift % 26 + 26) % 26;
        char[] a = s.ToCharArray();
        for (int i = 0; i < a.Length; i++)
        {
            if (a[i] >= 'a' && a[i] <= 'z')
            {
                a[i] = (char)('a' + (a[i] - 'a' + shift) % 26);
            }
            else if (a[i] >= 'A' && a[i] <= 'Z')
            {
                a[i] = (char)('A' + (a[i] - 'A' + shift) % 26);
            }
        }
        return new string(a);
    }

    // Input: the shift, then the text.
    static void Main()
    {
        int shift = int.Parse(Console.ReadLine());
        string text = Console.ReadLine();
        string coded = Caesar(text, shift);
        Console.WriteLine(coded);
        Console.WriteLine(Caesar(coded, -shift));
    }
}
`},
        'cipher_vigenere': {stdin: VIGENERE_IN, code: String.raw`using System;

class Program
{
    // sign is 1 to encrypt, -1 to decrypt.
    static string Vigenere(string s, string key, int sign)
    {
        char[] a = s.ToCharArray();
        int j = 0;
        for (int i = 0; i < a.Length; i++)
        {
            if (a[i] >= 'a' && a[i] <= 'z' || a[i] >= 'A' && a[i] <= 'Z')
            {
                char first = a[i] >= 'a' ? 'a' : 'A';
                int shift = char.ToUpper(key[j++ % key.Length]) - 'A';
                a[i] = (char)(first + (a[i] - first + sign * shift + 26) % 26);
            }
        }
        return new string(a);
    }

    // Input: the key (letters), then the text.
    static void Main()
    {
        string key = Console.ReadLine().Trim();
        string text = Console.ReadLine();
        string coded = Vigenere(text, key, 1);
        Console.WriteLine(coded);
        Console.WriteLine(Vigenere(coded, key, -1));
    }
}
`},
        'cipher_transposition': {stdin: TRANSPOSITION_IN, code: String.raw`using System;
using System.Linq;
using System.Text;

class Program
{
    static string Letters(string s)
    {
        return new string(s.ToUpper().Where(c => c >= 'A' && c <= 'Z').ToArray());
    }

    // Input: the key, then the text. The text is written in rows under the key and read column by column.
    static void Main()
    {
        string key = Letters(Console.ReadLine());
        string text = Letters(Console.ReadLine());
        int m = key.Length, n = text.Length;

        // The columns in the alphabetical order of the letters of the key.
        int[] order = Enumerable.Range(0, m).OrderBy(i => key[i]).ToArray();

        var coded = new StringBuilder();
        foreach (int c in order)
        {
            for (int i = c; i < n; i += m)
            {
                coded.Append(text[i]);
            }
        }
        Console.WriteLine(coded);

        char[] plain = new char[n];
        int pos = 0;
        foreach (int c in order)
        {
            for (int i = c; i < n; i += m)
            {
                plain[i] = coded[pos++];
            }
        }
        Console.WriteLine(new string(plain));
    }
}
`},
        'cipher_playfair': {stdin: PLAYFAIR_IN, code: String.raw`using System;
using System.Linq;
using System.Text;

class Program
{
    static string Letters(string s)
    {
        return new string(s.ToUpper().Where(c => c >= 'A' && c <= 'Z').ToArray()).Replace('J', 'I');
    }

    // The 5 x 5 square: the letters of the key, then the rest of the alphabet without J.
    static string MakeSquare(string key)
    {
        return new string((key + "ABCDEFGHIKLMNOPQRSTUVWXYZ").Distinct().ToArray());
    }

    // Pairs of different letters; X (or Q after an X) fills a double letter and an odd end.
    static string MakePairs(string text)
    {
        var pairs = new StringBuilder();
        int i = 0;
        while (i < text.Length)
        {
            char a = text[i];
            char b = a == 'X' ? 'Q' : 'X';
            if (i + 1 < text.Length && text[i + 1] != a)
            {
                b = text[i + 1];
                i += 2;
            }
            else
            {
                i++;
            }
            pairs.Append(a).Append(b);
        }
        return pairs.ToString();
    }

    // shift is 1 to encrypt, 4 to decrypt.
    static string Playfair(string s, string square, int shift)
    {
        var result = new StringBuilder();
        for (int i = 0; i < s.Length; i += 2)
        {
            int p = square.IndexOf(s[i]), q = square.IndexOf(s[i + 1]);
            int r1 = p / 5, c1 = p % 5, r2 = q / 5, c2 = q % 5;
            if (r1 == r2)
            {
                c1 = (c1 + shift) % 5;
                c2 = (c2 + shift) % 5;
            }
            else if (c1 == c2)
            {
                r1 = (r1 + shift) % 5;
                r2 = (r2 + shift) % 5;
            }
            else
            {
                int t = c1;
                c1 = c2;
                c2 = t;
            }
            result.Append(square[r1 * 5 + c1]).Append(square[r2 * 5 + c2]);
        }
        return result.ToString();
    }

    // Input: the key, then the text.
    static void Main()
    {
        string square = MakeSquare(Letters(Console.ReadLine()));
        string coded = Playfair(MakePairs(Letters(Console.ReadLine())), square, 1);
        Console.WriteLine(coded);
        Console.WriteLine(Playfair(coded, square, 4));
    }
}
`},
    },
    javascript: {
        'cipher_caesar': {stdin: CAESAR_IN, code: String.raw`// Input: the shift, then the text.
const lines = require('fs').readFileSync(0, 'utf8').split(/\r?\n/);

function caesar(text, shift) {
    return text.replace(/[a-z]/gi, (c) => {
        const base = c >= 'a' ? 97 : 65;
        const x = (c.charCodeAt(0) - base + shift % 26 + 26) % 26;
        return String.fromCharCode(base + x);
    });
}

const shift = Number(lines[0]);
const coded = caesar(lines[1], shift);
console.log(coded);
console.log(caesar(coded, -shift));
`},
        'cipher_vigenere': {stdin: VIGENERE_IN, code: String.raw`// Input: the key (letters), then the text.
const lines = require('fs').readFileSync(0, 'utf8').split(/\r?\n/);

// sign is 1 to encrypt, -1 to decrypt.
function vigenere(text, key, sign) {
    let j = 0;
    return text.replace(/[a-z]/gi, (c) => {
        const base = c >= 'a' ? 97 : 65;
        const shift = key.toUpperCase().charCodeAt(j++ % key.length) - 65;
        const x = (c.charCodeAt(0) - base + sign * shift + 26) % 26;
        return String.fromCharCode(base + x);
    });
}

const key = lines[0].trim();
const coded = vigenere(lines[1], key, 1);
console.log(coded);
console.log(vigenere(coded, key, -1));
`},
        'cipher_transposition': {stdin: TRANSPOSITION_IN, code: String.raw`// Input: the key, then the text.
// The text is written in rows under the key and read column by column.
const lines = require('fs').readFileSync(0, 'utf8').split(/\r?\n/);
const letters = (s) => s.toUpperCase().replace(/[^A-Z]/g, '');

const key = letters(lines[0]);
const text = letters(lines[1]);
const m = key.length;
const n = text.length;

// The columns in the alphabetical order of the letters of the key.
const order = [...key].map((letter, i) => i).sort((a, b) => key.charCodeAt(a) - key.charCodeAt(b));

let coded = '';
for (const c of order) {
    for (let i = c; i < n; i += m) {
        coded += text[i];
    }
}
console.log(coded);

const plain = new Array(n);
let pos = 0;
for (const c of order) {
    for (let i = c; i < n; i += m) {
        plain[i] = coded[pos++];
    }
}
console.log(plain.join(''));
`},
        'cipher_playfair': {stdin: PLAYFAIR_IN, code: String.raw`// Input: the key, then the text.
const lines = require('fs').readFileSync(0, 'utf8').split(/\r?\n/);
const letters = (s) => s.toUpperCase().replace(/[^A-Z]/g, '').replace(/J/g, 'I');

// The 5 x 5 square: the letters of the key, then the rest of the alphabet without J.
const makeSquare = (key) => [...new Set(key + 'ABCDEFGHIKLMNOPQRSTUVWXYZ')].join('');

// Pairs of different letters; X (or Q after an X) fills a double letter and an odd end.
function makePairs(text) {
    let pairs = '';
    let i = 0;
    while (i < text.length) {
        const a = text[i];
        let b = a === 'X' ? 'Q' : 'X';
        if (i + 1 < text.length && text[i + 1] !== a) {
            b = text[i + 1];
            i += 2;
        } else {
            i++;
        }
        pairs += a + b;
    }
    return pairs;
}

// shift is 1 to encrypt, 4 to decrypt.
function playfair(s, square, shift) {
    let out = '';
    for (let i = 0; i < s.length; i += 2) {
        const p = square.indexOf(s[i]);
        const q = square.indexOf(s[i + 1]);
        let r1 = Math.floor(p / 5);
        let c1 = p % 5;
        let r2 = Math.floor(q / 5);
        let c2 = q % 5;
        if (r1 === r2) {
            c1 = (c1 + shift) % 5;
            c2 = (c2 + shift) % 5;
        } else if (c1 === c2) {
            r1 = (r1 + shift) % 5;
            r2 = (r2 + shift) % 5;
        } else {
            [c1, c2] = [c2, c1];
        }
        out += square[r1 * 5 + c1] + square[r2 * 5 + c2];
    }
    return out;
}

const square = makeSquare(letters(lines[0]));
const coded = playfair(makePairs(letters(lines[1])), square, 1);
console.log(coded);
console.log(playfair(coded, square, 4));
`},
    },
    php: {
        'cipher_caesar': {stdin: CAESAR_IN, code: String.raw`<?php
// Input: the shift, then the text.
function caesar($text, $shift)
{
    $shift = ($shift % 26 + 26) % 26;
    for ($i = 0; $i < strlen($text); $i++) {
        $c = $text[$i];
        if ($c >= 'a' && $c <= 'z') {
            $text[$i] = chr((ord($c) - ord('a') + $shift) % 26 + ord('a'));
        } else if ($c >= 'A' && $c <= 'Z') {
            $text[$i] = chr((ord($c) - ord('A') + $shift) % 26 + ord('A'));
        }
    }
    return $text;
}

$shift = (int) trim(fgets(STDIN));
$text = rtrim(fgets(STDIN), "\r\n");
$coded = caesar($text, $shift);
echo $coded, "\n";
echo caesar($coded, -$shift), "\n";
`},
        'cipher_vigenere': {stdin: VIGENERE_IN, code: String.raw`<?php
// Input: the key (letters), then the text. $sign is 1 to encrypt, -1 to decrypt.
function vigenere($text, $key, $sign)
{
    $j = 0;
    for ($i = 0; $i < strlen($text); $i++) {
        $c = $text[$i];
        if (ctype_alpha($c)) {
            $base = ord(ctype_lower($c) ? 'a' : 'A');
            $shift = ord(strtoupper($key[$j++ % strlen($key)])) - ord('A');
            $text[$i] = chr((ord($c) - $base + $sign * $shift + 26) % 26 + $base);
        }
    }
    return $text;
}

$key = trim(fgets(STDIN));
$text = rtrim(fgets(STDIN), "\r\n");
$coded = vigenere($text, $key, 1);
echo $coded, "\n";
echo vigenere($coded, $key, -1), "\n";
`},
        'cipher_transposition': {stdin: TRANSPOSITION_IN, code: String.raw`<?php
// Input: the key, then the text. The text is written in rows under the key and read column by column.
function letters($s)
{
    return preg_replace('/[^A-Z]/', '', strtoupper($s));
}

$key = letters(fgets(STDIN));
$text = letters(fgets(STDIN));
$m = strlen($key);
$n = strlen($text);

// The columns in the alphabetical order of the letters of the key.
$order = range(0, $m - 1);
usort($order, fn($a, $b) => [$key[$a], $a] <=> [$key[$b], $b]);

$coded = '';
foreach ($order as $c) {
    for ($i = $c; $i < $n; $i += $m) {
        $coded .= $text[$i];
    }
}
echo $coded, "\n";

$plain = str_repeat(' ', $n);
$pos = 0;
foreach ($order as $c) {
    for ($i = $c; $i < $n; $i += $m) {
        $plain[$i] = $coded[$pos++];
    }
}
echo $plain, "\n";
`},
        'cipher_playfair': {stdin: PLAYFAIR_IN, code: String.raw`<?php
// Input: the key, then the text.
function letters($s)
{
    return str_replace('J', 'I', preg_replace('/[^A-Z]/', '', strtoupper($s)));
}

// The 5 x 5 square: the letters of the key, then the rest of the alphabet without J.
function make_square($key)
{
    return implode('', array_unique(str_split($key . 'ABCDEFGHIKLMNOPQRSTUVWXYZ')));
}

// Pairs of different letters; X (or Q after an X) fills a double letter and an odd end.
function make_pairs($text)
{
    $pairs = '';
    $i = 0;
    while ($i < strlen($text)) {
        $a = $text[$i];
        $b = $a == 'X' ? 'Q' : 'X';
        if ($i + 1 < strlen($text) && $text[$i + 1] != $a) {
            $b = $text[$i + 1];
            $i += 2;
        } else {
            $i++;
        }
        $pairs .= $a . $b;
    }
    return $pairs;
}

// $shift is 1 to encrypt, 4 to decrypt.
function playfair($s, $square, $shift)
{
    $out = '';
    for ($i = 0; $i < strlen($s); $i += 2) {
        $p = strpos($square, $s[$i]);
        $q = strpos($square, $s[$i + 1]);
        [$r1, $c1, $r2, $c2] = [intdiv($p, 5), $p % 5, intdiv($q, 5), $q % 5];
        if ($r1 == $r2) {
            $c1 = ($c1 + $shift) % 5;
            $c2 = ($c2 + $shift) % 5;
        } else if ($c1 == $c2) {
            $r1 = ($r1 + $shift) % 5;
            $r2 = ($r2 + $shift) % 5;
        } else {
            [$c1, $c2] = [$c2, $c1];
        }
        $out .= $square[$r1 * 5 + $c1] . $square[$r2 * 5 + $c2];
    }
    return $out;
}

$square = make_square(letters(fgets(STDIN)));
$coded = playfair(make_pairs(letters(fgets(STDIN))), $square, 1);
echo $coded, "\n";
echo playfair($coded, $square, 4), "\n";
`},
    },
    pascal: {
        'cipher_caesar': {stdin: CAESAR_IN, code: String.raw`program Caesar;

{ Input: the shift, then the text. }
function code(s: ansistring; shift: integer): ansistring;
var
    i: integer;
begin
    shift := (shift mod 26 + 26) mod 26;
    for i := 1 to length(s) do
        if s[i] in ['a'..'z'] then
            s[i] := chr((ord(s[i]) - ord('a') + shift) mod 26 + ord('a'))
        else if s[i] in ['A'..'Z'] then
            s[i] := chr((ord(s[i]) - ord('A') + shift) mod 26 + ord('A'));
    code := s;
end;

var
    shift: integer;
    text, coded: ansistring;

begin
    readln(shift);
    readln(text);
    coded := code(text, shift);
    writeln(coded);
    writeln(code(coded, -shift));
end.
`},
        'cipher_vigenere': {stdin: VIGENERE_IN, code: String.raw`program Vigenere;

{ Input: the key (letters), then the text. sign is 1 to encrypt, -1 to decrypt. }
function code(s, key: ansistring; sign: integer): ansistring;
var
    i, j, shift, first: integer;
begin
    j := 0;
    for i := 1 to length(s) do
        if s[i] in ['a'..'z', 'A'..'Z'] then
        begin
            if s[i] in ['a'..'z'] then
                first := ord('a')
            else
                first := ord('A');
            shift := ord(upcase(key[j mod length(key) + 1])) - ord('A');
            s[i] := chr((ord(s[i]) - first + sign * shift + 26) mod 26 + first);
            j := j + 1;
        end;
    code := s;
end;

var
    key, text, coded: ansistring;

begin
    readln(key);
    readln(text);
    coded := code(text, key, 1);
    writeln(coded);
    writeln(code(coded, key, -1));
end.
`},
        'cipher_transposition': {stdin: TRANSPOSITION_IN, code: String.raw`program Transposition;

{ Input: the key, then the text. The text is written in rows under the key and read column by column. }
function letters(s: ansistring): ansistring;
var
    i: integer;
    res: ansistring;
begin
    res := '';
    for i := 1 to length(s) do
        if upcase(s[i]) in ['A'..'Z'] then
            res := res + upcase(s[i]);
    letters := res;
end;

var
    key, text, coded, plain: ansistring;
    order: array[1..255] of integer;
    m, n, i, j, c, pos: integer;

begin
    readln(key);
    readln(text);
    key := letters(key);
    text := letters(text);
    m := length(key);
    n := length(text);

    { The columns in the alphabetical order of the letters of the key. }
    fillchar(order, sizeof(order), 0);
    for i := 1 to m do
    begin
        j := i;
        while (j > 1) and (key[order[j - 1]] > key[i]) do
        begin
            order[j] := order[j - 1];
            j := j - 1;
        end;
        order[j] := i;
    end;

    coded := '';
    for c := 1 to m do
    begin
        i := order[c];
        while i <= n do
        begin
            coded := coded + text[i];
            i := i + m;
        end;
    end;
    writeln(coded);

    plain := coded;
    pos := 1;
    for c := 1 to m do
    begin
        i := order[c];
        while i <= n do
        begin
            plain[i] := coded[pos];
            pos := pos + 1;
            i := i + m;
        end;
    end;
    writeln(plain);
end.
`},
        'cipher_playfair': {stdin: PLAYFAIR_IN, code: String.raw`program Playfair;

{ Input: the key, then the text. }
function letters(s: ansistring): ansistring;
var
    i: integer;
    ch: char;
    res: ansistring;
begin
    res := '';
    for i := 1 to length(s) do
    begin
        ch := upcase(s[i]);
        if ch = 'J' then
            ch := 'I';
        if ch in ['A'..'Z'] then
            res := res + ch;
    end;
    letters := res;
end;

{ The 5 x 5 square: the letters of the key, then the rest of the alphabet without J. }
function makeSquare(key: ansistring): ansistring;
var
    i: integer;
    all, res: ansistring;
begin
    all := key + 'ABCDEFGHIKLMNOPQRSTUVWXYZ';
    res := '';
    for i := 1 to length(all) do
        if pos(all[i], res) = 0 then
            res := res + all[i];
    makeSquare := res;
end;

{ Pairs of different letters; X (or Q after an X) fills a double letter and an odd end. }
function makePairs(text: ansistring): ansistring;
var
    i: integer;
    a, b: char;
    res: ansistring;
begin
    res := '';
    i := 1;
    while i <= length(text) do
    begin
        a := text[i];
        if a = 'X' then
            b := 'Q'
        else
            b := 'X';
        if (i < length(text)) and (text[i + 1] <> a) then
        begin
            b := text[i + 1];
            i := i + 2;
        end
        else
            i := i + 1;
        res := res + a + b;
    end;
    makePairs := res;
end;

{ shift is 1 to encrypt, 4 to decrypt. }
function code(s, square: ansistring; shift: integer): ansistring;
var
    i, p, q, r1, c1, r2, c2, t: integer;
begin
    i := 1;
    while i < length(s) do
    begin
        p := pos(s[i], square) - 1;
        q := pos(s[i + 1], square) - 1;
        r1 := p div 5;
        c1 := p mod 5;
        r2 := q div 5;
        c2 := q mod 5;
        if r1 = r2 then
        begin
            c1 := (c1 + shift) mod 5;
            c2 := (c2 + shift) mod 5;
        end
        else if c1 = c2 then
        begin
            r1 := (r1 + shift) mod 5;
            r2 := (r2 + shift) mod 5;
        end
        else
        begin
            t := c1;
            c1 := c2;
            c2 := t;
        end;
        s[i] := square[r1 * 5 + c1 + 1];
        s[i + 1] := square[r2 * 5 + c2 + 1];
        i := i + 2;
    end;
    code := s;
end;

var
    key, text, square, coded: ansistring;

begin
    readln(key);
    readln(text);
    square := makeSquare(letters(key));
    coded := code(makePairs(letters(text)), square, 1);
    writeln(coded);
    writeln(code(coded, square, 4));
end.
`},
    },
};
