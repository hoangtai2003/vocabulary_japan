import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { setClientOutdatedHandler } from './api/client';
import App from './App';
import './fonts-latin.css';
import './index.css';
import { recoverOutdated, startServiceWorker } from './pwa/serviceWorker';
import { watchInstallPrompt } from './stores/installStore';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Không tìm thấy phần tử #root');

watchInstallPrompt();
setClientOutdatedHandler(() => void recoverOutdated());
void startServiceWorker();
// CSS font Nhật khá lớn: tải riêng để không làm chậm lần hiện đầu tiên.
void import('./fonts-jp.css').catch(() => undefined);

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
