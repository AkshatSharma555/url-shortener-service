import { loadConfig, type Runtime } from './core/config';
import { shutdownOnce } from './core/lifecycle';

async function start() {
  let settings: Runtime;
  try { settings = loadConfig(); }
  catch (error) {
    const message = error instanceof Error ? error.message : '';
    console.error(/^Invalid configuration fields: [A-Z_, ]+$/.test(message) ? message : 'Configuration failed');
    process.exitCode = 1;
    return;
  }

  // Only load dependency modules after validating the full runtime configuration.
  const { buildApp } = await import('./app');
  const app = buildApp(settings);
  const stop = shutdownOnce(() => app.close(), () => process.exit(1));
  const shutdown = () => {
    void stop().catch(() => {
      console.error('Shutdown failed');
      process.exit(1);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  try {
    await app.listen({ port: settings.PORT, host: settings.HOST });
    app.log.info({event:'startup'});
  } catch {
    console.error('Service startup failed');
    process.exitCode = 1;
    shutdown();
  }
}

start().catch(() => {
  console.error('Service initialization failed');
  process.exit(1);
});
