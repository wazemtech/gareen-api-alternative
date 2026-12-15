<?php
namespace Gareen\Laravel;

use Gareen\GareenClient;
use Illuminate\Support\ServiceProvider;

final class GareenServiceProvider extends ServiceProvider {
    public function register(): void {
        $this->app->singleton(GareenClient::class, fn () => new GareenClient((string) config('services.gareen.api_key'), (string) config('services.gareen.base_url', 'http://localhost:3001')));
    }
}
