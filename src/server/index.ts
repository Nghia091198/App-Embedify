/**
 * Entrypoint production:  node dist-server/index.js   (build: npm run build)
 *
 * ENV: PORT (mặc định 8090), HOST (mặc định 0.0.0.0), DIST_DIR (mặc định ./dist), NODE_ENV.
 * File .env* được nạp như Vite; biến môi trường thật (Docker) luôn được ưu tiên.
 */
import path from 'node:path';
import { loadEnvFiles } from './config/loadEnv.js';

const mode = process.env.NODE_ENV === 'development' ? 'development' : 'production';
const loadedEnvFiles = loadEnvFiles(process.cwd(), mode);

// Import SAU khi nạp env: logger / Supabase đọc process.env lúc khởi tạo module.
const { logger } = await import('./lib/logger.js');
const { assertHaravanAuthConfig } = await import('./haravan/auth/config.js');
const { createHaravanApp } = await import('./haravan/index.js');
const { createServerApp } = await import('./serverApp.js');
const { logStartupReport } = await import('./startupReport.js');
const { startRetentionSchedule } = await import('./retention/purgeExpiredData.js');
const { startOpsHubSchedule } = await import('./opsHub/schedule.js');
const { loadFeedbackStates } = await import('./support/feedback.js');

// Thiếu HARAVAN_CLIENT_ID / SECRET / REDIRECT_URI → dừng ngay, không đợi tới lúc merchant cài app mới lỗi.
try {
  assertHaravanAuthConfig();
} catch (err) {
  logger.error('server không khởi động được', { err });
  process.exit(1);
}

const port = Number(process.env.PORT) || 8090;
const host = process.env.HOST || '0.0.0.0';
const distDir = path.resolve(process.env.DIST_DIR || 'dist');

const app = createServerApp({ distDir, backend: createHaravanApp() });
const server = app.listen(port, host, () => {
  logger.info(`server listening on http://${host}:${port}`, { mode, env_files: loadedEnvFiles, dist: distDir });
  void logStartupReport(mode);
  startRetentionSchedule();
  startOpsHubSchedule({ loadFeedback: loadFeedbackStates });
});

let shuttingDown = false;
function shutdown(signal: string): void {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${signal} — đang dừng server`);
  server.close(() => process.exit(0));
  setTimeout(() => {
    logger.warn('hết 10s chờ request đang chạy — buộc dừng');
    process.exit(1);
  }, 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (err) => logger.error('unhandledRejection', { err }));
