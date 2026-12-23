import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from './components/ContextAPI/AuthApi/AuthContext.jsx'
import { CartProvider } from './components/ContextAPI/CartContext/CartProvider.jsx'
import { WishlistProvider } from './components/ContextAPI/WishlistContext/WishlistProvider.jsx'

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <AuthProvider>
      <CartProvider>
        <WishlistProvider>
          <App />
        </WishlistProvider>
      </CartProvider>
    </AuthProvider>

  </BrowserRouter>
)
