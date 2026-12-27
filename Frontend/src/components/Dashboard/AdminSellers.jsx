import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, Archive, Ban, ChevronDown, ChevronUp,
  Eye, EyeOff, Image as ImageIcon, Package, Search, ShieldCheck,
  Store, Trash2, UnlockKeyhole, X,
} from 'lucide-react';

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const initialSummary = { totalSellers: 0, activeSellers: 0, blockedSellers: 0, totalProducts: 0, lowStockSellers: 0, emptySellers: 0 };
const formatMoney = (value) => money.format(Number(value) || 0);
const values = (input) => Array.isArray(input) ? input : [];

function getQualityIssues(product) {
  const issues = [];
  if (!values(product.images).length) issues.push({ label: 'Missing images', tone: 'amber' });
  if (!values(product.colors).length) issues.push({ label: 'Missing colors', tone: 'amber' });
  if (Number(product.discountPrice) > 0 && Number(product.discountPrice) >= Number(product.price)) issues.push({ label: 'Check discount price', tone: 'amber' });
  if (Number(product.stock) === 0) issues.push({ label: 'Out of stock', tone: 'red' });
  else if (Number(product.stock) > 0 && Number(product.stock) <= 5) issues.push({ label: 'Low stock', tone: 'orange' });
  return issues;
}

