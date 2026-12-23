import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthApi/authUse';
import { useCart } from '../CartContext/useCart';
import { WishlistContext } from './WishlistContext';

const API = import.meta.env.VITE_API_URL || '/api';
const STORAGE_KEY = 'oryanta_wishlist_guest';
const idOf = (item) => String(item?.product?._id || item?.productId || item?._id || '');

function readGuestIds() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(value) ? [...new Set(value.filter((id) => typeof id === 'string'))] : [];
  } catch { return []; }
}

async function request(path, options = {}) {
  const response = await fetch(`${API}/wishlist${path}`, {
    credentials: 'include', ...options,
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.success) throw new Error(result.message || 'Wishlist request failed.');
  return result;
}

export function WishlistProvider({ children }) {
  const { user, userRole, loading: authLoading } = useAuth();
  const { addToCart } = useCart();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loadingIds, setLoadingIds] = useState(() => new Set());
  const [ready, setReady] = useState(false);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const customer = Boolean(user && userRole === 'customer');

  const persistGuest = useCallback((nextItems) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...new Set(nextItems.map(idOf).filter(Boolean))]));
  }, []);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    setReady(false);
    const hydrate = async () => {
      if (customer) {
        const guestIds = readGuestIds();
        try {
          const data = guestIds.length
            ? await request('/sync', { method: 'POST', body: JSON.stringify({ productIds: guestIds }) })
            : await request('');
          if (guestIds.length) localStorage.removeItem(STORAGE_KEY);
          if (!cancelled) setItems(Array.isArray(data.items) ? data.items : []);
        } catch (error) {
          if (!cancelled) console.error('Wishlist hydration failed:', error.message);
        }
      } else {
        const ids = readGuestIds();
        if (!ids.length) { if (!cancelled) setItems([]); }
        else {
          try {
            const result = await fetch(`${API}/products`, { credentials: 'include' }).then((res) => res.json());
            const products = Array.isArray(result.products) ? result.products : [];
            const byId = new Map(products.map((product) => [String(product._id), product]));
            if (!cancelled) setItems(ids.map((id) => ({ productId: id, product: byId.get(id) || null, isUnavailable: !byId.has(id) })));
          } catch {
            if (!cancelled) setItems(ids.map((id) => ({ productId: id, product: null, isUnavailable: true })));
          }
        }
      }
      if (!cancelled) setReady(true);
    };
    hydrate();
    return () => { cancelled = true; };
  }, [authLoading, customer]);

  const setBusy = (id, busy) => setLoadingIds((current) => {
    const next = new Set(current);
    if (busy) next.add(id); else next.delete(id);
    return next;
  });

  const toggleWishlist = async (product, options = {}) => {
    const id = idOf(product);
    if (!id || loadingIds.has(id)) return false;
    const oldItems = itemsRef.current;
    const exists = oldItems.some((item) => idOf(item) === id);
    const nextItems = exists ? oldItems.filter((item) => idOf(item) !== id) : [...oldItems, {
      product, productId: id, selectedColor: options.selectedColor || '', selectedSize: options.selectedSize || '',
      addedAt: new Date().toISOString(), isUnavailable: false,
    }];
    setBusy(id, true);
    setItems(nextItems);
    if (customer) {
      try {
        const data = await request('/toggle', { method: 'POST', body: JSON.stringify({ productId: id, ...options }) });
        setItems(data.items || []);
      } catch (error) {
        setItems(oldItems);
        if (error.message.includes('log in') || error.message.includes('Access denied')) navigate('/authscreen', { state: { from: '/wishlist' } });
        else console.error('Wishlist update failed:', error.message);
        return false;
      } finally { setBusy(id, false); }
    } else {
      try { persistGuest(nextItems); }
      catch (error) { setItems(oldItems); console.error('Could not save guest wishlist:', error); setBusy(id, false); return false; }
      setBusy(id, false);
    }
    return !exists;
  };

  const removeWishlistItem = async (id) => {
    if (!id || loadingIds.has(id)) return false;
    const oldItems = itemsRef.current;
    const nextItems = oldItems.filter((item) => idOf(item) !== id);
    setBusy(id, true);
    setItems(nextItems);
    if (customer) {
      try {
        const data = await request(`/items/${encodeURIComponent(id)}`, { method: 'DELETE' });
        setItems(data.items || []);
      } catch (error) { setItems(oldItems); console.error('Wishlist removal failed:', error.message); return false; }
      finally { setBusy(id, false); }
    } else {
      try { persistGuest(nextItems); }
      catch (error) { setItems(oldItems); console.error('Could not save guest wishlist:', error); setBusy(id, false); return false; }
      setBusy(id, false);
    }
    return true;
  };

  const moveToCart = (entry) => {
    const product = entry?.product;
    if (entry?.isUnavailable || !product || product.isActive === false || Number(product.stock) < 1) return false;
    addToCart({ ...product, selectedSize: entry.selectedSize || product.sizes?.[0] }, 1);
    removeWishlistItem(idOf(entry));
    return true;
  };

  const isWishlisted = (id) => items.some((item) => idOf(item) === String(id));
  const value = { items, count: items.length, ready, loadingIds, isWishlisted, toggleWishlist, removeWishlistItem, moveToCart };
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}
