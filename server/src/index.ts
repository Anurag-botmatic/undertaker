import "dotenv/config";
import { createServer } from "node:http";
import { createApp } from "./app.js";
import { setupWebSocket } from "./ws/index.js";

// Ensure DB is initialized (side effect of import)
import "./db/index.js";

const PORT = parseInt(process.env.PORT || "3100", 10);

const app = createApp();
const server = createServer(app);

setupWebSocket(server);

server.listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════════════════╗
  ║          UNDERTAKER v0.1.0               ║
  ║    Agent Development Platform            ║
  ╠══════════════════════════════════════════╣
  ║  API:  http://localhost:${PORT}/api        ║
  ║  UI:   http://localhost:${PORT}            ║
  ║  WS:   ws://localhost:${PORT}/ws           ║
  ╚══════════════════════════════════════════╝
  `);
});
