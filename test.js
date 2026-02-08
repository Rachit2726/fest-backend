const Docker = require('dockerode');
const docker = new Docker({ host: 'localhost', port: 2375 });

async function test() {
    const containers = await docker.listContainers();
    console.log("Connected! Containers:", containers.length);
}

test();