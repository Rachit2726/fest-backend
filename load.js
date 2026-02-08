import http from 'k6/http';
import { sleep } from 'k6';

export let options = {
    stages: [
        { duration: '20s', target: 5 },
        { duration: '20s', target: 40 },
        { duration: '20s', target: 120 },
        { duration: '20s', target: 300 }, // BIG FEST SPIKE
        { duration: '20s', target: 20 }
    ],
};

export default function () {
    http.get('http://localhost:3000/'); sleep(0.35);
}