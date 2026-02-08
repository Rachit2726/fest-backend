const { spawn } = require('child_process');

const K6_PATH = "C:\\k6\\k6.exe";   // <-- IMPORTANT

let k6Process = null;

function startK6() {
    if (k6Process) {
        console.log("k6 already running");
        return;
    }

    console.log("🚀 Starting k6 traffic spike");

    k6Process = spawn(
        K6_PATH,
        ['run', 'load.js'],
        { stdio: ['ignore', 'pipe', 'pipe'] }
    );

    if (!k6Process.stdout) {
        console.error("k6 failed to start");
        k6Process = null;
        return;
    }

    k6Process.stdout.on('data', data =>
        console.log(`k6: ${data.toString()}`)
    );

    k6Process.stderr.on('data', data =>
        console.error(`k6 error: ${data.toString()}`)
    );

    k6Process.on('close', code => {
        console.log(`k6 exited(${code})`);
        k6Process = null;
    });
}

function stopK6() {
    if (!k6Process) return;
    console.log("🛑 Stopping k6");
    k6Process.kill('SIGINT');
    k6Process = null;
}

module.exports = { startK6, stopK6 };