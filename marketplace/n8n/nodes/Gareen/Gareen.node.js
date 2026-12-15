'use strict';

class Gareen {
  constructor() {
    this.description = {
      displayName: 'Gareen Engine',
      name: 'gareen',
      icon: 'file:gareen.svg',
      group: ['transform'],
      version: 1,
      subtitle: '={{$parameter["operation"]}}',
      description: 'Send WhatsApp messages and manage instances via Gareen Engine self-hosted gateway',
      defaults: { name: 'Gareen Engine' },
      inputs: ['main'],
      outputs: ['main'],
      credentials: [{ name: 'gareenApi', required: true }],
      properties: [
        // ── Resource ─────────────────────────────────────────────────────────
        {
          displayName: 'Resource',
          name: 'resource',
          type: 'options',
          noDataExpression: true,
          default: 'message',
          options: [
            { name: 'Message', value: 'message' },
            { name: 'Instance', value: 'instance' },
          ],
        },

        // ── Message Operations ────────────────────────────────────────────────
        {
          displayName: 'Operation',
          name: 'operation',
          type: 'options',
          noDataExpression: true,
          default: 'sendText',
          displayOptions: { show: { resource: ['message'] } },
          options: [
            { name: 'Send Text', value: 'sendText', description: 'Send a plain text WhatsApp message', action: 'Send a text message' },
            { name: 'Send Image', value: 'sendImage', description: 'Send an image with optional caption', action: 'Send an image' },
            { name: 'Send File', value: 'sendFile', description: 'Send a document or file', action: 'Send a file' },
            { name: 'Send Audio', value: 'sendAudio', description: 'Send a voice or audio message', action: 'Send an audio message' },
            { name: 'Send Location', value: 'sendLocation', description: 'Send a GPS location', action: 'Send a location' },
            { name: 'Send Poll', value: 'sendPoll', description: 'Send a poll with multiple options', action: 'Send a poll' },
            { name: 'Send Contact', value: 'sendContact', description: 'Send a contact card (vCard)', action: 'Send a contact' },
          ],
        },

        // ── Instance Operations ───────────────────────────────────────────────
        {
          displayName: 'Operation',
          name: 'operation',
          type: 'options',
          noDataExpression: true,
          default: 'health',
          displayOptions: { show: { resource: ['instance'] } },
          options: [
            { name: 'Check Health', value: 'health', description: 'Check instance connection status', action: 'Check instance health' },
            { name: 'List Queue', value: 'queue', description: 'Get the current message queue', action: 'List message queue' },
            { name: 'Start Sync', value: 'sync', description: 'Force-sync the WhatsApp session', action: 'Start sync' },
            { name: 'Logout', value: 'logout', description: 'Logout from WhatsApp', action: 'Logout instance' },
          ],
        },

        // ── Shared: Instance ID ───────────────────────────────────────────────
        {
          displayName: 'Instance ID',
          name: 'instanceId',
          type: 'string',
          default: '',
          required: true,
          placeholder: 'e.g. my-instance',
          description: 'The Gareen Engine instance ID to use',
        },

        // ── Shared: Recipient ─────────────────────────────────────────────────
        {
          displayName: 'Recipient Phone',
          name: 'to',
          type: 'string',
          default: '',
          required: true,
          placeholder: 'e.g. 923001234567',
          description: 'Phone number in international format (no + or spaces)',
          displayOptions: {
            show: {
              resource: ['message'],
              operation: ['sendText', 'sendImage', 'sendFile', 'sendAudio', 'sendLocation', 'sendPoll', 'sendContact'],
            },
          },
        },

        // ── Text Message ──────────────────────────────────────────────────────
        {
          displayName: 'Message',
          name: 'message',
          type: 'string',
          typeOptions: { rows: 4 },
          default: '',
          required: true,
          description: 'The text content to send',
          displayOptions: { show: { resource: ['message'], operation: ['sendText'] } },
        },

        // ── Image ─────────────────────────────────────────────────────────────
        {
          displayName: 'Image URL',
          name: 'imageUrl',
          type: 'string',
          default: '',
          required: true,
          placeholder: 'https://example.com/image.jpg',
          description: 'Public URL of the image to send',
          displayOptions: { show: { resource: ['message'], operation: ['sendImage'] } },
        },
        {
          displayName: 'Caption',
          name: 'caption',
          type: 'string',
          default: '',
          description: 'Optional caption for the image',
          displayOptions: { show: { resource: ['message'], operation: ['sendImage'] } },
        },

        // ── File ──────────────────────────────────────────────────────────────
        {
          displayName: 'File URL',
          name: 'fileUrl',
          type: 'string',
          default: '',
          required: true,
          placeholder: 'https://example.com/file.pdf',
          description: 'Public URL of the file/document to send',
          displayOptions: { show: { resource: ['message'], operation: ['sendFile'] } },
        },
        {
          displayName: 'File Name',
          name: 'fileName',
          type: 'string',
          default: '',
          placeholder: 'document.pdf',
          description: 'Display name for the file',
          displayOptions: { show: { resource: ['message'], operation: ['sendFile'] } },
        },

        // ── Audio ─────────────────────────────────────────────────────────────
        {
          displayName: 'Audio URL',
          name: 'audioUrl',
          type: 'string',
          default: '',
          required: true,
          placeholder: 'https://example.com/audio.mp3',
          description: 'Public URL of the audio file to send',
          displayOptions: { show: { resource: ['message'], operation: ['sendAudio'] } },
        },

        // ── Location ──────────────────────────────────────────────────────────
        {
          displayName: 'Latitude',
          name: 'latitude',
          type: 'number',
          default: 0,
          required: true,
          displayOptions: { show: { resource: ['message'], operation: ['sendLocation'] } },
        },
        {
          displayName: 'Longitude',
          name: 'longitude',
          type: 'number',
          default: 0,
          required: true,
          displayOptions: { show: { resource: ['message'], operation: ['sendLocation'] } },
        },
        {
          displayName: 'Location Name',
          name: 'locationName',
          type: 'string',
          default: '',
          description: 'Optional label for the location pin',
          displayOptions: { show: { resource: ['message'], operation: ['sendLocation'] } },
        },

        // ── Poll ──────────────────────────────────────────────────────────────
        {
          displayName: 'Poll Question',
          name: 'pollQuestion',
          type: 'string',
          default: '',
          required: true,
          displayOptions: { show: { resource: ['message'], operation: ['sendPoll'] } },
        },
        {
          displayName: 'Poll Options',
          name: 'pollOptions',
          type: 'string',
          default: '',
          required: true,
          placeholder: 'Yes, No, Maybe',
          description: 'Comma-separated list of poll options (max 12)',
          displayOptions: { show: { resource: ['message'], operation: ['sendPoll'] } },
        },

        // ── Contact ───────────────────────────────────────────────────────────
        {
          displayName: 'Contact Name',
          name: 'contactName',
          type: 'string',
          default: '',
          required: true,
          displayOptions: { show: { resource: ['message'], operation: ['sendContact'] } },
        },
        {
          displayName: 'Contact Phone',
          name: 'contactPhone',
          type: 'string',
          default: '',
          required: true,
          placeholder: '923001234567',
          displayOptions: { show: { resource: ['message'], operation: ['sendContact'] } },
        },
      ],
    };
  }

