<?php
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

namespace tiny_codelab\local;

/**
 * Tests of binary files.
 *
 * @package    tiny_codelab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \tiny_codelab\local\binary
 */
final class binary_test extends \advanced_testcase {
    public function test_hexadecimal_digits(): void {
        $bytes = implode('', array_map('chr', range(0, 255)));
        $this->assertSame($bytes, binary::from_hex(binary::to_hex($bytes)));
        $this->assertSame("48 65 6C\n", binary::to_hex('Hel') . "\n");
        $this->assertSame('Hel', binary::from_hex(" 48656c\r\n"));
        $this->assertSame('', binary::from_hex(''));
        $this->assertSame('', binary::to_hex(''));
        $this->assertNull(binary::from_hex('4'));
        $this->assertNull(binary::from_hex('4G'));
    }

    /**
     * The same lines as hexLines() of tiny_codelab/hexview-lazy (tests/hexview.test.mjs).
     */
    public function test_lines(): void {
        $lines = binary::lines(implode('', array_map('chr', range(0, 255))));
        $this->assertCount(16, $lines);
        $this->assertSame('00000040  40 41 42 43 44 45 46 47  48 49 4A 4B 4C 4D 4E 4F  @ABCDEFGHIJKLMNO', $lines[4]);
        $this->assertSame(strpos($lines[4], '@ABC'), strpos(binary::lines("Hi\0")[0], 'Hi.'));
        $this->assertSame([], binary::lines(''));
        $eight = ['00000000  41 41 41 41 41 41 41 41   AAAAAAAA', '00000008  42                        B'];
        $this->assertSame($eight, binary::lines('AAAAAAAAB', 8));
    }

    public function test_bytes_after_a_run(): void {
        $this->assertSame("\0\1", binary::bytes_after(['text' => 'AAE=', 'encoding' => 'base64']));
        $file = ['text' => '', 'type' => binary::TYPE, 'data' => 'AAE='];
        $this->assertSame("\0\1", binary::bytes_after($file + ['size' => 2]));
        // Only the first bytes came.
        $this->assertNull(binary::bytes_after($file + ['size' => 70000]));
        // The size of a text is in the characters of JavaScript.
        $this->assertSame('čaša 😀', binary::bytes_after(['text' => 'čaša 😀', 'size' => 7]));
        $this->assertNull(binary::bytes_after(['text' => 'ча', 'size' => 3]));
        $this->assertNull(binary::bytes_after(['text' => '', 'size' => 2000000, 'type' => 'image/png']));
    }
}
