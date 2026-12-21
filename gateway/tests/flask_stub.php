<?php

// Stands in for Flask. The model name selects the response to simulate.

$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$body = file_get_contents('php://input');

function reply(int $status, string $body, string $type = 'application/json'): never
{
    http_response_code($status);
    header("Content-Type: $type");
    exit($body);
}

if ($path === '/research/health') {
    reply(200, '{"status":"ok","features":34,"models":[]}');
}
if ($path === '/broken/research/health') {
    reply(200, '{"status":"ok"}');
}
if ($path === '/predict') {
    reply(200, '{"prediction":0,"delay_probability":0.4,"received":' . $body . '}');
}
if ($path !== '/research/predict' || $_SERVER['REQUEST_METHOD'] !== 'POST') {
    reply(404, 'Not found', 'text/html');
}

switch (json_decode($body)->model) {
    case 'invalid':
        reply(400, '{"error":"Input schema mismatch","missing":["Month"],"extra":[]}');
    case 'failed':
        reply(500, '{"error":"Prediction processing failed"}');
    case 'no-models':
        reply(503, '{"error":"Research models are unavailable"}');
    case 'html':
        reply(200, '<h1>Hello</h1>', 'text/html');
    case 'incomplete':
        reply(200, '{"model":"x"}');
    case 'redirect':
        header('Location: /research/health');
        reply(302, '{"error":"moved"}');
    case 'slow':
        sleep(3);
}
reply(200, json_encode([
    'model' => 'ok',
    'prediction' => 0,
    'delay_probability' => 0.25,
    'decision_threshold' => 0.5,
    'received_sha256' => hash('sha256', $body),
    'received_type' => $_SERVER['CONTENT_TYPE'],
]));
