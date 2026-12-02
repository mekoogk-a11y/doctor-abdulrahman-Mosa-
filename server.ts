import { execFile, spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';

const execFileAsync = promisify(execFile);

const PORT = 3000;
const FASTAPI_HOST = '127.0.0.1';
const FASTAPI_PORT = Number(process.env.FASTAPI_PORT || 8001);
const FASTAPI_URL = `http://${FASTAPI_HOST}:${FASTAPI_PORT}`;

let fastApiProc: ChildProcess | null = null;
let backendReady = false;
let backendBootError: string | null = null;

function venvPythonPath(): string {
  return path.resolve(process.cwd(), '.venv', 'bin', 'python');
}

async function canImportBackend(pythonBin: string): Promise<boolean> {
  try {
    await execFileAsync(pythonBin, ['-c', 'import fastapi, uvicorn, pydantic, pypdf'], {
      cwd: process.cwd(),
    });
    return true;
  } catch {
    return false;
  }
}

async function ensurePythonEnvironment(): Promise<string> {
  const localVenvPy = venvPythonPath();
  if (fs.existsSync(localVenvPy) && (await canImportBackend(localVenvPy))) {
    return localVenvPy;
  }

  if (await canImportBackend('python3')) {
    return 'python3';
  }

  console.log('Bootstrapping Python .venv from requirements.txt...');
  if (!fs.existsSync(localVenvPy)) {
    await execFileAsync('python3', ['-m', 'venv', '--without-pip', '.venv'], {
      cwd: process.cwd(),
    });
  }

  const venvPip = path.resolve(process.cwd(), '.venv', 'bin', 'pip');
  if (!fs.existsSync(venvPip)) {
    const pipRes = await fetch('https://bootstrap.pypa.io/get-pip.py');
    if (!pipRes.ok) {
      throw new Error(`Failed to fetch get-pip.py (${pipRes.status})`);
    }
    const getPipScript = await pipRes.text();
    const tmpGetPip = path.resolve(process.cwd(), '.venv', 'get-pip.py');
    fs.writeFileSync(tmpGetPip, getPipScript, 'utf-8');
    try {
      await execFileAsync(localVenvPy, [tmpGetPip], { cwd: process.cwd() });
    } finally {
      if (fs.existsSync(tmpGetPip)) fs.unlinkSync(tmpGetPip);
    }
  }

  await execFileAsync(
    venvPip,
    ['install', '--no-cache-dir', '-r', 'requirements.txt'],
    { cwd: process.cwd() }
  );

  return localVenvPy;
}

async function waitForFastApi(timeoutMs = 20000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${FASTAPI_URL}/api/health`);
      if (res.ok) {
        backendReady = true;
        backendBootError = null;
        return;
      }
    } catch {
      // Waiting for uvicorn startup
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`FastAPI backend failed to respond on port ${FASTAPI_PORT} within timeout`);
}

async function bootFastApiBackground(): Promise<void> {
  try {
    const pythonBin = await ensurePythonEnvironment();
    const child = spawn(
      pythonBin,
      ['-m', 'uvicorn', 'api.index:app', '--host', FASTAPI_HOST, '--port', String(FASTAPI_PORT)],
      {
        cwd: process.cwd(),
        env: process.env,
        stdio: 'inherit',
      }
    );
    fastApiProc = child;
    child.on('exit', (code) => {
      backendReady = false;
      if (code !== null && code !== 0) {
        console.error(`FastAPI process exited with code ${code}`);
      }
    });
    await waitForFastApi();
    console.log(`FastAPI backend ready on ${FASTAPI_URL}`);
  } catch (err) {
    backendBootError = err instanceof Error ? err.message : String(err);
    console.error('FastAPI initialization error:', backendBootError);
  }
}

async function proxyToFastApi(req: Request, res: Response) {
  if (!backendReady) {
    try {
      const probe = await fetch(`${FASTAPI_URL}/api/health`);
      if (probe.ok) backendReady = true;
    } catch {
      return res.status(503).json({
        error: backendBootError ? 'BACKEND_BOOT_ERROR' : 'BACKEND_WARMING_UP',
        messageAr: backendBootError
          ? 'تعذر تشغيل خادم Python الخلفي.'
          : 'جاري تشغيل وتهيئة خادم FastAPI الخلفي، يرجى إعادة المحاولة خلال لحظات.',
        messageEn: backendBootError
          ? 'Python backend failed to boot.'
          : 'FastAPI backend is warming up. Please retry in a moment.',
      });
    }
  }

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
      signal: AbortSignal.timeout(36000),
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
    const isTimeout =
      err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    console.error('FastAPI proxy error:', err);
    res.status(isTimeout ? 504 : 502).json({
      error: isTimeout ? 'GEMINI_TIMEOUT' : 'BACKEND_UNAVAILABLE',
      messageAr: isTimeout
        ? 'انتهت مهلة الانتظار أثناء معالجة الطلب على الخادم. يرجى إعادة المحاولة.'
        : 'تعذر الاتصال بخادم FastAPI الخلفي.',
      messageEn: isTimeout
        ? 'Server request timed out while processing your query. Please retry.'
        : 'Unable to reach FastAPI backend.',
    });
  }
}

async function startServer() {
  const cleanup = () => {
    if (fastApiProc && !fastApiProc.killed) {
      fastApiProc.kill('SIGTERM');
    }
  };
  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
  process.on('exit', cleanup);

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

  // Bind port 3000 immediately so container health probes never fail during Python bootstrap
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Academic platform gateway (Vite + FastAPI) running at http://0.0.0.0:${PORT}`);
    void bootFastApiBackground();
  });
}

startServer();
