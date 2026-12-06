// Development (ng serve, local or Docker): call the relative /api path.
// The dev-server proxy (proxy.conf.cjs) forwards it to the Flask backend.
export const environment = {
  apiUrl: '/api',
};