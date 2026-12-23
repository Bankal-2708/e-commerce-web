import { Heart, HeartOff, ShoppingBag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Navbar from './navbar';
import { useWishlist } from '../../ContextAPI/WishlistContext/useWishlist';

export default function WishlistPage() {
  const navigate = useNavigate();
  const { items, ready, loadingIds, removeWishlistItem, moveToCart } = useWishlist();
  return <div className="min-h-screen bg-gray-50">
    <Navbar />
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">Saved for later</p><h1 className="mt-1 text-2xl font-bold text-gray-900">My Wishlist <span className="text-base font-medium text-gray-400">({items.length})</span></h1></div><button onClick={() => navigate('/shopList')} className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold hover:border-gray-400">Continue shopping</button></div>
      {!ready ? <div className="rounded-2xl bg-white p-10 text-center text-sm text-gray-500">Loading your wishlist…</div> : !items.length ? <section className="rounded-3xl border border-dashed border-gray-300 bg-white px-6 py-16 text-center"><HeartOff className="mx-auto mb-4 text-gray-300" size={42} /><h2 className="text-lg font-semibold text-gray-900">Your wishlist is empty</h2><p className="mt-2 text-sm text-gray-500">Tap the heart on products you want to save.</p><button onClick={() => navigate('/shopList')} className="mt-5 rounded-xl bg-black px-5 py-3 text-sm font-semibold text-white">Explore the shop</button></section> : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((entry) => {
          const id = entry.product?._id || entry.productId;
          const product = entry.product;
          const unavailable = entry.isUnavailable || !product || product.isActive === false || Number(product.stock) < 1;
          return <article key={id} className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
            {product ? <button onClick={() => navigate(`/product/${id}`)} className="block w-full text-left"><img src={product.images?.[0] || '/placeholder.png'} alt={product.name} className="aspect-[4/3] w-full object-cover" onError={(event) => { event.currentTarget.src = '/placeholder.png'; }} /></button> : <div className="flex aspect-[4/3] items-center justify-center bg-gray-100 text-sm text-gray-400">Product no longer available</div>}
            <div className="p-4"><div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold text-gray-900">{product?.name || 'Unavailable product'}</h2>{product && <p className="mt-1 font-semibold text-gray-800">₹{product.price}</p>}</div><button disabled={loadingIds.has(String(id))} onClick={() => removeWishlistItem(String(id))} aria-label="Remove from wishlist" className="rounded-full p-2 text-rose-600 hover:bg-rose-50 disabled:opacity-50"><Heart className="fill-current" size={19} /></button></div>
              {unavailable && <span className="mt-3 inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">Unavailable</span>}{entry.selectedSize && <p className="mt-2 text-xs text-gray-500">Size: {entry.selectedSize}</p>}
              <button disabled={unavailable || loadingIds.has(String(id))} onClick={() => moveToCart(entry)} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-black px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-500"><ShoppingBag size={16} /> Move to Cart</button>
            </div>
          </article>;
        })}
      </div>}
    </main>
  </div>;
}
