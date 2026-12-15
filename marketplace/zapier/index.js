const authentication = require('./authentication');
const sendMessage = require('./creates/send_message');
const messageReceived = require('./triggers/message_received');
module.exports = {
  version: require('./package.json').version,
  platformVersion: require('zapier-platform-core').version,
  authentication,
  beforeRequest: [(request, z, bundle) => { request.headers['x-api-key'] = bundle.authData.apiKey; return request; }],
  creates: { [sendMessage.key]: sendMessage },
  triggers: { [messageReceived.key]: messageReceived },
};

