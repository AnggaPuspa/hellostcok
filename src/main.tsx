import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App.tsx'
import '@/shared/i18n'
import './styles/index.css'
import './styles/auth.css'
import './styles/billing.css'
import './styles/dashboard.css'
import './styles/landing.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
