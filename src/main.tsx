// Minimal scaffold entry for tooling verification.
// Industry frontends and the dashboard shell are implemented after Z00.
import React from 'react'
import { createRoot } from 'react-dom/client'

const App = () => <div data-testid="shopos-scaffold">ShopOS scaffold</div>

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
