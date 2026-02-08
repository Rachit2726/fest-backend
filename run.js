const { getRunningContainers } = require('./dockermanager');

setInterval(async () => {
    console.log(await getRunningContainers());
}, 2000);