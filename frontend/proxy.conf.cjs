// Dev-server proxy: forwards /api/* to Flask.
// Locally the backend is on 127.0.0.1:5000. In Docker Compose, API_TARGET is
// set to http://backend:5000 (the Compose service name).
module.exports = {
  '/api/**': {
    target: process.env.API_TARGET || 'http://127.0.0.1:5000',
    secure: false,
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/api/, ''),
  },
};