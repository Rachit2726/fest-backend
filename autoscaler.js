const { scaleUp, scaleDown, getRunningContainers } = require('./dockermanager');
const WebSocket = require('ws');
const fetch = require('node-fetch');

/* ============================================================
   CONFIGURATION
============================================================ */

const CAPACITY_PER_SERVER = 45;     // 1 container handles ~120 req/sec
const SCALE_DOWN_COOLDOWN = 10000;   // 20s stabilization time
const AUTOSCALE_INTERVAL = 3000;     // run scaler every 3 sec

let lastScaleTime = 0;

/* ============================================================
   GET METRICS FROM CONTROL PLANE
============================================================ */

async function getMetrics() {
    try {
        const res = await fetch('http://localhost:4000/metrics');
        return await res.json();
    } catch (err) {
        console.log("Metrics fetch failed — control plane not ready");
        return { currentRPS: 0, predictedRPS: 0 };
    }
}

/* ============================================================
   NOTIFY DASHBOARD / CONTROL PLANE
============================================================ */

function notifyScaleEvent(count) {
    const ws = new WebSocket('ws://localhost:4000');

    ws.on('open', () => {
        ws.send(JSON.stringify({
            type: "scale",
            serversRunning: count
        }));
        ws.close();
    });

    ws.on('error', () => {}); // silent fail
}

/* ============================================================
   AUTOSCALER BRAIN (HYBRID PREDICTIVE + REACTIVE)
============================================================ */

async function autoScale() {

    try {

        const { currentRPS, predictedRPS } = await getMetrics();
        const currentServers = await getRunningContainers();

        /* ---------- REACTIVE SCALING (REAL USERS) ---------- */
        const reactiveServers =
            Math.ceil(currentRPS / CAPACITY_PER_SERVER);

        /* ---------- PREDICTIVE SCALING (INCOMING USERS) ---------- */
        const predictiveServers =
            Math.ceil(predictedRPS / CAPACITY_PER_SERVER);

        /* ---------- FINAL REQUIRED CAPACITY ---------- */
        let requiredServers = Math.max(
            reactiveServers,
            predictiveServers
        );

        // always maintain at least 1 backend
        requiredServers = Math.max(requiredServers, 1);

        console.log("\n========== AUTOSCALER ==========");
        console.log("Current RPS:", currentRPS);
        console.log("Predicted RPS:", predictedRPS);
        console.log("Reactive Servers:", reactiveServers);
        console.log("Predictive Servers:", predictiveServers);
        console.log("Running Servers:", currentServers);
        console.log("Required Servers:", requiredServers);

        /* ====================================================
           SCALE UP (FAST RESPONSE)
        ==================================================== */
        if (requiredServers > currentServers) {

            const add = requiredServers - currentServers;

            console.log(`⬆ Scaling UP: launching ${add} containers...`);

            await scaleUp(add);

            lastScaleTime = Date.now();

            const newCount = await getRunningContainers();
            notifyScaleEvent(newCount);
        }

        /* ====================================================
           SCALE DOWN (SAFE + DELAYED)
        ==================================================== */
        if (
            requiredServers < currentServers &&
            Date.now() - lastScaleTime > SCALE_DOWN_COOLDOWN
        ) {

            const remove = currentServers - requiredServers;

            console.log(`⬇ Scaling DOWN: removing ${remove} containers...`);

            await scaleDown(remove);

            const newCount = await getRunningContainers();
            notifyScaleEvent(newCount);
        }

    } catch (err) {
        console.error("Autoscaler error:", err.message);
    }
}

/* ============================================================
   START AUTOSCALER LOOP
============================================================ */

console.log("🧠 Autoscaler started...");
setInterval(autoScale, AUTOSCALE_INTERVAL);