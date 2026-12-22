#!/usr/bin/env node
'use strict';

// Optional relay for the Airzone web app. It stores nothing.
//
// Why it exists: the Airzone webserver only accepts changes by PUT, browsers
// pre-check ("preflight") a PUT sent to another address, and the Airzone box
// answers that pre-check with an error. So a web page can read the box
// directly but cannot change anything. This relay answers the pre-check
// properly and passes /api/v1/hvac requests through unchanged.
//
// It also serves the app's own files, so one address gives you both.
//
//   node relay.js                       Airzone at 192.168.50.10:3000, relay on port 8080
//   node relay.js --airzone 10.0.0.5    another Airzone address (host or host:port)
//   node relay.js --port 9000           another port for the relay

const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const args = process.argv.slice(2);
const option = (name) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? undefined : args[i + 1];
};

const [airzoneHost, airzonePort = '3000'] = (option('airzone') || process.env.AIRZONE || '192.168.50.10:3000').split(':');
const PORT = Number(option('port') || process.env.PORT || 8080);
const TIMEOUT_MS = 6000;
const API_PATH = '/api/v1/hvac';

// The app's files, served by name so nothing else in this folder is exposed.
const FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/index.html': ['index.html', 'text/html; charset=utf-8'],
  '/manifest.webmanifest': ['manifest.webmanifest', 'application/manifest+json'],
  '/icon-180.png': ['icon-180.png', 'image/png'],
  '/icon-512.png': ['icon-512.png', 'image/png'],
};

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Private-Network': 'true',
  'Access-Control-Max-Age': '600',
};

// The Airzone webserver is a small embedded device: one request at a time,
// each on a fresh connection.
let queue = Promise.resolve();
function forward(method, pathAndQuery, body) {
  const run = () =>
    new Promise((resolve, reject) => {
      const headers = body.length ? { 'Content-Type': 'application/json', 'Content-Length': body.length } : {};
      const req = http.request(
        { host: airzoneHost, port: Number(airzonePort), path: pathAndQuery, method, headers, agent: false, timeout: TIMEOUT_MS },
        (res) => {
          const chunks = [];
          res.on('data', (c) => chunks.push(c));
          res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks) }));
          res.on('error', reject);
        },
      );
      req.on('timeout', () => req.destroy(new Error('The Airzone box did not answer in time')));
      req.on('error', reject);
      req.end(body);
    });
  const result = queue.then(run, run);
  queue = result.catch(() => {});
  return result;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > 10_000) {
        reject(new Error('Request too large'));
        req.destroy();
      } else {
        chunks.push(c);
      }
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function sendJson(res, status, body) {
  const data = Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body));
  res.writeHead(status, { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': data.length, 'Cache-Control': 'no-store' });
  res.end(data);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS).end();
    return;
  }
  if (url.pathname === API_PATH) {
    if (!['GET', 'POST', 'PUT'].includes(req.method)) {
      sendJson(res, 405, { errors: [{ error: 'Method not supported' }] });
      return;
    }
    try {
      const body = req.method === 'GET' ? Buffer.alloc(0) : await readBody(req);
      const reply = await forward(req.method, API_PATH + url.search, body);
      sendJson(res, reply.status, reply.body);
    } catch (err) {
      sendJson(res, 502, { errors: [{ error: `Relay could not reach the Airzone box at ${airzoneHost}:${airzonePort} (${err.code || err.message})` }] });
    }
    return;
  }
  const file = FILES[url.pathname];
  if (!file || (req.method !== 'GET' && req.method !== 'HEAD')) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
    return;
  }
  fs.readFile(path.join(__dirname, file[0]), (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': file[1], 'Content-Length': data.length, 'Cache-Control': 'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Relay is running and passes requests to the Airzone box at ${airzoneHost}:${airzonePort}.`);
  console.log('Open the app with full control at:');
  for (const addresses of Object.values(os.networkInterfaces())) {
    for (const a of addresses || []) {
      if (a.family === 'IPv4' && !a.internal) console.log(`  http://${a.address}:${PORT}/?server=${a.address}:${PORT}`);
    }
  }
});

server.on('error', (err) => {
  console.error(err.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. Try: node relay.js --port 8090` : err.message);
  process.exit(1);
});
