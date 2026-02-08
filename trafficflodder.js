const http = require('http');

let floodInterval = null;

function startFlood(target = 'http://localhost:4000', intensity = 50) {

    if (floodInterval) {
        console.log("Flood already running");
        return;
    }

    console.log("⚠️ Traffic flood simulation started");

    floodInterval = setInterval(() => {

        for (let i = 0; i < intensity; i++) {

            http.get(target, (res) => {
                res.on('data', () => { });
            }).on('error', () => { });

        }

    }, 100); // every 100ms burst
}

function stopFlood() {
    if (floodInterval) {
        clearInterval(floodInterval);
        floodInterval = null;
        console.log("Flood stopped");
    }
}

module.exports = { startFlood, stopFlood };