<?php

/**
 * Gateway tests. No Composer packages needed.
 *
 *   php gateway/tests/run.php                        tests against a stub Flask
 *   php gateway/tests/run.php http://127.0.0.1:5000  also tests a running Flask API
 */

declare(strict_types=1);

$processes = [];
$failures = 0;
$count = 0;

register_shutdown_function(function () use (&$processes): void {
    foreach ($processes as $process) {
        proc_terminate($process);
    }
});

/** Starts a PHP development server on a free port and returns its URL. */
function serve(string $script, array $env = []): string
{
    global $processes;
    $socket = stream_socket_server('tcp://127.0.0.1:0');
    $address = stream_socket_get_name($socket, false);
    fclose($socket);
    $null = PHP_OS_FAMILY === 'Windows' ? 'NUL' : '/dev/null';
    $processes[] = proc_open(
        [PHP_BINARY, '-S', $address, $script],
        [['file', $null, 'r'], ['file', $null, 'w'], ['file', $null, 'w']],
        $pipes,
        null,
        $env + getenv(),
        ['bypass_shell' => true],
    );
    for ($i = 0; $i < 100; $i++) {
        if ($connection = @stream_socket_client("tcp://$address", $errno, $message, 0.2)) {
            fclose($connection);
            return "http://$address";
        }
        usleep(50000);
    }
    throw new RuntimeException("Server did not start: $script");
}

function gateway(string $flaskUrl, string $timeout = '30'): string
{
    return serve(
        __DIR__ . '/../public/index.php',
        ['FLASK_API_URL' => $flaskUrl, 'FLASK_TIMEOUT_SECONDS' => $timeout],
    );
}

/** @return array{int, mixed, array<string, string>} status, decoded JSON, headers */
function call(string $method, string $url, ?string $body = null, string $type = 'application/json'): array
{
    $headers = [];
    $curl = curl_init($url);
    curl_setopt_array($curl, [
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 60,
        CURLOPT_HEADERFUNCTION => function ($curl, string $line) use (&$headers): int {
            if (str_contains($line, ':')) {
                [$name, $value] = explode(':', $line, 2);
                $headers[strtolower($name)] = trim($value);
            }
            return strlen($line);
        },
    ]);
    if ($body !== null) {
        curl_setopt($curl, CURLOPT_POSTFIELDS, $body);
        curl_setopt($curl, CURLOPT_HTTPHEADER, ["Content-Type: $type"]);
    }
    $response = curl_exec($curl);
    return [curl_getinfo($curl, CURLINFO_RESPONSE_CODE), json_decode((string) $response, true), $headers];
}

function check(string $name, bool $passed, mixed $actual = null): void
{
    global $failures, $count;
    $count++;
    $failures += $passed ? 0 : 1;
    echo ($passed ? 'ok    ' : 'FAIL  ') . $name . ($passed ? '' : ' got ' . json_encode($actual)) . "\n";
}

/**
 * Compares responses, allowing for rounding in the last digits: the forests add up
 * their trees in parallel, so Flask itself can return slightly different sums.
 */
function same(mixed $a, mixed $b): bool
{
    if (is_float($a) && is_float($b)) {
        return abs($a - $b) < 1e-12;
    }
    if (!is_array($a) || !is_array($b)) {
        return $a === $b;
    }
    return array_keys($a) === array_keys($b) && !in_array(false, array_map(same(...), $a, $b), true);
}

function request(string $model): string
{
    return json_encode(['model' => $model, 'features' => new stdClass()]);
}

$stub = serve(__DIR__ . '/flask_stub.php');
$url = gateway("$stub/");
$predict = "$url/research/predict";

$result = call('GET', "$url/research/health");
check('health is forwarded', $result[0] === 200 && $result[1]['features'] === 34, $result);
check('responses are JSON', $result[2]['content-type'] === 'application/json', $result);

// PHP would change these bytes if it decoded and re-encoded them.
$body = '{ "model": "ok", "features": {"a": 155.0, "b": 0.10000000000000000555, "c": {} } }';
$result = call('POST', $predict, $body, 'application/json; charset=utf-8');
check('prediction is forwarded', $result[0] === 200 && $result[1]['delay_probability'] === 0.25, $result);
check('request body is unchanged', $result[1]['received_sha256'] === hash('sha256', $body), $result);
check('JSON content type is sent', $result[1]['received_type'] === 'application/json', $result);

foreach (['invalid' => 400, 'failed' => 500, 'no-models' => 503] as $model => $status) {
    $result = call('POST', $predict, request($model));
    check("Flask $status is passed through", $result[0] === $status && isset($result[1]['error']), $result);
}
$result = call('POST', $predict, request('invalid'));
check('Flask error details are kept', $result[1]['missing'] === ['Month'], $result);

