import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { CarryProvider } from './context/CarryContext';
import { ThemeProvider } from './context/ThemeContext';
import { initPwa } from './services/pwaService';
import './index.css';

initPwa();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <CarryProvider>
        <BrowserRouter><App /></BrowserRouter>
      </CarryProvider>
    </ThemeProvider>
  </StrictMode>,
);
