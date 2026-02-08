const http = require('http');
const httpProxy = require('http-proxy');
const Docker = require('dockerode');
const fs = require('fs');
const WebSocket = require('ws');

const docker = new Docker({ host: 'localhost', port: 2375 });
const proxy = httpProxy.createProxyServer({});

let servers = [];
let rrIndex = 0;
let requestCount = 0;


/* ============================================================
   🔁 SELF-HEALING CONTROL PLANE WEBSOCKET
============================================================ */

let ws = null;

function connectControlPlane() {
    ws = new WebSocket('ws://localhost:4000');

    ws.on('open', () => {
        console.log('✅ Gateway connected to control plane');
    });

    ws.on('error', (err) => {
        console.error('❌ Gateway WS error:', err.message);
    });

    ws.on('close', () => {
        console.warn('⚠️ Gateway WS disconnected — retrying in 2s');
        setTimeout(connectControlPlane, 2000);
    });
}

connectControlPlane();

/* ============================================================
   🐳 DISCOVER BACKEND SERVERS (AUTOSCALED)
============================================================ */

async function updateServers() {
    try {
        const containers = await docker.listContainers();
        servers = [];

        for (const c of containers) {
            if (!c.Image || !c.Image.includes('fest-server')) continue;

            const container = docker.getContainer(c.Id);
            const info = await container.inspect();

            const portInfo = info.NetworkSettings.Ports['4000/tcp'];
            if (!portInfo || !portInfo[0]) continue;

            const hostPort = portInfo[0].HostPort;
            servers.push(`http://localhost:${hostPort}`);
        }

        console.log('🟢 Active backend servers:', servers);

    } catch (err) {
        console.error('Docker discovery error:', err.message);
    }
}

setInterval(updateServers, 5000);

/* ============================================================
   🌐 MAIN LOAD BALANCER (ROUND ROBIN)
============================================================ */

const server = http.createServer((req, res) => {

    requestCount++;

    if (servers.length === 0) {
        res.writeHead(503);
        return res.end('No backend servers available');
    }

    const target = servers[rrIndex % servers.length];
    rrIndex++;

    proxy.web(req, res, { target }, (err) => {
        console.error('Proxy error:', err.message);
        res.writeHead(502);
        res.end('Bad Gateway');
    });
});

/* ============================================================
   📊 GATEWAY METRICS + ML FEED
============================================================ */

setInterval(() => {
    const rps = requestCount;

    // Write traffic for ML model
    try {
        fs.appendFileSync(
            'traffic.csv',
            `${new Date().toISOString()},${rps}\n`
        );
    } catch (err) {
        console.error('traffic.csv write error:', err.message);
    }

    console.log('📈 Gateway RPS:', rps);

    // Send metrics to control plane
    if (ws && ws.readyState === WebSocket.OPEN) {
        const payload = {
            type: 'gateway-stats',
            currentRPS: rps
        };

        try {
            ws.send(JSON.stringify(payload));
            console.log('📤 Sent gateway-stats:', payload);
        } catch (err) {
            console.error('WS send error:', err.message);
        }
    }

    requestCount = 0;
}, 1000);

/* ============================================================
   🚀 START GATEWAY
============================================================ */

server.listen(3000, () => {
    console.log('🚀 Load balancer running on port 3000');
});