foreach (['html', 'incomplete', 'redirect'] as $model) {
    $result = call('POST', $predict, request($model));
    check("unexpected Flask response ($model) gives 502", $result[0] === 502 && isset($result[1]['error']), $result);
}

$invalid = [
    'empty body' => '',
    'malformed JSON' => '{"model":',
    'JSON list' => '[]',
    'missing model' => '{"features":{}}',
    'empty model' => '{"model":"","features":{}}',
    'non-string model' => '{"model":1,"features":{}}',
    'missing features' => '{"model":"ok"}',
    'features as list' => '{"model":"ok","features":[]}',
];
foreach ($invalid as $name => $body) {
    $result = call('POST', $predict, $body);
    check("$name gives 400", $result[0] === 400 && isset($result[1]['error']), $result);
}
check('wrong content type gives 415', ($result = call('POST', $predict, request('ok'), 'text/plain'))[0] === 415, $result);
$large = json_encode(['model' => 'ok', 'features' => ['a' => str_repeat('x', 70000)]]);
check('oversized body gives 413', ($result = call('POST', $predict, $large))[0] === 413, $result);

$result = call('POST', "$url/predict", '{"Month":4}');
check('original prediction is forwarded', $result[0] === 200 && $result[1]['received'] === ['Month' => 4], $result);
$result = call('POST', "$url/predict", '[]');
check('original prediction needs a JSON object', $result[0] === 400, $result);

$result = call('GET', $predict);
check('GET on predict gives 405', $result[0] === 405 && $result[2]['allow'] === 'POST', $result);
$result = call('POST', "$url/research/health", '{}');
check('POST on health gives 405', $result[0] === 405 && $result[2]['allow'] === 'GET', $result);
foreach (['/', '/health', '/src/Gateway.php'] as $path) {
    check("$path gives 404", ($result = call('GET', $url . $path))[0] === 404, $result);
}

$result = call('GET', gateway("$stub/broken") . '/research/health');
check('incomplete health response gives 502', $result[0] === 502, $result);
$result = call('POST', gateway($stub, '1') . '/research/predict', request('slow'));
check('slow Flask gives 504', $result[0] === 504, $result);
$result = call('GET', gateway('http://127.0.0.1:1') . '/research/health');
check('unavailable Flask gives 503', $result[0] === 503 && isset($result[1]['error']), $result);
foreach ([['file:///etc/passwd', '30'], [$stub, 'soon']] as [$flaskUrl, $timeout]) {
    $result = call('GET', gateway($flaskUrl, $timeout) . '/research/health');
    check("bad configuration ($flaskUrl, $timeout) gives 500", $result === [500, ['error' => 'Gateway error'], $result[2]], $result);
}

if (isset($argv[1])) {
    $flask = rtrim($argv[1], '/');
    $url = gateway($flask);
    $sample = json_decode(file_get_contents(__DIR__ . '/../../backend/test_payload.json'), true);
    // The research contract is the legacy sample without these seven fields.
    $features = array_diff_key($sample, array_flip([
        'Airline', 'Operating_Airline', 'Operated_or_Branded_Code_Share_Partners', 'Tail_Number',
        'IATA_Code_Operating_Airline', 'DOT_ID_Operating_Airline', 'Flight_Number_Operating_Airline',
    ]));

    $body = json_encode($sample);
    $result = call('POST', "$url/predict", $body);
    check('live: original prediction matches Flask', $result[0] === 200 && same($result[1], call('POST', "$flask/predict", $body)[1]), $result);

    $health = call('GET', "$url/research/health");
    check('live: four models listed', $health[0] === 200 && count($health[1]['models']) === 4, $health);
    foreach ($health[1]['models'] ?? [] as $model) {
        $body = json_encode(['model' => $model['id'], 'features' => $features]);
        $result = call('POST', "$url/research/predict", $body);
        $direct = call('POST', "$flask/research/predict", $body);
        check(
            "live: {$model['id']} matches Flask and its threshold",
            $result[0] === 200 && same($result[1], $direct[1])
                && $result[1]['decision_threshold'] === $model['decision_threshold'],
            $result,
        );
    }
    $result = call('POST', "$url/research/predict", json_encode(['model' => 'nope', 'features' => $features]));
    check('live: unknown model rejected by Flask', $result[0] === 400 && count($result[1]['available_models']) === 4, $result);
    $body = json_encode(['model' => 'model_a_baseline', 'features' => $features + ['ArrDelay' => 60]]);
    $result = call('POST', "$url/research/predict", $body);
    check('live: ArrDelay rejected by Flask', $result[0] === 400 && $result[1]['extra'] === ['ArrDelay'], $result);
}

echo "\n" . ($count - $failures) . " passed, $failures failed\n";
exit($failures ? 1 : 0);
