const EventEmitter = require('events');

const queueEvents = new EventEmitter();
queueEvents.setMaxListeners(200);

function emitLiveEvent(type, payload = {}) {
  queueEvents.emit('live', {
    type,
    payload,
    timestamp: new Date().toISOString(),
  });
}

module.exports = { queueEvents, emitLiveEvent };

