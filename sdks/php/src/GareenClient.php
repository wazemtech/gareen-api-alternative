<?php
namespace Gareen;

use GuzzleHttp\Client;

final class GareenClient {
    private Client $http;
    public function __construct(string $apiKey, string $baseUrl = 'http://localhost:3001') {
        $this->http = new Client(['base_uri' => rtrim($baseUrl, '/'), 'headers' => ['x-api-key' => $apiKey, 'content-type' => 'application/json'], 'timeout' => 30]);
    }
    public function request(string $method, string $path, array $json = []): array {
        $response = $this->http->request($method, $path, $json ? ['json' => $json] : []);
        return json_decode((string) $response->getBody(), true, flags: JSON_THROW_ON_ERROR);
    }
    public function sendText(string $instanceId, string $to, string $content): array { return $this->request('POST', "/api/v1/instances/$instanceId/messages/text", compact('to', 'content')); }
    public function queue(string $instanceId): array { return $this->request('GET', "/api/v1/operations/instances/$instanceId/queue"); }
}
