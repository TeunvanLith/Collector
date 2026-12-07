module.exports = {
 apps: [{ name:'collector', script:'src/start.js', cwd:__dirname, instances:1, exec_mode:'fork',
 node_args:'--env-file=.env.collector', autorestart:true, restart_delay:5000, kill_timeout:30000,
 env:{ NODE_ENV:'production' } }]
};

