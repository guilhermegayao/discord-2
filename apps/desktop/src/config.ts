/**
 * Endereço do front que o app abre:
 * - instalado (empacotado pelo electron-builder): o site no ar;
 * - em desenvolvimento (`npm run dev:desktop`): o Vite local.
 * Nos dois casos dá para trocar sem recompilar com a variável DISCORD2_APP_URL
 * (útil para testar contra outro servidor).
 */
export const PRODUCTION_APP_URL = 'https://discord2-gui.duckdns.org';
export const DEV_APP_URL = 'http://localhost:5174';

export function resolveAppUrl(env: NodeJS.ProcessEnv = process.env, isPackaged = false): URL {
  const raw = env.DISCORD2_APP_URL?.trim() || (isPackaged ? PRODUCTION_APP_URL : DEV_APP_URL);
  const url = new URL(raw);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`DISCORD2_APP_URL precisa ser http(s): ${raw}`);
  }
  return url;
}
