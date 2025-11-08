const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const bodyParser = require("body-parser");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(bodyParser.json());

// In-memory rooms
const rooms = {};

// Root route
app.get("/", (req, res) => {
  res.send("TikTok Battle Server is running!");
});

// Create a room
app.post("/api/rooms", (req, res) => {
  const { roomId, durationSeconds = 300 } = req.body;
  if (!roomId) return res.status(400).json({ error: "roomId required" });

  rooms[roomId] = {
    teams: { red: { points: 0 }, blue: { points: 0 } },
    duration: durationSeconds,
    endTime: null,
    running: false,
  };

  // Crée un namespace dynamique pour la room
  createRoomNamespace(roomId);

  res.json({ ok: true });
});

// Start battle
app.post("/api/rooms/:roomId/start", (req, res) => {
  const { roomId } = req.params;
  const room = rooms[roomId];
  if (!room) return res.status(404).json({ error: "room not found" });
  if (room.running) return res.status(400).json({ error: "already running" });

  room.running = true;
  room.endTime = Date.now() + room.duration * 1000;

  const interval = setInterval(() => {
    const remaining = Math.max(0, Math.ceil((room.endTime - Date.now()) / 1000));
    io.of(`/room-${roomId}`).emit("timer", { remaining });

    if (remaining <= 0) {
      clearInterval(interval);
      room.running = false;
      const winner =
        room.teams.red.points >= room.teams.blue.points ? "red" : "blue";
      io.of(`/room-${roomId}`).emit("end", { winner, final: room.teams });
    }
  }, 1000);

  res.json({ ok: true });
});

// Simulate TikTok gifts
app.post("/webhook/tiktok", (req, res) => {
  const { roomId, team, giftValue } = req.body;
  const room = rooms[roomId];
  if (!room) return res.status(404).json({ error: "room not found" });
  if (!room.running) return res.status(400).json({ error: "not running" });
  if (!["red", "blue"].includes(team))
    return res.status(400).json({ error: "invalid team" });

  room.teams[team].points += Number(giftValue || 1);
  const target = 100;
  const progress = {
    red: Math.min(100, Math.round((room.teams.red.points / target) * 100)),
    blue: Math.min(100, Math.round((room.teams.blue.points / target) * 100)),
  };
  io.of(`/room-${roomId}`).emit("score_update", { teams: room.teams, progress });

  res.json({ ok: true });
});

// Fonction pour créer un namespace dynamique par room
function createRoomNamespace(roomId) {
  const nsp = io.of(`/room-${roomId}`);
  nsp.on("connection", (socket) => {
    console.log("Client connecté à /room-" + roomId);
  });
}

// Port
const PORT = process.env.PORT || 4000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
