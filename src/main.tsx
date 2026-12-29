import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import './index.css';

/** 同源子路径部署时以构建 base 作为路由 basename；独立端口开发（base './'）时为根路径。 */
const buildBase = import.meta.env.BASE_URL.replace(/\/+$/, '');
const basename = new URL(buildBase || '/', location.origin).pathname;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={basename}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
