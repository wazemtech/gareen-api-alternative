module.exports = {
  key: 'send_message', noun: 'Message', display: { label: 'Send WhatsApp Message', description: 'Send a text message through Gareen Engine.' },
  operation: {
    inputFields: [{ key: 'instanceId', required: true }, { key: 'to', required: true }, { key: 'content', required: true, type: 'text' }],
    perform: (z, bundle) => z.request({ method: 'POST', url: `${bundle.authData.baseUrl}/api/v1/instances/${bundle.inputData.instanceId}/messages/text`, body: { to: bundle.inputData.to, text: bundle.inputData.content } }).then((response) => response.json.data || response.json),
    sample: { messageId: 'sample-message-id', queued: true },
  },
};

