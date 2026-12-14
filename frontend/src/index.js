import React from 'react';
import ReactDOM from 'react-dom';
import './index.css';
import App from './Main/App';

ReactDOM.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
  document.getElementById('root')
);

// Remove any service worker registered by earlier (Create React App) builds.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then(registrations => registrations.forEach(r => r.unregister()));
}
