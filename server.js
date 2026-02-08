const express = require('express');
const cors = require('cors');
const { exec } = require('child_process');

const WebSocket = require('ws');

const { startK6, stopK6 } = require('./k6controller');
const { getRunningContainers } = require('./dockermanager');

const app = express();
app.use(cors());
app.use(express.json());

let latestGatewayRPS = 0;
let latestServers = 0;
let latestPredictedRPS = 0;
/* -------- REST APIs -------- */
app.use(cors({
  origin: [
    "*"
  ],
  credentials: true
}));
app.get('/', (req, res) => {
    res.send("Fest Registration Portal");
});

app.post('/simulate/flood/start', (req, res) => {
    try {
        startK6();
        res.json({ status: "Load Test Started (k6)" });
    } catch (err) {
        res.status(500).json({ error: "Failed to start k6" });
    }
});

app.post('/simulate/flood/stop', (req, res) => {
    try {
        stopK6();
        res.json({ status: "Load Test Stopped" });
    } catch (err) {
        res.status(500).json({ error: "Failed to stop k6" });
    }
});

app.get('/servers', async (req, res) => {
    const count = await getRunningContainers();
    res.json({ activeServers: count });
});

app.get('/metrics', (req, res) => {
    res.json({
        currentRPS: latestGatewayRPS,
        predictedRPS: latestPredictedRPS,
        serversRunning: latestServers
    });
});

/* -------- WebSocket + Control Plane -------- */

const server = app.listen(4000, '0.0.0.0', () => {
    console.log("Control plane running on port 4000");
});

const wss = new WebSocket.Server({ server });
let clients = [];

wss.on('connection', (ws) => {
    console.log("Dashboard / component connected");
    clients.push(ws);

    ws.on('message', (msg) => {
        try {
            const data = JSON.parse(msg);

            // 🔥 Gateway sending real traffic
            if (data.type === "gateway-stats") {
                latestGatewayRPS = data.currentRPS;
            }

            // 🔧 Autoscaler notifying scaling
            if (data.type === "scale") {
                latestServers = data.serversRunning;
            }

        } catch (err) {
            console.error("WS parse error:", err.message);
        }
    });

    ws.on('close', () => {
        clients = clients.filter(c => c !== ws);
    });
});

/* -------- Broadcast loop (single source of truth) -------- */

setInterval(() => {
    exec("venv\\Scripts\\python predict.py", (err, stdout) => {
        if (!err) {
            latestPredictedRPS = parseFloat(stdout) || 0;
        }

        const payload = {
            currentRPS: latestGatewayRPS,
            predictedRPS: latestPredictedRPS,
            serversRunning: latestServers
        };

        clients.forEach(c => {
            if (c.readyState === 1)
                c.send(JSON.stringify(payload));
        });

        console.log("LIVE METRICS:", payload);
    });
}, 1000);