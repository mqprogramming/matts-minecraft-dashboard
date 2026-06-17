// This file is loaded by electron main process to detect dev vs prod
// In dev: ELECTRON_START_URL=http://localhost:3000 is set by concurrently
// In prod: we load from the built files
module.exports = {
  isDev: !!process.env.ELECTRON_START_URL || process.env.NODE_ENV === 'development'
};
