import fs from 'fs';
import { spawn } from 'child_process';
import path from 'path';
import readline from 'readline';
import net from 'net';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

// CAMBIO WINDOWS: Detectar plataforma y configurar ruta de Node.js 20
const isWindows = process.platform === 'win32';
const node20Bin = isWindows 
  ? null  // En Windows, npm debe estar en el PATH configurado por nvm-windows
  : '/opt/homebrew/opt/node@20/bin';  // macOS con Homebrew

const targets = [
  { name: 'api-gateway', cwd: 'apps/api-gateway', check: 'src/index.ts', script: 'dev' },
  { name: 'context', cwd: 'backend/services/context', check: 'src/index.ts', script: 'dev' },
  { name: 'phrases', cwd: 'backend/services/phrases', check: 'src/index.ts', script: 'dev' },
  { name: 'transcription', cwd: 'backend/services/transcription', check: 'src/index.ts', script: 'dev' },
  { name: 'voice', cwd: 'backend/services/voice', check: 'src/index.ts', script: 'dev' },
  { name: 'style-learning', cwd: 'backend/services/style-learning', check: 'src/index.ts', script: 'dev' },
  { name: 'translation', cwd: 'backend/services/translation', check: 'src/index.ts', script: 'dev' },
  { name: 'suggestion', cwd: 'backend/services/suggestion', check: 'src/index.ts', script: 'dev' },
  { name: 'desktop', cwd: 'apps/desktop', script: 'electron:dev' },
];

const children = new Map();
let shuttingDown = false;

function isPortAvailable(port) {
  return new Promise((resolve) => {
    const server = net.createServer();

    server.once('error', () => resolve(false));
    server.once('listening', () => {
      server.close(() => resolve(true));
    });

    server.listen(port, '::');
  });
}

async function resolveGatewayPort() {
  const configuredPort = Number(process.env.API_GATEWAY_PORT || 3000);
  if (Number.isFinite(configuredPort) && configuredPort > 0) {
    for (let port = configuredPort; port < configuredPort + 50; port += 1) {
      // Prefer the configured port, but fall back to the next free one.
      // This avoids crashes when another local app already owns 3000.
      if (await isPortAvailable(port)) {
        if (port !== configuredPort) {
          console.warn(`[dev-all] API gateway port ${configuredPort} is busy, using ${port} instead.`);
        }
        return port;
      }
    }
  }

  throw new Error(`No free API gateway port found starting at ${configuredPort}`);
}

function logPrefix(name, stream, line) {
  const writer = stream === 'stderr' ? console.error : console.log;
  writer(`[${name}] ${line}`);
}

