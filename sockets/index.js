function getOnlineCount(io) {
  return io.sockets.sockets.size;
}

function setupSockets(io) {
  io.on('connection', (socket) => {
    io.emit('users:online', { count: getOnlineCount(io) });

    socket.on('disconnect', () => {
      io.emit('users:online', { count: getOnlineCount(io) });
    });
  });
}

function emitVoteUpdate(io, coffee) {
  io.emit('vote:update', { coffee });
}

module.exports = {
  setupSockets,
  emitVoteUpdate,
};
