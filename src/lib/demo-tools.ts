// "Setup Demo Data" and "Simulate Invoice" rewrite the catalogue and email customers fake
// tracking, so they only run outside production (Railway sets RAILWAY_ENVIRONMENT_NAME).
export const demoToolsEnabled = () => process.env.RAILWAY_ENVIRONMENT_NAME !== 'production';
