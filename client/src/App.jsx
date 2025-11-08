import React, { useEffect, useState } from "react";
import { io } from "socket.io-client";

const SERVER = "https://tiktok-battle-server.onrender.com"; // <- ton URL Render

export default function App() {
  const [roomId, setRoomId] = useState("room1");
  const [socket, setSocket] = useState(null);
  const [teams, setTeams] = useState({ red: { points: 0 }, blue: { points: 0 } });
  const [progress, setProgress] = useState({ red: 0, blue: 0 });
  const [remaining, setRemaining] = useState(null);
  const [log, setLog] = useState([]);

  useEffect(() => {
    const nsp = `/room-${roomId}`;
    const s = io(`${SERVER}${nsp}`);
    setSocket(s);

    s.on("timer", (data) => setRemaining(data.remaining));
    s.on("score_update", (data) => {
      setTeams(data.teams);
      setProgress(data.progress);
    });
    s.on("end", (data) => {
      setLog((l) => [...l, `Fin du match : ${data.winner}`]);
    });

    return () => s.disconnect();
  }, [roomId]);

  const createRoom = async () => {
    await fetch(`${SERVER}/api/rooms`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roomId }),
    });
  };

  const startRoom = async () => {
    await fetch(`${SERVER}/api/rooms/${roomId}/start`, { method: "POST" });
  };

  const sendGift = async (team) => {
    await fetch(`${SERVER}/webhook/tiktok`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roomId, team, giftValue: 1 }),
    });
  };

  return (
    <div style={{ fontFamily: "Arial", padding: 20 }}>
      <h2>🎮 TikTok Battle — Prototype</h2>
      <input
        value={roomId}
        onChange={(e) => setRoomId(e.target.value)}
        placeholder="room ID"
      />
      <button onClick={createRoom}>Créer</button>
      <button onClick={startRoom}>Démarrer</button>

      <div style={{ display: "flex", gap: 20, marginTop: 20 }}>
        <Panel name="Rouge" teamKey="red" data={teams.red} progress={progress.red} onSend={() => sendGift("red")} />
        <Panel name="Bleu" teamKey="blue" data={teams.blue} progress={progress.blue} onSend={() => sendGift("blue")} />
      </div>

      <p>⏱ Temps restant : {remaining !== null ? `${remaining}s` : "--"}</p>
      <div>{log.map((l, i) => <div key={i}>{l}</div>)}</div>
    </div>
  );
}

function Panel({ name, data, progress, onSend }) {
  return (
    <div style={{ flex: 1, border: "1px solid #ccc", padding: 10, borderRadius: 8 }}>
      <h3>{name}</h3>
      <div style={{ background: "#eee", borderRadius: 8, height: 20 }}>
        <div
          style={{
            background: name === "Rouge" ? "red" : "blue",
            width: `${progress}%`,
            height: "100%",
            transition: "width .3s",
          }}
        />
      </div>
      <p>Points: {data.points}</p>
      <button onClick={onSend}>Envoyer cadeau (simulate)</button>
    </div>
  );
}