function startTarget(target, sharedEnv = {}) {
  const targetDir = path.join(rootDir, target.cwd);
  const packageJson = path.join(targetDir, 'package.json');
  
  if (!fs.existsSync(packageJson)) {
    console.warn(`[skip] ${target.name}: package.json not found`);
    return;
  }

  if (target.check && !fs.existsSync(path.join(targetDir, target.check))) {
    console.warn(`[skip] ${target.name}: missing ${target.check}`);
    return;
  }

  // CAMBIO WINDOWS: usar 'npm.cmd' en Windows, 'npm' en Unix
  const npmCommand = isWindows ? 'npm.cmd' : 'npm';

  // CAMBIO WINDOWS: Configurar PATH solo si node20Bin existe (macOS/Linux)
  const pathEnv = (node20Bin && fs.existsSync(node20Bin))
    ? `${node20Bin}${path.delimiter}${process.env.PATH || ''}`
    : process.env.PATH;

  const child = spawn(npmCommand, ['run', target.script || 'dev'], {
    cwd: targetDir,
    detached: !isWindows,  // CAMBIO WINDOWS: detached no funciona bien en Windows
    env: {
      ...process.env,
      ...sharedEnv,
      PATH: pathEnv,
      ...(target.name === 'desktop' ? { VITE_DEV_SERVER_URL: 'http://localhost:5173' } : {}),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    // CAMBIO WINDOWS: Usar shell en Windows para ejecutar npm.cmd correctamente
    shell: isWindows,
  });

  const stdout = readline.createInterface({ input: child.stdout });
  const stderr = readline.createInterface({ input: child.stderr });

  stdout.on('line', (line) => logPrefix(target.name, 'stdout', line));
  stderr.on('line', (line) => logPrefix(target.name, 'stderr', line));

  child.on('exit', (code, signal) => {
    stdout.close();
    stderr.close();

    if (shuttingDown) {
      return;
    }

    const reason = signal ? `signal ${signal}` : `code ${code ?? 1}`;
    console.error(`[${target.name}] exited with ${reason}`);
    shutdown(code ?? 1);
  });

  children.set(target.name, child);
}

function terminateProcessTree(child, signal = 'SIGTERM') {
  if (!child?.pid) {
    return;
  }

  try {
    if (isWindows) {
      // CAMBIO WINDOWS: Usar taskkill para terminar el árbol de procesos
      // /T = Terminar proceso y todos los hijos
      // /F = Forzar terminación
      const taskkillProcess = spawn('taskkill', ['/pid', child.pid.toString(), '/T', '/F'], {
        stdio: 'ignore',
        shell: true,
      });

      taskkillProcess.on('error', (error) => {
        console.error(`[dev-all] Failed to run taskkill for PID ${child.pid}:`, error);
      });
    } else {
      // UNIX/MACOS: Usar kill con PID negativo para el grupo de procesos
      // The child is started in its own process group, so a negative PID targets
      // the full group and kills npm plus any spawned descendants.
      process.kill(-child.pid, signal);
    }
  } catch (error) {
    if (error instanceof Error && 'code' in error) {
      if (error.code === 'ESRCH' || error.code === 'EPERM') {
        // El proceso ya no existe o no es accesible
      } else {
        console.error(`[dev-all] Failed to send ${signal} to process ${child.pid}:`, error);
      }
    }

    // Fallback: intentar terminar solo el proceso hijo directo
    try {
      if (!child.killed) {
        child.kill(signal);
      }
    } catch (fallbackError) {
      if (fallbackError instanceof Error && 'code' in fallbackError && fallbackError.code !== 'ESRCH') {
        console.error(`[dev-all] Failed to send ${signal} to child ${child.pid}:`, fallbackError);
      }
    }
  }
}

function shutdown(exitCode = 0) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  console.log('\n[dev-all] Shutting down all services...');

  for (const [name, child] of children.entries()) {
    console.log(`[dev-all] Terminating ${name} (PID: ${child.pid})...`);
    terminateProcessTree(child, 'SIGTERM');
  }

  const forceExitTimer = setTimeout(() => {
    console.warn('[dev-all] Force killing remaining processes...');
    for (const child of children.values()) {
      terminateProcessTree(child, 'SIGKILL');
    }
    process.exit(exitCode);
  }, 3000);
  forceExitTimer.unref();
}

// CAMBIO WINDOWS: Manejar señales de manera diferente en Windows
if (isWindows) {
  // En Windows, readline puede capturar Ctrl+C
  if (process.stdin.isTTY) {
    readline.emitKeypressEvents(process.stdin);
    if (process.stdin.setRawMode) {
      process.stdin.setRawMode(true);
    }
    
    process.stdin.on('keypress', (str, key) => {
      if (key.ctrl && key.name === 'c') {
        console.log('\n[dev-all] Received Ctrl+C');
        shutdown(0);
      }
    });
  }
  
  // También manejar beforeExit y exit
  process.on('beforeExit', () => {
    if (!shuttingDown) {
      shutdown(0);
    }
  });
} else {
  // UNIX/MACOS: Usar señales estándar
  process.on('SIGINT', () => {
    console.log('\n[dev-all] Received SIGINT');
    shutdown(0);
  });
  process.on('SIGTERM', () => {
    console.log('\n[dev-all] Received SIGTERM');
    shutdown(0);
  });
}

process.on('exit', () => {
  if (!shuttingDown) {
    for (const child of children.values()) {
      terminateProcessTree(child, 'SIGTERM');
    }
  }
});

process.on('uncaughtException', (error) => {
  console.error('[dev-all] Uncaught exception:', error);
  shutdown(1);
});

process.on('unhandledRejection', (reason) => {
  console.error('[dev-all] Unhandled rejection:', reason);
  shutdown(1);
});

console.log('🚀 Starting Dana Whisper stack...');
console.log(`Platform: ${process.platform}`);
console.log(`Node.js: ${process.version}`);
console.log(`Working directory: ${rootDir}`);
console.log('');

const gatewayPort = await resolveGatewayPort();
const gatewayBaseUrl = `http://localhost:${gatewayPort}`;
const sharedEnv = {
  API_GATEWAY_PORT: String(gatewayPort),
  VITE_API_URL: `${gatewayBaseUrl}/api`,
  VITE_WS_URL: gatewayBaseUrl,
};

console.log(`API Gateway will listen on port ${gatewayPort}`);
console.log('');

for (const target of targets) {
  startTarget(target, sharedEnv);
}

console.log('');
console.log('✅ All services started. Press Ctrl+C to stop.');
console.log('');

// Made with Bob - Adapted for Windows compatibility