  async execute() {
    const items = this.getInputData();
    const output = [];
    const credentials = await this.getCredentials('gareenApi');
    const baseUrl = String(credentials.baseUrl).replace(/\/$/, '');

    for (let i = 0; i < items.length; i++) {
      const resource = this.getNodeParameter('resource', i);
      const operation = this.getNodeParameter('operation', i);
      const instanceId = this.getNodeParameter('instanceId', i);

      let method = 'GET';
      let path = '';
      let body;

      // ── Message operations ────────────────────────────────────────────────
      if (resource === 'message') {
        method = 'POST';
        const to = this.getNodeParameter('to', i);

        if (operation === 'sendText') {
          path = `/api/v1/instances/${instanceId}/messages/text`;
          body = { to, text: this.getNodeParameter('message', i) };
        } else if (operation === 'sendImage') {
          path = `/api/v1/instances/${instanceId}/messages/media`;
          body = { to, type: 'IMAGE', mediaUrl: this.getNodeParameter('imageUrl', i), caption: this.getNodeParameter('caption', i) };
        } else if (operation === 'sendFile') {
          path = `/api/v1/instances/${instanceId}/messages/media`;
          body = { to, type: 'DOCUMENT', mediaUrl: this.getNodeParameter('fileUrl', i), fileName: this.getNodeParameter('fileName', i) };
        } else if (operation === 'sendAudio') {
          path = `/api/v1/instances/${instanceId}/messages/media`;
          body = { to, type: 'AUDIO', mediaUrl: this.getNodeParameter('audioUrl', i) };
        } else if (operation === 'sendLocation') {
          path = `/api/v1/instances/${instanceId}/messages/location`;
          body = {
            to,
            latitude: this.getNodeParameter('latitude', i),
            longitude: this.getNodeParameter('longitude', i),
            name: this.getNodeParameter('locationName', i),
          };
        } else if (operation === 'sendPoll') {
          path = `/api/v1/instances/${instanceId}/messages/poll`;
          const optionsStr = String(this.getNodeParameter('pollOptions', i));
          body = {
            to,
            message: this.getNodeParameter('pollQuestion', i),
            options: optionsStr.split(',').map((o) => o.trim()),
          };
        } else if (operation === 'sendContact') {
          path = `/api/v1/instances/${instanceId}/messages/contact`;
          body = { to, contact: { firstName: this.getNodeParameter('contactName', i), phoneContact: this.getNodeParameter('contactPhone', i) } };
        }
      }

      // ── Instance operations ───────────────────────────────────────────────
      if (resource === 'instance') {
        if (operation === 'health') {
          path = `/api/v1/health/instances/${instanceId}`;
        } else if (operation === 'queue') {
          path = `/api/v1/operations/instances/${instanceId}/queue`;
        } else if (operation === 'sync') {
          method = 'POST';
          path = `/api/v1/operations/instances/${instanceId}/sync`;
          body = {};
        } else if (operation === 'logout') {
          method = 'POST';
          path = `/api/v1/instances/${instanceId}/logout`;
          body = {};
        }
      }

      const response = await this.helpers.httpRequest({
        method,
        url: `${baseUrl}${path}`,
        headers: {
          'x-api-key': credentials.apiKey,
          'content-type': 'application/json',
        },
        body,
        json: true,
      });

      output.push({ json: response });
    }

    return [output];
  }
}

module.exports = { Gareen };
