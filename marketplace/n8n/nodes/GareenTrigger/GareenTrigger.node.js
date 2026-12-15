'use strict';

class GareenTrigger {
  constructor() {
    this.description = {
      displayName: 'Gareen Engine Trigger',
      name: 'gareenTrigger',
      icon: 'file:gareen.svg',
      group: ['trigger'],
      version: 1,
      subtitle: '=Incoming: {{$parameter["event"]}}',
      description: 'Receive incoming WhatsApp messages and events from Gareen Engine via webhook',
      defaults: { name: 'Gareen Engine Trigger' },
      inputs: [],
      outputs: ['main'],
      webhooks: [
        {
          name: 'default',
          httpMethod: 'POST',
          responseMode: 'onReceived',
          path: 'gareen',
        },
      ],
      properties: [
        {
          displayName: 'Event',
          name: 'event',
          type: 'options',
          default: 'all',
          description: 'Which webhook events to listen for',
          options: [
            { name: 'All Events', value: 'all', description: 'Trigger on any incoming event' },
            { name: 'Incoming Message', value: 'message', description: 'Trigger when a text message is received' },
            { name: 'Message Read', value: 'message_read', description: 'Trigger when a message is read' },
            { name: 'Instance Status Change', value: 'status', description: 'Trigger when instance connects or disconnects' },
          ],
        },
        {
          displayName: 'Webhook URL',
          name: 'webhookNotice',
          type: 'notice',
          default: '',
          displayOptions: { show: { event: ['all', 'message', 'message_read', 'status'] } },
          // eslint-disable-next-line n8n-nodes-base/node-param-description-miscased-url
          description: 'Copy the webhook URL above and set it in your Gareen Engine instance webhook settings.',
        },
      ],
    };
  }

  async webhook() {
    const body = this.getBodyData();
    const event = this.getNodeParameter('event');

    // Filter by event type if not 'all'
    if (event !== 'all') {
      const bodyEvent = body && body.type ? body.type : null;
      if (bodyEvent && bodyEvent !== event) {
        return { noWebhookResponse: true };
      }
    }

    return {
      workflowData: [this.helpers.returnJsonArray([body])],
    };
  }
}

module.exports = { GareenTrigger };
