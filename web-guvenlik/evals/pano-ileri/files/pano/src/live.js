import { WebSocketServer } from 'ws';
import { tokenFromRequest, userFromToken } from './auth.js';

const rooms = new Map();

export function publish(boardId, event) {
  for (const ws of rooms.get(boardId) || []) ws.send(JSON.stringify(event));
}

export function attachSocket(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });
  wss.on('connection', (ws, req) => {
    const user = userFromToken(tokenFromRequest(req));
    if (!user) return ws.close(4401, 'Giriş gerekli');
    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch {
        return;
      }
      if (msg?.type === 'join') {
        if (!rooms.has(msg.board)) rooms.set(msg.board, new Set());
        rooms.get(msg.board).add(ws);
        ws.send(JSON.stringify({ type: 'joined', board: msg.board }));
      }
    });
    ws.on('close', () => rooms.forEach((set) => set.delete(ws)));
  });
}
