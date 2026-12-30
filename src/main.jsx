import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import { CartProvider } from './context/CartContext'
import { StudioProvider } from './context/StudioContext'
import { router } from './router'
import './index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <CartProvider>
        <StudioProvider>
          <RouterProvider router={router} />
        </StudioProvider>
      </CartProvider>
    </AuthProvider>
  </StrictMode>,
)
