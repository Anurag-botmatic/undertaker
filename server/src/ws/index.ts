import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "node:http";
import type { WSEvent } from "@undertaker/shared";

let wss: WebSocketServer | null = null;

export function setupWebSocket(server: Server): WebSocketServer {
  wss = new WebSocketServer({ server, path: "/ws" });

  wss.on("connection", (ws) => {
    ws.send(JSON.stringify({ type: "connected", timestamp: new Date().toISOString() }));
  });

  return wss;
}

export function broadcast(event: WSEvent): void {
  if (!wss) return;

  const data = JSON.stringify(event);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(data);
    }
  }
}
