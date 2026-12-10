import React from 'react'
import ReactDOM from 'react-dom/client'
import { Toaster } from 'sonner'
import App from './App'
// Inter is bundled with the app (no Google Fonts): works offline on the local kit, no visitor IP sent to Google.
import '@fontsource-variable/inter/opsz.css'
import '@fontsource-variable/inter/opsz-italic.css'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
    <Toaster
      position="top-right"
      closeButton
      toastOptions={{
        classNames: {
          toast: '!rounded-xl !border-0 !bg-popover !text-foreground !shadow-none !font-sans',
          success: '!bg-violet',
          error: '!bg-signal',
          closeButton: '!border-0 !bg-surface !text-foreground',
        },
      }}
    />
  </React.StrictMode>,
)
