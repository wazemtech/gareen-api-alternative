'use strict';

const { Gareen } = require('./nodes/Gareen/Gareen.node');
const { GareenTrigger } = require('./nodes/GareenTrigger/GareenTrigger.node');
const { GareenApi } = require('./credentials/GareenApi.credentials');

module.exports = {
  nodes: [Gareen, GareenTrigger],
  credentials: [GareenApi],
};
