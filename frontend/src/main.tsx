import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Globálne štýly musia byť načítané pred komponentmi, aby ich CSS moduly mohli prepísať.
import './styles/global.css'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
