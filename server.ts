import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';

const PORT = 3000;
const FASTAPI_HOST = '127.0.0.1';
const FASTAPI_PORT = Number(process.env.FASTAPI_PORT || 8001);
const FASTAPI_URL = `http://${FASTAPI_HOST}:${FASTAPI_PORT}`;

function resolvePythonExecutable(): string {
  const venvPython = path.resolve(process.cwd(), '.venv', 'bin', 'python');
  if (fs.existsSync(venvPython)) {
    return venvPython;
  }
  return 'python3';
}

async function waitForFastApi(timeoutMs = 15000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${FASTAPI_URL}/api/health`);
      if (res.ok) return;
    } catch {
      // Waiting for uvicorn startup
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`FastAPI backend failed to respond on port ${FASTAPI_PORT} within timeout`);
}

function startFastApiProcess(): ChildProcess {
  const pythonBin = resolvePythonExecutable();
  const child = spawn(
    pythonBin,
    ['-m', 'uvicorn', 'api.index:app', '--host', FASTAPI_HOST, '--port', String(FASTAPI_PORT)],
    {
      cwd: process.cwd(),
      env: process.env,
      stdio: 'inherit',
    }
  );
  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`FastAPI process exited with code ${code}`);
    }
  });
  return child;
}

async function proxyToFastApi(req: Request, res: Response) {
  try {
    const targetUrl = `${FASTAPI_URL}${req.originalUrl}`;
    const headers: Record<string, string> = {};
    if (req.headers['content-type']) {
      headers['content-type'] = String(req.headers['content-type']);
    }
    if (req.headers['authorization']) {
      headers['authorization'] = String(req.headers['authorization']);
    }
    if (req.headers['x-forwarded-for']) {
      headers['x-forwarded-for'] = String(req.headers['x-forwarded-for']);
    }

    const method = req.method.toUpperCase();
    const hasBody = !['GET', 'HEAD'].includes(method);
    const body = hasBody ? JSON.stringify(req.body ?? {}) : undefined;

    const upstream = await fetch(targetUrl, {
      method,
      headers,
      body,
    });

    res.status(upstream.status);
    upstream.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (!['content-encoding', 'transfer-encoding', 'connection'].includes(lower)) {
        res.setHeader(key, value);
      }
    });

    const buf = Buffer.from(await upstream.arrayBuffer());
    res.send(buf);
  } catch (err) {
    console.error('FastAPI proxy error:', err);
    res.status(502).json({
      error: 'BACKEND_UNAVAILABLE',
      messageAr: 'تعذر الاتصال بخادم FastAPI الخلفي.',
      messageEn: 'Unable to reach FastAPI backend.',
    });
  }
}

async function startServer() {
  const fastApiProc = startFastApiProcess();

  const cleanup = () => {
    if (!fastApiProc.killed) {
      fastApiProc.kill('SIGTERM');
    }
  };
  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
  process.on('exit', cleanup);

  await waitForFastApi();

  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.use('/api', proxyToFastApi);
  app.use('/uploads', proxyToFastApi);
  app.get('/robots.txt', proxyToFastApi);
  app.get('/sitemap.xml', proxyToFastApi);

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Academic platform gateway (Vite + FastAPI) running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
