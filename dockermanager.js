const Docker = require('dockerode');
const docker = new Docker({ host: 'localhost', port: 2375 });

async function scaleUp(count) {
    for (let i = 0; i < count; i++) {

        const container = await docker.createContainer({
            Image: 'fest-server',
            ExposedPorts: { "4000/tcp": {} },
            HostConfig: {
                PortBindings: {
                    "4000/tcp": [{ HostPort: "" }]
                }
            }
        });

        await container.start();

        console.log("Started container:", container.id.substring(0, 12));
    }
}

async function scaleDown(count) {

    const containers = await docker.listContainers();

    const festContainers = containers
        .filter(c => c.Image && c.Image.includes("fest-server"))
        .slice(0, count);

    for (const c of festContainers) {
        const container = docker.getContainer(c.Id);

        try {
            await container.stop();
            await container.remove();
            console.log("Stopped container:", c.Id.substring(0, 12));
        } catch (err) {
            console.log("Container already stopped");
        }
    }
}


async function getRunningContainers() {
    const containers = await docker.listContainers();

    const festContainers = containers.filter(c =>
        c.Image && c.Image.includes("fest-server")
    );

    return festContainers.length;
}

module.exports = { scaleUp,scaleDown, getRunningContainers };