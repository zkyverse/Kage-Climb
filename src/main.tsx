import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { initTelegramWebApp } from './game/telegram';
import './index.css';

// Prepare Telegram Mini App viewport when launched inside Telegram
initTelegramWebApp();

// Register Service Worker so Chrome & mobile browsers offer native app installation
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({ immediate: true });
}

createRoot(document.getElementById('root')!).render(<App />);
