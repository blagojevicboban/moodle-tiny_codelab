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
use tiny_codelab\local\backend;
use tiny_codelab\local\binary;
use tiny_codelab\local\interactive;
use tiny_codelab\local\jobe;
use tiny_codelab\local\languages;
use tiny_codelab\local\runner_client;

/**
 * Web service tiny_codelab_run: runs a program on the Jobe server for the Run button of editors and examples.
 *
 * @package    tiny_codelab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class run extends external_api {
    /**
     * Parameters.
     *
     * @return external_function_parameters
     */
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'contextid' => new external_value(PARAM_INT, 'Context of the page with the program'),
            'lang' => new external_value(
                PARAM_ALPHA,
                'Language: c, cpp, python, java, csharp, javascript, pascal, php, one of the runner, or web (grading)'
            ),
            'code' => new external_value(PARAM_RAW, 'Program'),
            'stdin' => new external_value(PARAM_RAW, 'Standard input', VALUE_DEFAULT, ''),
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
            'compiler' => new external_value(PARAM_ALPHANUMEXT, 'C/C++ compiler profile (gcc, msvc, clang)', VALUE_DEFAULT, ''),
            'std' => new external_value(PARAM_RAW_TRIMMED, 'C/C++ language standard', VALUE_DEFAULT, ''),
            'setup' => new external_value(
                PARAM_RAW,
                'SQL that prepares the database: before the steps (SQL), or of the program (C#)',
                VALUE_DEFAULT,
                ''
            ),
            'steps' => new external_value(
                PARAM_RAW,
                'SQL with practice accounts: JSON list of steps ({sql, as}, {grant}, {revoke}) instead of the program',
                VALUE_DEFAULT,
                ''
            ),
            'args' => new external_multiple_structure(
                new external_value(PARAM_RAW, 'One command line argument'),
                'Command line arguments of the program (at most 16, each at most 256 characters; not for SQL)',
                VALUE_DEFAULT,
                []
            ),
        ]);
    }

    /**
     * Run the program.
     *
     * @param int $contextid
     * @param string $lang
     * @param string $code
     * @param string $stdin
     * @param array $files
     * @param string $compiler
     * @param string $std
     * @param string $setup
     * @param string $steps
     * @param array $args command line arguments of the program
     * @return array
     */
    public static function execute(
        int $contextid,
        string $lang,
        string $code,
        string $stdin = '',
        array $files = [],
        string $compiler = '',
        string $std = '',
        string $setup = '',
        string $steps = '',
        array $args = []
    ): array {
        global $USER;
        $params = self::validate_parameters(
            self::execute_parameters(),
            [
                'contextid' => $contextid,
                'lang' => $lang,
                'code' => $code,
                'stdin' => $stdin,
                'files' => $files,
                'compiler' => $compiler,
                'std' => $std,
                'setup' => $setup,
                'steps' => $steps,
                'args' => $args,
            ]
        );
        $context = \context::instance_by_id($params['contextid']);
        self::validate_context($context);
        require_capability('tiny/codelab:run', $context);

        // SQL runs only on the interactive server (CodeLab runner); without one it is not available.
        $runner = in_array($params['lang'], interactive::ONLY, true);
        if ($runner && !in_array($params['lang'], interactive::languages(), true)) {
            return self::result(['status' => 'nolanguage']);
        }
        // HTML/CSS/JS tests of qtype_codelab (Run tests in an attempt): graded on the runner only.
        $graded = in_array($params['lang'], interactive::GRADED, true);
        if ($graded && !interactive::graded_available($params['lang'])) {
            return self::result(['status' => 'nolanguage']);
        }
        $runner = $runner || $graded;
        if (!$runner && !isset(jobe::LANGUAGES[$params['lang']])) {
            throw new \invalid_parameter_exception('Unknown language');
        }
        if (strlen($params['code']) > jobe::MAX_SIZE || strlen($params['stdin']) > jobe::MAX_SIZE) {
            return self::result(['status' => 'toolarge']);
        }
        // Steps (practice accounts) exist for SQL only; the runner checks every step, here only the shape.
        $steps = null;
        // A C# program with a database runs on the CodeLab runner, also on a site with Jobe.
        $database = $params['lang'] === 'csharp' && trim($params['setup']) !== '';
        if ($database && !languages::databases()) {
            return self::result(['status' => 'nolanguage']);
        }
        if ($params['steps'] !== '' || $params['setup'] !== '') {
            if ($params['lang'] !== 'mysql' && (!$database || $params['steps'] !== '')) {
                throw new \invalid_parameter_exception('Steps are for SQL only');
            }
            if (strlen($params['steps']) > jobe::MAX_SIZE || strlen($params['setup']) > jobe::MAX_SIZE) {
                return self::result(['status' => 'toolarge']);
            }
            if ($params['steps'] !== '') {
                $steps = json_decode($params['steps'], true);
                if (!is_array($steps) || !array_is_list($steps) || count($steps) < 1 || count($steps) > 50) {
                    throw new \invalid_parameter_exception('Invalid steps');
                }
            }
        }
        $cleanfiles = [];
        $seen = [];
        $total = 0;
        if (count($params['files']) > languages::MAX_FILES) {
            return self::result(['status' => 'toolarge']);
        }
        foreach ($params['files'] as $file) {
            $name = (string) $file['name'];
            $text = (string) $file['text'];
            if (!languages::valid_file($name) || isset($seen[$name])) {
                throw new \invalid_parameter_exception('Invalid file name');
            }
            // Jobe refuses the whole run.
            if (str_contains($name, '/') && !backend::on_runner($params['lang'])) {
                return self::result(['status' => 'nofolders']);
            }
            $encoding = (string) ($file['encoding'] ?? '');
            if (!binary::valid($file)) {
                throw new \invalid_parameter_exception('Invalid file content');
            }
            $size = strlen(binary::bytes($file));
            if ($size > jobe::MAX_SIZE) {
                return self::result(['status' => 'toolarge']);
            }
            $total += $size;
            if ($total > languages::MAX_FILES_SIZE) {
                return self::result(['status' => 'toolarge']);
            }
            $seen[$name] = true;
            $cleanfiles[] = ['name' => $name, 'text' => $text] + ($encoding === '' ? [] : ['encoding' => $encoding]);
        }
        $cleanargs = array_values(array_map('strval', $params['args']));
        if (count($cleanargs) > 16 || ($cleanargs && $params['lang'] === 'mysql')) {
            throw new \invalid_parameter_exception('Invalid command line arguments');
        }
        foreach ($cleanargs as $arg) {
            if (strlen($arg) > 256 || str_contains($arg, "\0")) {
                throw new \invalid_parameter_exception('Invalid command line argument');
            }
        }
        if (!self::allow_run((int) $USER->id)) {
            return self::result(['status' => 'ratelimit']);
        }
        $client = $database || backend::on_runner($params['lang']) ? new runner_client() : new jobe();
        return self::result($client->run(
            $params['lang'],
            $params['code'],
            $params['stdin'],
            $cleanfiles,
            $params['compiler'],
            $params['std'],
            $params['setup'],
            $steps,
            $cleanargs
        ));
    }

    /**
     * Count the run and say whether the user may run now (runs per minute from the settings, 0: no limit).
     *
     * @param int $userid
     * @return bool
     */
    public static function allow_run(int $userid): bool {
        $limit = (int) get_config('tiny_codelab', 'ratelimit');
        if ($limit <= 0) {
            return true;
        }
        $cache = \cache::make('tiny_codelab', 'runs');
        $now = time();
        $times = array_values(array_filter((array) ($cache->get($userid) ?: []), fn($t) => $t > $now - 60));
        if (count($times) >= $limit) {
            return false;
        }
        $times[] = $now;
        $cache->set($userid, $times);
        return true;
    }

    /**
     * A result with every field.
     *
     * @param array $result
     * @return array
     */
    protected static function result(array $result): array {
        return array_merge(['status' => 'error', 'outcome' => 0, 'cmpinfo' => '', 'stdout' => '', 'stderr' => ''], $result);
    }

    /**
     * Result.
     *
     * @return external_single_structure
     */
    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'status' => new external_value(PARAM_ALPHA, 'ok, compile, runtime, time, memory, illegal, busy, error, ' .
                'notconfigured, nolanguage, nofolders, toolarge or ratelimit'),
            'outcome' => new external_value(PARAM_INT, 'Jobe outcome code, 0 when Jobe was not asked'),
            'cmpinfo' => new external_value(PARAM_RAW, 'Compiler messages'),
            'stdout' => new external_value(PARAM_RAW, 'Standard output'),
            'stderr' => new external_value(PARAM_RAW, 'Standard error'),
            // Only from the CodeLab runner 0.9.0 and later; Jobe gives no time.
            'time' => new external_value(PARAM_FLOAT, 'Seconds the program ran, without the compilation', VALUE_OPTIONAL),
            // Only from the CodeLab runner 0.13.0 and later; Jobe gives no memory.
            'memory' => new external_value(PARAM_INT, 'Peak memory used by the program in KB', VALUE_OPTIONAL),
            'files' => new external_multiple_structure(
                new external_single_structure([
                    'name' => new external_value(PARAM_RAW, 'File name'),
                    'text' => new external_value(PARAM_RAW, 'File text'),
                    'size' => new external_value(PARAM_INT, 'Full character or byte size'),
                    // Images only from the CodeLab runner 0.37.0 and later, binary files from 0.48.0.
                    'type' => new external_value(
                        PARAM_RAW,
                        'image/png, image/svg+xml, or application/octet-stream for a binary file',
                        VALUE_OPTIONAL
                    ),
                    'data' => new external_value(
                        PARAM_RAW,
                        'The bytes in base64: none of an image that is too large, the first 64 KB of a binary file',
                        VALUE_OPTIONAL
                    ),
                ]),
                'Files created or changed by the program',
                VALUE_OPTIONAL
            ),
        ]);
    }
}
