<?php

declare(strict_types=1);

/**
 * Thin REST gateway to the Flask prediction API.
 *
 * It checks only the shape of a request. Model names, features, preprocessing
 * and thresholds are validated and applied by Flask.
 */
final class Gateway
{
    public const MAX_BODY_BYTES = 65536;

    /** Path => allowed method and the fields a successful response must have. */
    private const ROUTES = [
        '/predict' => ['POST', ['prediction', 'delay_probability']],
        '/research/health' => ['GET', ['status', 'features', 'models']],
        '/research/predict' => ['POST', ['model', 'prediction', 'delay_probability', 'decision_threshold']],
    ];

    /** Statuses the Flask API returns; anything else is unexpected. */
    private const FLASK_STATUSES = [200, 400, 500, 503];

    private string $baseUrl;
    private int $timeout;

    public function __construct(string $baseUrl, string $timeout)
    {
        $scheme = parse_url($baseUrl, PHP_URL_SCHEME);
        if (!filter_var($baseUrl, FILTER_VALIDATE_URL) || !in_array($scheme, ['http', 'https'], true)) {
            throw new InvalidArgumentException('FLASK_API_URL must be an http(s) URL');
        }
        if (!ctype_digit($timeout) || (int) $timeout < 1) {
            throw new InvalidArgumentException('FLASK_TIMEOUT_SECONDS must be a positive whole number');
        }
        $this->baseUrl = rtrim($baseUrl, '/');
        $this->timeout = (int) $timeout;
    }

    /** @return array{int, string, array<string, string>} status, JSON body, extra headers */
    public function handle(string $method, string $path, string $contentType, string $body): array
    {
        if (!isset(self::ROUTES[$path])) {
            return self::error(404, 'Not found');
        }
        [$allowed, $requiredFields] = self::ROUTES[$path];
        if ($method !== $allowed) {
            return self::error(405, 'Method not allowed', ['Allow' => $allowed]);
        }
        if ($method === 'POST') {
            $invalid = self::validateBody($path, $contentType, $body);
            if ($invalid !== null) {
                return $invalid;
            }
        }
        return $this->forward($method, $path, $body, $requiredFields);
    }

    private static function validateBody(string $path, string $contentType, string $body): ?array
    {
        if (strtolower(trim(explode(';', $contentType)[0])) !== 'application/json') {
            return self::error(415, 'Content-Type must be application/json');
        }
        if (strlen($body) > self::MAX_BODY_BYTES) {
            return self::error(413, 'Request body is too large');
        }
        $data = json_decode($body);
        if (!$data instanceof stdClass) {
            return self::error(400, 'Expected a JSON object');
        }
        if ($path === '/predict') {
            // The original model's body is the flat feature object, checked by Flask.
            return null;
        }
        if (!is_string($data->model ?? null) || $data->model === '') {
            return self::error(400, 'model must be a non-empty string');
        }
        if (!($data->features ?? null) instanceof stdClass) {
            return self::error(400, 'features must be a JSON object');
        }
        return null;
    }

    private function forward(string $method, string $path, string $body, array $requiredFields): array
    {
        $curl = curl_init($this->baseUrl . $path);
        curl_setopt_array($curl, [
            CURLOPT_CUSTOMREQUEST => $method,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => min(5, $this->timeout),
            CURLOPT_TIMEOUT => $this->timeout,
            CURLOPT_HTTPHEADER => ['Accept: application/json'],
        ]);
        if ($method === 'POST') {
            // Forward the original bytes so PHP cannot alter any number.
            curl_setopt($curl, CURLOPT_POSTFIELDS, $body);
            curl_setopt($curl, CURLOPT_HTTPHEADER, ['Accept: application/json', 'Content-Type: application/json']);
        }

        $response = curl_exec($curl);
        if ($response === false) {
            error_log('Flask request failed: ' . curl_error($curl));
            // A connect timeout means Flask is unreachable, not slow.
            $connected = curl_getinfo($curl, CURLINFO_CONNECT_TIME) > 0;
            return curl_errno($curl) === CURLE_OPERATION_TIMEDOUT && $connected
                ? self::error(504, 'Prediction service timed out')
                : self::error(503, 'Prediction service is unavailable');
        }

        $status = curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
        $data = json_decode($response);
        $required = $status === 200 ? $requiredFields : ['error'];
        $valid = in_array($status, self::FLASK_STATUSES, true) && $data instanceof stdClass;
        foreach ($required as $field) {
            $valid = $valid && property_exists($data, $field);
        }
        if (!$valid) {
            error_log("Unexpected Flask response with status $status");
            return self::error(502, 'Unexpected response from prediction service');
        }
        return [$status, $response, []];
    }

    private static function error(int $status, string $message, array $headers = []): array
    {
        return [$status, json_encode(['error' => $message]), $headers];
    }
}
