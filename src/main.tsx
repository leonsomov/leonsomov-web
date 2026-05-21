import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { App } from './App'
import { GiftCardPage } from './pages/GiftCardPage'
import { GiftCardSuccessPage } from './pages/GiftCardSuccessPage'
import './theme/global.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />} />
        <Route path="/gift-cards" element={<GiftCardPage />} />
        <Route path="/gift-cards/success" element={<GiftCardSuccessPage />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>
)
