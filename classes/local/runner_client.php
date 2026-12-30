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
 * Runs for grading on the interactive server (CodeLab runner), for the languages Jobe does not have (SQL): Moodle's
 * server sends the program to POST /run, signed with the shared secret, and gets the output as from Jobe. For SQL the
 * output is only the result tables of the mariadb client.
 *
 * @package    tiny_codelab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class runner_client extends jobe {
    /** Seconds before a run refused as busy is sent once more. */
    const BUSY_PAUSE = 3;

    /** @var int memory limit in MB, 0 for runner's default */
    protected $memorylimit = 0;

    /**
     * Client of the runner of the settings.
     *
     * @param int|null $cputime CPU seconds, null for the plugin setting
     * @param int $memorylimit memory limit in MB, 0 for the runner's default
     */
    public function __construct(?int $cputime = null, int $memorylimit = 0) {
        parent::__construct('', '', $cputime);
        $this->memorylimit = max(0, $memorylimit);
    }

    /**
     * Cache key for what is cached about this runner.
     *
     * @return string
     */
    public function cache_key(): string {
        return sha1('runner:' . interactive::url());
    }

    /**
     * Whether the runner is set.
     *
     * @return bool
     */
    public function is_configured(): bool {
        return interactive::url() !== '';
    }

    /**
     * Moodle's curl for a request to the runner, without the checks of the site's blocked hosts and ports.
     *
     * The runner is often on a private address or on localhost (beside Moodle or Jobe), which curl_security_helper
     * blocks by default. Its address comes only from the plugin settings, which only the site administrator can change,
     * never from a teacher or a student; every request to it is signed with the shared secret.
     *
     * @return \curl
     */
    public static function curl(): \curl {
        global $CFG;
        require_once($CFG->libdir . '/filelib.php');
        return new \curl(['ignoresecurity' => true]);
    }

    /**
     * The headers of a signed request: the site, the time, a nonce (the server takes each request once) and
     * base64url(HMAC-SHA256(secret, time + "\n" + nonce + "\n" + body)); without the nonce, of time + "\n" + body
     * (runners older than 0.6.0).
     *
     * @param string $body
     * @param int|null $now
     * @param bool|string $nonce true for a new nonce, false for none, or the nonce
     * @return string[]
     */
    public static function signature_headers(string $body, ?int $now = null, $nonce = true): array {
        $time = (string) ($now ?? time());
        $headers = ['Content-Type: application/json', 'X-CodeLab-Site: ' . interactive::site(), 'X-CodeLab-Time: ' . $time];
        if ($nonce === true) {
            $nonce = random_string(24);
        }
        if ($nonce === false) {
            $signed = $time . "\n" . $body;
        } else {
            $signed = $time . "\n" . $nonce . "\n" . $body;
            $headers[] = 'X-CodeLab-Nonce: ' . $nonce;
        }
        $headers[] = 'X-CodeLab-Signature: ' . interactive::base64url(hash_hmac('sha256', $signed, interactive::secret(), true));
        return $headers;
    }

    /**
     * Ask the runner which languages it has via /health.
     *
     * @return array ok (bool), versions (CodeLab language => ''), error (text)
     */
    public function languages(): array {
        if (!$this->is_configured()) {
            return ['ok' => false, 'versions' => [], 'error' => ''];
        }
        $curl = self::curl();
        $curl->setHeader(self::signature_headers('', null, true));
        $health = preg_replace('~^ws~', 'http', interactive::url()) . '/health';
        $body = $curl->get($health, [], ['CURLOPT_TIMEOUT' => 5, 'CURLOPT_CONNECTTIMEOUT' => 3]);
        if ($curl->get_errno()) {
            return ['ok' => false, 'versions' => [], 'error' => $curl->error];
        }
        $data = json_decode((string) $body, true);
        if (!is_array($data) || empty($data['ok'])) {
            $code = (int) ($curl->get_info()['http_code'] ?? 0);
            return ['ok' => false, 'versions' => [], 'error' => "HTTP {$code}"];
        }
        $langs = array_values(array_intersect(
            array_merge(array_keys(jobe::LANGUAGES), interactive::ONLY, interactive::GRADED),
            array_map('strval', (array) ($data['languages'] ?? []))
        ));
        // Runner 0.8.0 and newer also give the versions, as Jobe does.
        $versions = [];
        foreach ($langs as $lang) {
            $versions[$lang] = is_string($data['versions'][$lang] ?? null) ? $data['versions'][$lang] : '';
        }
        // Runner 0.40.0 and newer can measure the run time (see measure).
        $measure = !empty($data['measure']) ? ['measure' => true] : [];
        // Runner 0.44.0 and newer tell how many files a program may have beside it.
        $maxfiles = is_int($data['maxfiles'] ?? null) ? ['maxfiles' => $data['maxfiles']] : [];
        // Runner 0.46.0 and newer take files in folders.
        $folders = is_int($data['folders'] ?? null) ? ['folders' => $data['folders']] : [];
        // Runner 0.49.0 and newer give a C# program a database, when the server is set up for it.
        $csharpdb = !empty($data['csharpdb']) ? ['csharpdb' => true] : [];
        return ['ok' => true, 'versions' => $versions, 'error' => ''] + $measure + $maxfiles + $folders + $csharpdb;
    }

    /**
     * Send one run for grading.
     *
     * @param string $url
     * @param string $body
     * @param bool $nonce sign with a nonce (runner 0.6.0 and newer)
     * @return array code (HTTP), data (decoded answer or null), error (of the connection, '' when none)
     */
    protected function post_run(string $url, string $body, bool $nonce): array {
        $curl = self::curl();
        $curl->setHeader(self::signature_headers($body, null, $nonce));
        // The runner may keep a run waiting for a place (30 s), then it runs up to three times its CPU time.
        $response = $curl->post($url, $body, ['CURLOPT_TIMEOUT' => 45 + 3 * $this->cputime, 'CURLOPT_CONNECTTIMEOUT' => 10]);
        if ($curl->get_errno()) {
            return ['code' => 0, 'data' => null, 'error' => (string) $curl->error];
        }
        return ['code' => (int) ($curl->get_info()['http_code'] ?? 0), 'data' => json_decode((string) $response, true),
            'error' => ''];
    }

    /**
     * Run a program on the runner.
     *
     * @param string $lang
     * @param string $code
     * @param string $stdin
     * @param array $files input files, each ['name' => string, 'text' => string]
     * @param string $compiler C/C++ compiler profile
     * @param string $std C/C++ language standard
     * @param string $setup SQL that prepares the database: before the steps (SQL), or of the program (C#)
     * @param array|null $steps SQL with practice accounts: steps instead of the program
     * @param array $args command line arguments of the program (runner 0.34)
     * @return array status, outcome, cmpinfo, stdout, stderr, and time/files when the runner sends them
     */
    public function run(
        string $lang,
        string $code,
        string $stdin = '',
        array $files = [],
        string $compiler = '',
        string $std = '',
        string $setup = '',
        ?array $steps = null,
        array $args = []
    ): array {
        $result = ['status' => 'error', 'outcome' => 0, 'cmpinfo' => '', 'stdout' => '', 'stderr' => ''];
        if (!$this->is_configured()) {
            return ['status' => 'notconfigured'] + $result;
        }
        global $CFG;
        require_once($CFG->libdir . '/filelib.php');
        ['url' => $url, 'body' => $body] = $this->request($lang, $code, $stdin, $files, $compiler, $std, $setup, $steps, $args);
        $sent = $this->post_run($url, $body, true);
        // A runner older than 0.6.0 does not know the nonce and refuses its signature: then once more without it.
        if ($sent['error'] === '' && $sent['code'] === 401) {
            $sent = $this->post_run($url, $body, false);
        }
        // Runner 0.8.0 lets a run wait for a place; a run still refused as busy is sent once more, after a pause.
        if ($sent['error'] === '' && ($sent['data']['status'] ?? '') === 'busy') {
            sleep(self::BUSY_PAUSE);
            $sent = $this->post_run($url, $body, true);
        }
        if ($sent['error'] !== '') {
            return ['stderr' => 'CodeLab runner: ' . $sent['error']] + $result;
        }
        return self::parse_data($sent['code'], $sent['data']);
    }

    /**
     * Measure the run time of a program for several sizes of its input (runner 0.40.0).
     *
     * @param string $lang
     * @param string $code
     * @param string $template input of a size
     * @param int[] $sizes
     * @param array $options files, args, compiler and std, when they are not the usual ones
     * @return array status (ok, compile or why it was not measured), message, and points: each n, status, and time (s) or
     *     message
     */
    public function measure(string $lang, string $code, string $template, array $sizes, array $options = []): array {
        $result = ['status' => 'error', 'message' => '', 'points' => []];
        if (!$this->is_configured()) {
            return ['status' => 'notconfigured'] + $result;
        }
        $measure = ['template' => $template, 'sizes' => $sizes];
        $body = json_encode(['lang' => $lang, 'code' => $code, 'measure' => $measure] + $options);
        $sent = $this->post_run(preg_replace('~^ws~', 'http', interactive::url()) . '/run', $body, true);
        if ($sent['error'] !== '') {
            return ['message' => 'CodeLab runner: ' . $sent['error']] + $result;
        }
        $parsed = self::parse_data($sent['code'], $sent['data']);
        if ($parsed['status'] !== 'ok') {
            return ['status' => $parsed['status'], 'message' => $parsed['cmpinfo'] ?: $parsed['stderr']] + $result;
        }
        if (!is_array($sent['data']['points'] ?? null)) {
            // An older runner has run the program once instead.
            return ['message' => 'CodeLab runner 0.40.0 or newer is needed.'] + $result;
        }
        $points = [];
        foreach ($sent['data']['points'] as $point) {
            $known = in_array($point['status'] ?? '', ['ok', 'time', 'memory', 'runtime', 'toolarge', 'skipped'], true);
            $clean = ['n' => (int) ($point['n'] ?? 0), 'status' => $known ? $point['status'] : 'runtime'];
            if ($clean['status'] === 'ok') {
                $clean['time'] = (float) ($point['time'] ?? 0);
            } else if (is_string($point['stderr'] ?? null)) {
                $clean['message'] = $point['stderr'];
            }
            $points[] = $clean;
        }
        return ['status' => 'ok', 'points' => $points] + $result;
    }

    /**
     * The request of a run for grading, signed with a nonce of its own (see server_test for runs sent together).
     *
     * @param string $lang
     * @param string $code
     * @param string $stdin
     * @param array $files input files, each ['name' => string, 'text' => string]
     * @param string $compiler C/C++ compiler profile
     * @param string $std C/C++ language standard
     * @param string $setup SQL that prepares the database: before the steps (SQL), or of the program (C#)
     * @param array|null $steps SQL with practice accounts (runner 0.32.1): steps run instead of the program
     * @param array $args command line arguments of the program (runner 0.34)
     * @return array url, headers, body
     */
    public function request(
        string $lang,
        string $code,
        string $stdin = '',
        array $files = [],
        string $compiler = '',
        string $std = '',
        string $setup = '',
        ?array $steps = null,
        array $args = []
    ): array {
        $payload = ['lang' => $lang, 'code' => $code, 'stdin' => $stdin, 'cputime' => $this->cputime];
        if ($this->memorylimit > 0) {
            $payload['memory'] = $this->memorylimit;
        }
        if (!empty($files)) {
            $payload['files'] = array_map([binary::class, 'for_runner'], array_values($files));
        }
        // Runner 0.48.0 then sends binary files after the run as their bytes.
        if ($lang !== 'mysql') {
            $payload['binary'] = true;
        }
        if (!empty($args) && $lang !== 'mysql') {
            $payload['args'] = array_values($args);
        }
        if ($lang === 'mysql' && $steps !== null) {
            $payload['steps'] = $steps;
            if ($setup !== '') {
                $payload['setup'] = $setup;
            }
        }
        // Runner 0.49.0 gives a C# program its own database, prepared with this SQL.
        if ($lang === 'csharp' && trim($setup) !== '') {
            $payload['sqlSetup'] = $setup;
        }
        $body = json_encode($payload + compiler::payload($lang, $compiler, $std));
        return ['url' => preg_replace('~^ws~', 'http', interactive::url()) . '/run',
            'headers' => self::signature_headers($body), 'body' => $body];
    }

    /**
     * Turn an answer of the runner into a result.
     *
     * @param int $httpcode
     * @param string $body
     * @return array status, outcome, cmpinfo, stdout, stderr, and time when the runner sends it
     */
    public function parse(int $httpcode, string $body): array {
        return self::parse_data($httpcode, json_decode($body, true));
    }

    /**
     * Turn a decoded answer of the runner into a result.
     *
     * @param int $httpcode
     * @param mixed $data
     * @return array status, outcome, cmpinfo, stdout, stderr, and time when the runner sends it
     */
    protected static function parse_data(int $httpcode, $data): array {
        $result = ['status' => 'error', 'outcome' => 0, 'cmpinfo' => '', 'stdout' => '', 'stderr' => ''];
        if (!is_array($data) || !isset($data['status'])) {
            return ['stderr' => "CodeLab runner: HTTP {$httpcode}"] + $result;
        }
        foreach (['cmpinfo', 'stdout', 'stderr'] as $field) {
            $result[$field] = is_string($data[$field] ?? null) ? $data[$field] : '';
        }
        $statuses = ['ok', 'compile', 'runtime', 'time', 'memory', 'toolong', 'busy', 'quota', 'suspended', 'expired'];
        $result['status'] = in_array($data['status'], $statuses, true) ? $data['status'] : 'error';
        // Runner 0.9.0 sends the seconds the program ran (wall time, without the compilation). Older runners and Jobe
        // send none: then the result has no time key at all.
        $time = $data['time'] ?? null;
        if ((is_int($time) || is_float($time)) && $time >= 0) {
            $result['time'] = round((float) $time, 3);
        }
        // Runner 0.13.0 sends peak resident memory in KB when /usr/bin/time is available.
        $memory = $data['memory'] ?? null;
        if (is_int($memory) && $memory > 0) {
            $result['memory'] = $memory;
        }
        if (is_array($data['files'] ?? null)) {
            $outfiles = [];
            foreach ($data['files'] as $file) {
                if (is_array($file) && is_string($file['name'] ?? null) && is_string($file['text'] ?? null)) {
                    $outfiles[] = [
                        'name' => $file['name'],
                        'text' => $file['text'],
                        'size' => is_int($file['size'] ?? null) ? $file['size'] : strlen($file['text']),
                    ] + self::data_of($file);
                }
            }
            if (!empty($outfiles)) {
                $result['files'] = $outfiles;
            }
        }
        return $result;
    }

    /**
     * The bytes of a file after a run: of an image (runner 0.37.0; PNG, or SVG whose text is cut), or of a binary file
     * (runner 0.48.0, at most its first 64 KB). An image that is too large has a type and no data.
     *
     * @param array $file
     * @return array empty, or type and perhaps data (base64)
     */
    private static function data_of(array $file): array {
        if (!in_array($file['type'] ?? null, ['image/png', 'image/svg+xml', binary::TYPE], true)) {
            return [];
        }
        $data = $file['data'] ?? null;
        $valid = is_string($data) && preg_match('~^[A-Za-z0-9+/]*={0,2}$~D', $data);
        return ['type' => $file['type']] + ($valid ? ['data' => $data] : []);
    }
}
