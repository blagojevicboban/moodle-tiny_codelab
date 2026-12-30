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
 * Binary files of a program (.bin, .dat): an input file with 'encoding' => 'base64' has the base64 of its bytes in
 * 'text'; a file after a run has them in 'data'.
 *
 * @package    tiny_codelab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class binary {
    /** Type of a binary file after a run. */
    const TYPE = 'application/octet-stream';

    /** Bytes in a line of hexadecimal digits. */
    const ROW = 16;

    /**
     * Whether an input file is a text, or valid base64.
     *
     * @param array $file
     * @return bool
     */
    public static function valid(array $file): bool {
        $encoding = (string) ($file['encoding'] ?? '');
        return $encoding === '' || ($encoding === 'base64' && base64_decode((string) $file['text'], true) !== false);
    }

    /**
     * The bytes of an input file.
     *
     * @param array $file
     * @return string
     */
    public static function bytes(array $file): string {
        $text = (string) $file['text'];
        return ($file['encoding'] ?? '') === 'base64' ? (string) base64_decode($text) : $text;
    }

    /**
     * An input file as the CodeLab runner takes it: a binary file without a text, so that a runner older than 0.48.0
     * refuses it instead of writing the base64 into the file.
     *
     * @param array $file
     * @return array
     */
    public static function for_runner(array $file): array {
        return empty($file['encoding']) ? $file
            : ['name' => $file['name'], 'encoding' => $file['encoding'], 'data' => $file['text']];
    }

    /**
     * The bytes of a file after a run.
     *
     * @param array $file
     * @return string|null null when only a part of them is known
     */
    public static function bytes_after(array $file): ?string {
        if (isset($file['encoding'])) {
            return self::bytes($file);
        }
        if (isset($file['data'])) {
            $bytes = (string) base64_decode($file['data']);
            return strlen($bytes) === (int) ($file['size'] ?? strlen($bytes)) ? $bytes : null;
        }
        // An image that is too large, or a text that is cut.
        $cut = isset($file['size']) && $file['size'] > strlen(\core_text::convert($file['text'], 'utf-8', 'utf-16le')) / 2;
        return isset($file['type']) || $cut ? null : (string) $file['text'];
    }

    /**
     * Bytes as hexadecimal digits, 16 bytes in a line.
     *
     * @param string $bytes
     * @return string
     */
    public static function to_hex(string $bytes): string {
        $lines = array_map(
            fn($row) => implode(' ', str_split(strtoupper(bin2hex($row)), 2)),
            $bytes === '' ? [] : str_split($bytes, self::ROW)
        );
        return implode("\n", $lines);
    }

    /**
     * The lines of a view of bytes, as in tiny_codelab/hexview-lazy: the offset, 16 bytes and their characters (a dot for
     * the others).
     *
     * @param string $bytes
     * @param int $size bytes in a line (8 where two views stand side by side)
     * @return string[]
     */
    public static function lines(string $bytes, int $size = self::ROW): array {
        $lines = [];
        foreach ($bytes === '' ? [] : str_split($bytes, $size) as $i => $row) {
            $digits = str_split(strtoupper(bin2hex($row)), 2);
            $halves = array_map(fn($half) => implode(' ', $half), array_chunk($digits, self::ROW / 2));
            $digits = str_pad(implode('  ', $halves), $size * 3);
            $lines[] = sprintf('%08X  %s  %s', $i * $size, $digits, preg_replace('/[^ -~]/', '.', $row));
        }
        return $lines;
    }

    /**
     * The bytes of a text of hexadecimal digits, with or without white space.
     *
     * @param string $text
     * @return string|null null when it is something else
     */
    public static function from_hex(string $text): ?string {
        $digits = preg_replace('/\s+/', '', $text);
        return strlen($digits) % 2 === 0 && preg_match('/^[0-9a-f]*$/iD', $digits) ? (string) hex2bin($digits) : null;
    }
}
