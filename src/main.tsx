// App entry — replaces the minimal scaffold after Z00.
// The full app shell (theme, auth, router, navigation) lives in src/app/App.tsx.
import React from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
