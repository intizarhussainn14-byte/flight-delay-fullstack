// Dev-server proxy: forwards /api/* to Flask.
// Set API_TARGET or GATEWAY_TARGET to use other addresses. Docker does not use this
// file: there, Nginx forwards requests to the PHP gateway (nginx.conf.template).
module.exports = {
  '/api/**': {
    target: process.env.API_TARGET || 'http://127.0.0.1:5000',
    secure: false,
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/api/, ''),
  },
  // The research UI goes through the PHP gateway, never directly to Flask.
  '/research/**': {
    target: process.env.GATEWAY_TARGET || 'http://127.0.0.1:8000',
    secure: false,
    changeOrigin: true,
  },
};