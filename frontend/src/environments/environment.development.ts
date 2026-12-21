// Development (ng serve): call the relative /api path.
// The dev-server proxy (proxy.conf.cjs) forwards it to the Flask backend.
export const environment = {
  apiUrl: '/api',
  // The dev-server proxy forwards /research to the PHP gateway.
  gatewayUrl: '',
};