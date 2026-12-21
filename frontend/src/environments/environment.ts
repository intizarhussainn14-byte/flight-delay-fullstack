// Production build (GitHub Pages): call the hosted Flask API on Vercel.
export const environment = {
  apiUrl: 'https://flight-delay-fullstack.vercel.app',
  // The PHP gateway is not hosted yet: use /research on the same origin.
  gatewayUrl: '',
};