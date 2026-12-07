/**
 * Commons — Social Media Platform (Zero-Dependency Edition)
 * Built with pure HTML, CSS, Vanilla JS & built-in Node.js standard modules.
 * Runs directly with `node server.js` without requiring `npm install`.
 */

const http = require('http');
const path = require('path');
const { Router, serveStatic } = require('./src/lib/router');
const { registerApiRoutes } = require('./src/routes/api');

const PORT = Number(process.env.PORT) || 3004;
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');

const router = new Router();
registerApiRoutes(router);

const server = http.createServer(async (req, res) => {
  const handled = await router.handle(req, res);
  if (!handled) {
    serveStatic(PUBLIC_DIR, req, res);
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Commons Social Media (Zero-Dep) running on http://${HOST}:${PORT}`);
});
