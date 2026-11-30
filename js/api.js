import { firebaseConfig, appTitle } from './config.js';

const configured = !!firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith('DEIN');
const mod = configured
  ? await import('./backend-firebase.js')
  : await import('./backend-demo.js');

export const api = mod.createBackend(firebaseConfig);
export { appTitle };
