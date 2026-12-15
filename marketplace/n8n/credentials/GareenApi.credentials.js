'use strict';

class GareenApi {
  constructor() {
    this.name = 'gareenApi';
    this.displayName = 'Gareen Engine API';
    this.documentationUrl = 'https://github.com/waseemakramdev/gareen-engine#api-documentation';
    this.icon = 'file:gareen.svg';
    this.properties = [
      {
        displayName: 'Base URL',
        name: 'baseUrl',
        type: 'string',
        default: 'https://api.your-domain.com',
        required: true,
        placeholder: 'https://api.your-domain.com',
        description: 'The base URL of your self-hosted Gareen Engine instance',
      },
      {
        displayName: 'API Key',
        name: 'apiKey',
        type: 'string',
        typeOptions: { password: true },
        default: '',
        required: true,
        description: 'Your Gareen Engine API key (set in your server config)',
      },
    ];
    this.authenticate = {
      type: 'generic',
      properties: {
        headers: { 'x-api-key': '={{$credentials.apiKey}}' },
      },
    };
    this.test = {
      request: {
        baseURL: '={{$credentials.baseUrl}}',
        url: '/api/v1/instances',
      },
    };
  }
}

module.exports = { GareenApi };
