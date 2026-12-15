module.exports = {
  type: 'custom',
  fields: [
    { key: 'baseUrl', label: 'Gareen Base URL', type: 'string', default: 'https://api.your-domain.com', required: true, helpText: 'Enter the HTTPS URL of your public Gareen Engine API.' },
    { key: 'apiKey', label: 'API Key', type: 'password', required: true, helpText: 'Create an API key in your Gareen Engine dashboard.' },
  ],
  test: (z, bundle) => z.request({ url: `${bundle.authData.baseUrl}/api/v1/instances` }),
  connectionLabel: '{{bundle.authData.baseUrl}}',
};

