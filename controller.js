const express = require('express');
const { startFlood, stopFlood } = require('./flooder');
const { scaleUp, getRunningContainers } = require('./dockermanager');
const { exec } = require('child_process');

const app = express();
app.use(express.json());