// pm2 settings of the office:  pm2 start ecosystem.config.cjs
const { existsSync } = require('node:fs');
const own = `${__dirname}/.node/bin/node`; // the Node.js that start-linux.sh downloaded, if it did

module.exports = {
  apps: [{
    name: 'ai-3d-office',
    script: 'app.mjs',
    cwd: __dirname,
    interpreter: existsSync(own) ? own : process.execPath,
    // Always one process: the office keeps its data in files, two at once would overwrite each other.
    exec_mode: 'fork',
    instances: 1,
    autorestart: true,
    restart_delay: 3000,
    env: { OFFICE_BACKGROUND: '1', PORT: process.env.PORT || '4820' },
  }],
};
