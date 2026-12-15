const subscribe = async (z, bundle) => {
  await z.request({
    method: 'PATCH',
    url: `${bundle.authData.baseUrl}/api/v1/instances/${bundle.inputData.instanceId}`,
    body: { webhookUrl: bundle.targetUrl },
  });
  return { id: bundle.inputData.instanceId, targetUrl: bundle.targetUrl };
};

const unsubscribe = (z, bundle) => z.request({
  method: 'PATCH',
  url: `${bundle.authData.baseUrl}/api/v1/instances/${bundle.inputData.instanceId}`,
  body: { webhookUrl: '' },
});

module.exports = {
  key: 'message_received', noun: 'Message', display: { label: 'New WhatsApp Message', description: 'Triggers when a new WhatsApp message or event is received.' },
  operation: {
    type: 'hook',
    inputFields: [{ key: 'instanceId', label: 'Instance ID', required: true, helpText: 'The Gareen Engine instance whose webhook should be connected to this Zap.' }],
    performSubscribe: subscribe,
    performUnsubscribe: unsubscribe,
    perform: (z, bundle) => [{ id: bundle.cleanedRequest.id || bundle.cleanedRequest.messageId || `${Date.now()}`, ...bundle.cleanedRequest }],
    performList: () => [{ id: 'sample', event: 'message.received', data: { text: 'Hello' } }],
    sample: { id: 'sample', event: 'message.received', data: { text: 'Hello' } },
  },
};

