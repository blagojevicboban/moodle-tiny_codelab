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

namespace tiny_codelab\external;

use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_multiple_structure;
use core_external\external_single_structure;
use core_external\external_value;
use tiny_codelab\local\binary;
use tiny_codelab\local\compiler;
use tiny_codelab\local\jobe;
use tiny_codelab\local\languages;
use tiny_codelab\local\runner_client;

/**
 * Web service tiny_codelab_measure: the run time of a program for several sizes of its input (the complexity chart),
 * measured by the CodeLab runner.
 *
 * @package    tiny_codelab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class measure extends external_api {
    /** Most sizes of one measuring. */
    const MAX_SIZES = 12;

    /** The biggest size. */
    const MAX_N = 1000000000;

    /** Longest input template. */
    const MAX_TEMPLATE = 2000;

    /**
     * Parameters.
     *
     * @return external_function_parameters
     */
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'contextid' => new external_value(PARAM_INT, 'Context of the page with the program'),
            'lang' => new external_value(PARAM_ALPHA, 'Language'),
            'code' => new external_value(PARAM_RAW, 'Program'),
            'template' => new external_value(PARAM_RAW, 'Input of a size: text with {n}, {random}, {sorted} and {reversed}'),
            'sizes' => new external_multiple_structure(new external_value(PARAM_INT, 'Size n'), 'Sizes, at most 12'),
            'files' => new external_multiple_structure(
                new external_single_structure([
                    'name' => new external_value(PARAM_RAW, 'File name'),
                    'text' => new external_value(PARAM_RAW, 'File text, or the base64 of its bytes'),
                    'encoding' => new external_value(PARAM_ALPHANUM, 'base64 for a binary file', VALUE_OPTIONAL),
                ]),
                'Input files in the working folder',
                VALUE_DEFAULT,
                []
            ),
            'args' => new external_multiple_structure(
                new external_value(PARAM_RAW, 'One command line argument'),
                'Command line arguments of the program',
                VALUE_DEFAULT,
                []
            ),
            'compiler' => new external_value(PARAM_ALPHANUMEXT, 'C/C++ compiler profile (gcc, msvc, clang)', VALUE_DEFAULT, ''),
            'std' => new external_value(PARAM_RAW_TRIMMED, 'C/C++ language standard', VALUE_DEFAULT, ''),
        ]);
    }

    /**
     * Measure the program.
     *
     * @param int $contextid
     * @param string $lang
     * @param string $code
     * @param string $template
     * @param int[] $sizes
     * @param array $files
     * @param string[] $args
     * @param string $compiler
     * @param string $std
     * @return array
     */
    public static function execute(
        int $contextid,
        string $lang,
        string $code,
        string $template,
        array $sizes,
        array $files = [],
        array $args = [],
        string $compiler = '',
        string $std = ''
    ): array {
        global $USER;
        $params = self::validate_parameters(self::execute_parameters(), [
            'contextid' => $contextid,
            'lang' => $lang,
            'code' => $code,
            'template' => $template,
            'sizes' => $sizes,
            'files' => $files,
            'args' => $args,
            'compiler' => $compiler,
            'std' => $std,
        ]);
        $context = \context::instance_by_id($params['contextid']);
        self::validate_context($context);
        require_capability('tiny/codelab:run', $context);

        $count = count($params['sizes']);
        if ($count < 1 || $count > self::MAX_SIZES || min($params['sizes']) < 1 || max($params['sizes']) > self::MAX_N) {
            throw new \invalid_parameter_exception('Invalid sizes');
        }
        // The names of the files and the arguments are checked by the runner.
        if (array_filter($params['files'], fn($file) => !binary::valid($file))) {
            throw new \invalid_parameter_exception('Invalid file content');
        }
        $texts = array_merge([$params['code']], array_map([binary::class, 'bytes'], $params['files']));
        if (
            max(array_map('strlen', $texts)) > jobe::MAX_SIZE || strlen($params['template']) > self::MAX_TEMPLATE
                || count($params['files']) > 5 || count($params['args']) > 16
        ) {
            return self::result('toolarge');
        }
        if (!in_array($params['lang'], languages::measurable(), true)) {
            return self::result('nolanguage');
        }
        if (!run::allow_run((int) $USER->id)) {
            return self::result('ratelimit');
        }
        // Measuring takes many seconds: the other pages of the user must not wait for it.
        \core\session\manager::write_close();
        $options = compiler::payload($params['lang'], $params['compiler'], $params['std']);
        if ($params['files']) {
            $options['files'] = array_map([binary::class, 'for_runner'], array_values($params['files']));
        }
        if ($params['args']) {
            $options['args'] = array_values($params['args']);
        }
        $answer = (new runner_client())->measure(
            $params['lang'],
            $params['code'],
            $params['template'],
            array_values($params['sizes']),
            $options
        );
        return self::result($answer['status'], $answer['message'], $answer['points']);
    }

    /**
     * A result with every field.
     *
     * @param string $status
     * @param string $message
     * @param array $points
     * @return array
     */
    protected static function result(string $status, string $message = '', array $points = []): array {
        return ['status' => $status, 'message' => $message, 'points' => $points];
    }

    /**
     * Result.
     *
     * @return external_single_structure
     */
    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'status' => new external_value(PARAM_ALPHA, 'ok (measured), compile, busy, error, notconfigured, nolanguage, ' .
                'toolarge, ratelimit, quota, suspended or expired'),
            'message' => new external_value(PARAM_RAW, 'Messages of the compiler or of the server'),
            'points' => new external_multiple_structure(
                new external_single_structure([
                    'n' => new external_value(PARAM_INT, 'Size'),
                    'status' => new external_value(PARAM_ALPHA, 'ok, time, memory, runtime, toolarge or skipped'),
                    'time' => new external_value(PARAM_FLOAT, 'Seconds the program ran', VALUE_OPTIONAL),
                    'message' => new external_value(PARAM_RAW, 'What the program wrote to its standard error', VALUE_OPTIONAL),
                ]),
                'The sizes in order'
            ),
        ]);
    }
}
