import React from 'react';
import ReactDOM from 'react-dom/client';
// 使用 HashRouter（網址會像 /7788/#/join/ABC123），GitHub Pages 不需要額外設定就能支援重新整理與 QR Code 連結
import { HashRouter as BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './AuthContext';
import App from './App';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