function AdminSellers() {
  const [sellers, setSellers] = useState([]);
  const [summary, setSummary] = useState(initialSummary);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [health, setHealth] = useState('all');
  const [expanded, setExpanded] = useState(() => new Set());
  const [busyProducts, setBusyProducts] = useState(() => new Set());
  const [toast, setToast] = useState(null);
  const [blockTarget, setBlockTarget] = useState(null);
  const [blockReason, setBlockReason] = useState('');
  const [hideActiveProducts, setHideActiveProducts] = useState(true);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [previewProduct, setPreviewProduct] = useState(null);
  const [previewImage, setPreviewImage] = useState(0);

  const notify = useCallback((type, message) => {
    setToast({ type, message });
    window.setTimeout(() => setToast(null), 4000);
  }, []);

  const loadSellers = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/admin/sellers', { credentials: 'include' });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || 'Could not load sellers');
      setSellers(data.sellers || []);
      setSummary(data.summary || initialSummary);
    } catch (requestError) {
      setError(requestError.message || 'Could not load sellers');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadSellers(); }, [loadSellers]);

  const filteredSellers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return sellers.flatMap((seller) => {
      const sellerMatch = !query || `${seller.name} ${seller.email}`.toLowerCase().includes(query);
      const matchingProducts = !query ? [] : values(seller.products).filter((product) => `${product.name || ''} ${product.category || ''}`.toLowerCase().includes(query));
      const productMatch = matchingProducts.length > 0;
      if (query && !sellerMatch && !productMatch) return [];
      if (status === 'active' && seller.isBlocked) return [];
      if (status === 'blocked' && !seller.isBlocked) return [];
      const stats = seller.stats || {};
      if (health === 'low' && !(stats.lowStockCount > 0)) return [];
      if (health === 'out' && !(stats.outOfStockCount > 0)) return [];
      if (health === 'empty' && !(stats.totalProducts === 0)) return [];
      if (health === 'inactive' && !(stats.inactiveProducts > 0)) return [];
      return [{ ...seller, shownProducts: query && productMatch ? matchingProducts : values(seller.products), matchingProductIds: new Set(matchingProducts.map((product) => String(product._id || product.id))), hasProductMatch: productMatch }];
    });
  }, [health, search, sellers, status]);

  useEffect(() => {
    const matchingIds = filteredSellers.filter((seller) => seller.hasProductMatch).map((seller) => String(seller._id || seller.id));
    if (matchingIds.length) setExpanded((current) => new Set([...current, ...matchingIds]));
  }, [filteredSellers]);

  const toggleExpanded = (id) => setExpanded((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const allExpanded = filteredSellers.length > 0 && filteredSellers.every((seller) => expanded.has(String(seller._id || seller.id)));
  const toggleAll = () => setExpanded(allExpanded ? new Set() : new Set(filteredSellers.map((seller) => String(seller._id || seller.id))));
  const resetFilters = () => { setSearch(''); setStatus('all'); setHealth('all'); };

  const openBlockModal = (seller) => {
    setBlockTarget(seller);
    setBlockReason('');
    setHideActiveProducts(true);
  };

  const updateSellerBlock = async (seller, isBlocked, reason = '', hideProducts = false) => {
    try {
      const response = await fetch(`/api/admin/sellers/${seller._id || seller.id}/block`, {
        method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isBlocked, blockedReason: reason, hideActiveProducts: hideProducts }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || 'Could not update seller');
      notify('success', isBlocked ? `Seller blocked${data.hiddenProductsCount ? `; ${data.hiddenProductsCount} products hidden` : ''}` : 'Seller unblocked');
      setBlockTarget(null);
      await loadSellers(true);
    } catch (requestError) { notify('error', requestError.message || 'Could not update seller'); }
  };

  const setProductBusy = (id, isBusy) => setBusyProducts((current) => {
    const next = new Set(current);
    if (isBusy) next.add(id); else next.delete(id);
    return next;
  });

  const toggleProduct = async (product) => {
    const id = String(product._id || product.id);
    const nextActive = !product.isActive;
    setProductBusy(id, true);
    setSellers((current) => current.map((seller) => ({ ...seller, products: values(seller.products).map((item) => String(item._id || item.id) === id ? { ...item, isActive: nextActive } : item) })));
    setPreviewProduct((current) => current && String(current._id || current.id) === id ? { ...current, isActive: nextActive } : current);
    try {
      const response = await fetch(`/api/admin/sellers/products/${id}/toggle-active`, {
        method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || 'Could not update product');
      notify('success', nextActive ? 'Product is visible in the shop' : 'Product hidden from the shop');
      await loadSellers(true);
      setPreviewProduct((current) => current && String(current._id || current.id) === id ? data.product : current);
    } catch (requestError) {
      notify('error', requestError.message || 'Could not update product');
      await loadSellers(true);
    } finally { setProductBusy(id, false); }
  };

  const deleteProduct = async () => {
    if (!pendingDelete) return;
    const id = String(pendingDelete._id || pendingDelete.id);
    setProductBusy(id, true);
    try {
      const response = await fetch(`/api/admin/sellers/products/${id}`, { method: 'DELETE', credentials: 'include' });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || 'Could not delete product');
      setSellers((current) => current.map((seller) => ({ ...seller, products: values(seller.products).filter((product) => String(product._id || product.id) !== id) })));
      if (String(previewProduct?._id || previewProduct?.id) === id) setPreviewProduct(null);
      setPendingDelete(null);
      notify('success', 'Product deleted');
      await loadSellers(true);
    } catch (requestError) { notify('error', requestError.message || 'Could not delete product'); }
    finally { setProductBusy(id, false); }
  };

  const metrics = [
    ['Total Sellers', summary.totalSellers, Store],
    ['Active vs. Blocked', `${summary.activeSellers} / ${summary.blockedSellers}`, ShieldCheck],
    ['Listed Products', summary.totalProducts, Package],
    ['Low / Out of Stock', summary.lowStockSellers, AlertTriangle],
    ['Empty Sellers', summary.emptySellers, Archive],
  ];

  return (
    <div>
      <div className="mb-6"><p className="text-sm font-medium text-gray-500">Seller accounts and catalog health</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-gray-950 sm:text-3xl">Sellers</h1><p className="mt-2 text-sm text-gray-500">Review seller access, inventory, and product visibility.</p></div>

      <section className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-5" aria-label="Seller summary">
        {metrics.map(([label, value, Icon]) => <article key={label} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm"><div className="flex items-center justify-between gap-2"><span className="text-xs font-medium text-gray-500">{label}</span><Icon size={16} className="text-gray-400" /></div><p className="mt-3 text-xl font-semibold tracking-tight text-gray-950">{value}</p></article>)}
      </section>

      <section className="mb-4 grid gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm lg:grid-cols-[minmax(220px,1fr)_155px_minmax(190px,240px)_auto]">
        <label className="relative"><Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search sellers or products" aria-label="Search sellers or products" className="w-full rounded-xl border border-gray-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-gray-400" /></label>
        <select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter seller status" className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm"><option value="all">All statuses</option><option value="active">Active</option><option value="blocked">Blocked</option></select>
        <select value={health} onChange={(event) => setHealth(event.target.value)} aria-label="Filter catalog health" className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm"><option value="all">All catalog health</option><option value="low">Has Low Stock (&lt;= 5)</option><option value="out">Out of Stock (0)</option><option value="empty">Has No Products</option><option value="inactive">Has Inactive/Hidden Products</option></select>
        <button type="button" onClick={toggleAll} disabled={!filteredSellers.length} className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-3 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40">{allExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}{allExpanded ? 'Collapse All' : 'Expand All'}</button>
      </section>

      {error && <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"><span>{error}</span><button type="button" onClick={() => loadSellers()} className="rounded-lg border border-red-200 bg-white px-3 py-1.5 font-semibold hover:bg-red-100">Retry</button></div>}

      {loading ? <div className="space-y-3" aria-label="Loading sellers">{[0, 1, 2].map((item) => <div key={item} className="h-24 animate-pulse rounded-2xl border border-gray-200 bg-white" />)}</div> : filteredSellers.length === 0 ? <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-5 py-14 text-center"><Store size={30} className="mx-auto text-gray-300" /><h2 className="mt-3 font-semibold text-gray-900">No sellers found</h2><p className="mt-1 text-sm text-gray-500">Try changing your search or catalog filters.</p><button type="button" onClick={resetFilters} className="mt-4 rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50">Reset Filters</button></div> : <div className="space-y-3">
        {filteredSellers.map((seller) => {
          const id = String(seller._id || seller.id);
          const stats = seller.stats || {};
          const isExpanded = expanded.has(id);
          return <article key={id} className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <button type="button" onClick={() => toggleExpanded(id)} aria-expanded={isExpanded} className="grid min-w-0 flex-1 grid-cols-[minmax(150px,1fr)_auto] items-center gap-x-4 gap-y-2 text-left sm:grid-cols-[minmax(200px,1.6fr)_repeat(4,minmax(80px,auto))_auto]">
                <span className="min-w-0"><span className="block truncate font-semibold text-gray-950">{seller.name}</span><span className="mt-0.5 block truncate text-xs text-gray-500">{seller.email}</span></span>
                <span className={`w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${seller.isBlocked ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>{seller.isBlocked ? 'Blocked' : 'Active'}</span>
                <span className="hidden text-xs text-gray-600 sm:block"><strong className="text-gray-900">{stats.totalProducts || 0}</strong> products</span>
                <span className="hidden text-xs text-gray-600 sm:block"><strong className="text-gray-900">{stats.activeProducts || 0}</strong> active / {stats.inactiveProducts || 0} hidden</span>
                <span className="hidden text-xs text-gray-600 sm:block">Low stock <strong className={stats.lowStockCount ? 'text-amber-700' : 'text-gray-900'}>{stats.lowStockCount || 0}</strong></span>
                <span className="hidden text-right text-xs font-semibold text-gray-800 sm:block">{formatMoney(stats.inventoryValue)}</span>
                <span className="justify-self-end text-gray-500">{isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}</span>
              </button>
              <button type="button" onClick={() => seller.isBlocked ? updateSellerBlock(seller, false) : openBlockModal(seller)} className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${seller.isBlocked ? 'border-emerald-200 text-emerald-700 hover:bg-emerald-50' : 'border-red-200 text-red-700 hover:bg-red-50'}`}>{seller.isBlocked ? <UnlockKeyhole size={14} /> : <Ban size={14} />}{seller.isBlocked ? 'Unblock' : 'Block'}</button>
            </div>
            {isExpanded && <div className="border-t border-gray-100 bg-gray-50/60 p-3 sm:p-4">
              {seller.hasProductMatch && <p className="mb-3 flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs font-medium text-blue-800"><Search size={14} />Showing catalog matches for “{search.trim()}”.</p>}
              {seller.shownProducts.length === 0 ? <div className="rounded-xl border border-dashed border-gray-200 bg-white px-4 py-10 text-center"><Package className="mx-auto text-gray-300" size={26} /><p className="mt-2 text-sm font-medium text-gray-700">No products listed yet</p></div> : <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead className="bg-gray-50 font-semibold uppercase tracking-wide text-gray-500"><tr><th className="px-4 py-3">Product</th><th className="px-3 py-3">Category</th><th className="px-3 py-3">Price</th><th className="px-3 py-3">Stock</th><th className="px-3 py-3">Sizes / Colors</th><th className="px-3 py-3">Quality</th><th className="px-4 py-3 text-right">Actions</th></tr></thead>
                  <tbody className="divide-y divide-gray-100">{seller.shownProducts.map((product) => {
                    const productId = String(product._id || product.id);
                    const issues = getQualityIssues(product);
                    const matching = seller.matchingProductIds.has(productId);
                    const busy = busyProducts.has(productId);
                    return <tr key={productId} className={matching ? 'bg-blue-50/60' : ''}>
                      <td className="px-4 py-3"><button type="button" onClick={() => { setPreviewProduct(product); setPreviewImage(0); }} className="flex max-w-[240px] items-center gap-3 text-left"><span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100">{product.images?.[0] ? <img src={product.images[0]} alt="" className="h-full w-full object-cover" /> : <ImageIcon size={17} className="text-gray-400" />}</span><span className="min-w-0"><span className="block truncate font-semibold text-gray-900 hover:underline">{product.name || 'Unnamed product'}</span><span className="mt-0.5 block text-[10px] text-gray-400">{product.isActive ? 'Visible' : 'Hidden'}</span></span></button></td>
                      <td className="px-3 py-3 text-gray-600">{product.category || '—'}</td>
                      <td className="whitespace-nowrap px-3 py-3"><span className="font-semibold text-gray-900">{formatMoney(product.discountPrice || product.price)}</span>{product.discountPrice > 0 && <span className="ml-1 text-[10px] text-gray-400 line-through">{formatMoney(product.price)}</span>}</td>
                      <td className={`px-3 py-3 font-semibold ${product.stock === 0 ? 'text-red-700' : product.stock <= 5 ? 'text-amber-700' : 'text-gray-700'}`}>{product.stock ?? 0}</td>
                      <td className="max-w-[150px] px-3 py-3 text-gray-600"><span className="block truncate">{values(product.sizes).join(', ') || '—'}</span><span className="block truncate text-gray-400">{values(product.colors).join(', ') || '—'}</span></td>
                      <td className="max-w-[210px] px-3 py-3"><div className="flex flex-wrap gap-1">{issues.length ? issues.map((issue) => <span key={issue.label} className={`rounded-full px-2 py-1 text-[10px] font-semibold ${issue.tone === 'red' ? 'bg-red-50 text-red-700' : issue.tone === 'orange' ? 'bg-orange-50 text-orange-700' : 'bg-amber-50 text-amber-800'}`}>{issue.label}</span>) : <span className="text-gray-400">No issues</span>}</div></td>
                      <td className="px-4 py-3"><div className="flex justify-end gap-1.5"><button type="button" onClick={() => toggleProduct(product)} disabled={busy} aria-label={product.isActive ? 'Hide product' : 'Show product'} title={product.isActive ? 'Hide product' : 'Show product'} className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:bg-gray-50 disabled:opacity-50">{product.isActive ? <EyeOff size={14} /> : <Eye size={14} />}</button><button type="button" onClick={() => setPendingDelete(product)} aria-label="Delete product" title="Delete product" className="rounded-lg border border-gray-200 p-2 text-red-600 hover:bg-red-50"><Trash2 size={14} /></button></div></td>
                    </tr>;
                  })}</tbody>
                </table>
              </div>}
            </div>}
          </article>;
        })}
      </div>}

      {blockTarget && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-gray-950/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setBlockTarget(null); }}><section role="dialog" aria-modal="true" aria-labelledby="block-seller-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-start justify-between"><div><p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Seller moderation</p><h2 id="block-seller-title" className="mt-1 text-xl font-semibold text-gray-950">Block {blockTarget.name}?</h2></div><button type="button" onClick={() => setBlockTarget(null)} aria-label="Close" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"><X size={18} /></button></div><label className="mt-5 flex items-start gap-3 rounded-xl border border-gray-200 p-3 text-sm text-gray-700"><input type="checkbox" checked={hideActiveProducts} onChange={(event) => setHideActiveProducts(event.target.checked)} className="mt-0.5 accent-gray-950" /><span><strong className="font-semibold">Also hide all active products from /shopList</strong><span className="mt-1 block text-xs text-gray-500">This makes the seller's active catalog invisible to shoppers.</span></span></label><label className="mt-4 block text-sm font-medium text-gray-700">Reason <span className="font-normal text-gray-400">(optional)</span><textarea rows="3" value={blockReason} onChange={(event) => setBlockReason(event.target.value)} className="mt-1.5 w-full resize-y rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm outline-none focus:border-gray-400" placeholder="Add a note for this block" /></label><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setBlockTarget(null)} className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700">Cancel</button><button type="button" onClick={() => updateSellerBlock(blockTarget, true, blockReason, hideActiveProducts)} className="rounded-xl bg-red-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-800">Block seller</button></div></section></div>}

      {pendingDelete && <div className="fixed inset-0 z-[75] flex items-center justify-center bg-gray-950/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPendingDelete(null); }}><section role="dialog" aria-modal="true" aria-labelledby="delete-product-title" className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl"><div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-red-50 text-red-700"><Trash2 size={18} /></div><h2 id="delete-product-title" className="text-lg font-semibold">Delete this product?</h2><p className="mt-2 text-sm text-gray-600">“{pendingDelete.name}” will be permanently removed from the catalog.</p><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setPendingDelete(null)} className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700">Cancel</button><button type="button" onClick={deleteProduct} className="rounded-xl bg-red-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-800">Delete product</button></div></section></div>}

      {previewProduct && <div className="fixed inset-0 z-[65] flex justify-end bg-gray-950/40" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPreviewProduct(null); }}><aside role="dialog" aria-modal="true" aria-labelledby="product-preview-title" className="flex h-full w-full max-w-xl flex-col overflow-y-auto bg-white shadow-2xl"><div className="flex items-center justify-between border-b border-gray-100 px-5 py-4"><div><p className="text-xs font-semibold uppercase tracking-wide text-gray-400">Catalog preview</p><h2 id="product-preview-title" className="mt-0.5 font-semibold text-gray-950">Product details</h2></div><button type="button" onClick={() => setPreviewProduct(null)} aria-label="Close preview" className="rounded-xl border border-gray-200 p-2 text-gray-600 hover:bg-gray-50"><X size={18} /></button></div><div className="space-y-5 p-5 sm:p-6"><div className="overflow-hidden rounded-2xl bg-gray-100">{previewProduct.images?.length ? <img src={previewProduct.images[previewImage] || previewProduct.images[0]} alt={previewProduct.name} className="aspect-[4/3] w-full object-cover" /> : <div className="flex aspect-[4/3] items-center justify-center text-gray-400"><ImageIcon size={36} /></div>}</div>{previewProduct.images?.length > 1 && <div className="flex gap-2 overflow-x-auto">{previewProduct.images.map((image, index) => <button key={`${image}-${index}`} type="button" onClick={() => setPreviewImage(index)} className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 ${previewImage === index ? 'border-gray-950' : 'border-transparent'}`}><img src={image} alt={`Product image ${index + 1}`} className="h-full w-full object-cover" /></button>)}</div>}<div><div className="flex items-start justify-between gap-3"><div><h3 className="text-xl font-semibold text-gray-950">{previewProduct.name}</h3><p className="mt-1 text-sm text-gray-500">{previewProduct.category} · Seller: {sellers.find((seller) => values(seller.products).some((product) => String(product._id || product.id) === String(previewProduct._id || previewProduct.id)))?.name || 'Seller'}</p></div><span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${previewProduct.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'}`}>{previewProduct.isActive ? 'Visible' : 'Hidden'}</span></div><p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-gray-600">{previewProduct.description || 'No description provided.'}</p></div><div className="grid grid-cols-2 gap-3">{[['Price', formatMoney(previewProduct.price)], ['Discount price', Number(previewProduct.discountPrice) > 0 ? formatMoney(previewProduct.discountPrice) : '—'], ['Stock', previewProduct.stock ?? 0], ['Category', previewProduct.category || '—']].map(([label, value]) => <div key={label} className="rounded-xl border border-gray-200 p-3"><p className="text-xs text-gray-500">{label}</p><p className="mt-1 text-sm font-semibold text-gray-900">{value}</p></div>)}</div><div><p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Sizes</p><div className="mt-2 flex flex-wrap gap-1.5">{values(previewProduct.sizes).length ? values(previewProduct.sizes).map((size) => <span key={size} className="rounded-lg bg-gray-100 px-2.5 py-1 text-xs text-gray-700">{size}</span>) : <span className="text-sm text-gray-400">No sizes</span>}</div></div><div><p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Colors</p><div className="mt-2 flex flex-wrap gap-1.5">{values(previewProduct.colors).length ? values(previewProduct.colors).map((color) => <span key={String(color)} className="rounded-lg bg-gray-100 px-2.5 py-1 text-xs text-gray-700">{typeof color === 'string' ? color : color?.name || color?.label || 'Color'}</span>) : <span className="text-sm text-gray-400">No colors</span>}</div></div><div><p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Tags</p><div className="mt-2 flex flex-wrap gap-1.5">{values(previewProduct.tags).length ? previewProduct.tags.map((tag) => <span key={tag} className="rounded-lg border border-gray-200 px-2.5 py-1 text-xs text-gray-600">{tag}</span>) : <span className="text-sm text-gray-400">No tags</span>}</div></div></div><div className="sticky bottom-0 mt-auto flex gap-2 border-t border-gray-100 bg-white p-4"><button type="button" onClick={() => toggleProduct(previewProduct)} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50">{previewProduct.isActive ? <><EyeOff size={16} />Hide product</> : <><Eye size={16} />Show product</>}</button><button type="button" onClick={() => setPendingDelete(previewProduct)} className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50"><Trash2 size={16} />Delete</button></div></aside></div>}

      {toast && <div role="status" className={`fixed bottom-5 right-5 z-[90] max-w-sm rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg ${toast.type === 'error' ? 'bg-red-700' : 'bg-gray-950'}`}>{toast.message}</div>}
    </div>
  );
}

export default AdminSellers;


