// src/main.jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App.jsx';
import { ErrorBoundary } from './ui/ErrorBoundary.jsx';
import { ToastViewport } from './ui/Toast.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <HashRouter>
        <App />
        <ToastViewport />
      </HashRouter>
    </ErrorBoundary>
  </React.StrictMode>
);
