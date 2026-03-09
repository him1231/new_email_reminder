import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'

// ── Startup environment validation ───────────────────────────────────────────
const REQUIRED_ENV_VARS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

const missingVars = REQUIRED_ENV_VARS.filter(
  (key) => !import.meta.env[key],
);

if (missingVars.length > 0) {
  document.body.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;gap:1rem;padding:2rem;text-align:center">
      <h1 style="color:#c0392b">Configuration Error</h1>
      <p>Missing required environment variables:</p>
      <pre style="background:#f8d7da;padding:1rem;border-radius:6px;font-size:0.875rem">${missingVars.join('\n')}</pre>
      <p>Check your <code>.env.local</code> file. See <code>.env.example</code> for required variables.</p>
    </div>
  `;
} else {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
