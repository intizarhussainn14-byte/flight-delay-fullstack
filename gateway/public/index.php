<?php

declare(strict_types=1);

require __DIR__ . '/../src/Gateway.php';

ini_set('display_errors', '0');

try {
    $gateway = new Gateway(
        getenv('FLASK_API_URL') ?: 'http://127.0.0.1:5000',
        getenv('FLASK_TIMEOUT_SECONDS') ?: '30',
    );
    [$status, $body, $headers] = $gateway->handle(
        $_SERVER['REQUEST_METHOD'],
        (string) parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH),
        $_SERVER['CONTENT_TYPE'] ?? '',
        // One byte over the limit is enough to detect an oversized body.
        (string) file_get_contents('php://input', false, null, 0, Gateway::MAX_BODY_BYTES + 1),
    );
} catch (Throwable $error) {
    error_log('Gateway error: ' . $error->getMessage());
    [$status, $body, $headers] = [500, '{"error":"Gateway error"}', []];
}

http_response_code($status);
header('Content-Type: application/json');
foreach ($headers as $name => $value) {
    header("$name: $value");
}
echo $body;
