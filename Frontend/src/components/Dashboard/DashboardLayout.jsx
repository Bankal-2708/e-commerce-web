import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, BarChart3, Boxes, Heart, LayoutDashboard, LogOut, Menu,
  PackagePlus, Settings, Shirt, ShoppingCart, Sparkles, UserRound, Users, X,
} from 'lucide-react';
import { useAuth } from '../ContextAPI/AuthApi/authUse';
import AdminUsers from './AdminUsers';
import AdminSellers from './AdminSellers';

const customerLinks = [
  { label: 'Overview', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Wishlist', to: '/wishlist', icon: Heart },
  { label: 'AI Stylist', to: '/ai-stylist', icon: Sparkles },
  { label: 'Virtual Try-On', to: '/try-on', icon: Shirt },
  { label: 'Cart', to: '/cart', icon: ShoppingCart },
];
const sellerLinks = [
  { label: 'Overview', to: '/dashboard', icon: LayoutDashboard },
  { label: 'My Products', to: '/brand-portal', icon: Boxes },
  { label: 'Add Product', to: '/addProduct', icon: PackagePlus },
  { label: 'Low Stock', to: '/brand-portal', icon: BarChart3 },
];
const adminLinks = [
  { label: 'Overview', icon: LayoutDashboard },
  { label: 'Users', icon: Users },
  { label: 'Sellers', icon: UserRound },
  { label: 'All Products', icon: Boxes },
  { label: 'Settings', icon: Settings },
];

function DashboardLayout() {
  const { user, userRole, logout } = useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeAdminTab, setActiveAdminTab] = useState('Overview');
  const role = user?.role || user?.userRole || userRole || 'customer';
  const isSeller = role === 'seller';
  const isAdmin = role === 'admin';
  const name = user?.fullName?.trim() || 'there';
  const links = isSeller ? sellerLinks : customerLinks;
  const handleLogout = async () => { await logout(); navigate('/login'); };

  const sidebar = (
    <>
      <div className="flex items-center justify-between border-b border-gray-100 px-5 py-5">
        <div><p className="text-lg font-bold tracking-tight text-gray-950">ORYANTA</p><p className="mt-0.5 text-[11px] text-gray-500">Your style, our technology</p></div>
        <button onClick={() => setDrawerOpen(false)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 lg:hidden" aria-label="Close navigation"><X size={19} /></button>
      </div>
      <div className="px-4 pt-6">
        <p className="mb-3 px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-gray-400">Workspace</p>
        {isAdmin ? (
          <nav className="space-y-1" aria-label="Dashboard navigation">
            {adminLinks.map(({ label, icon: Icon }) => <button key={label} type="button" onClick={() => { setActiveAdminTab(label); setDrawerOpen(false); }} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${activeAdminTab === label ? 'bg-gray-950 text-white' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-950'}`}><Icon size={18} strokeWidth={1.8} />{label}</button>)}
          </nav>
        ) : (
          <nav className="space-y-1" aria-label="Dashboard navigation">
            {links.map(({ label, to, icon: Icon }, index) => <NavLink key={label} to={to} end={index === 0} onClick={() => setDrawerOpen(false)} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-gray-950 text-white' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-950'}`}><Icon size={18} strokeWidth={1.8} />{label}</NavLink>)}
          </nav>
        )}
      </div>
      <div className="mt-auto p-4">
        <Link to="/shopList" onClick={() => setDrawerOpen(false)} className="mb-3 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-950"><ArrowLeft size={18} strokeWidth={1.8} />Back to shopping</Link>
        <div className="flex items-center gap-3 border-t border-gray-100 px-2 pt-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 text-sm font-semibold text-gray-700">{name === 'there' ? 'O' : name.charAt(0).toUpperCase()}</div>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-gray-900">{name}</p><span className="mt-0.5 inline-flex rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-600">{role === 'admin' ? 'Admin' : role === 'seller' ? 'Seller' : 'Customer'}</span></div>
          <button onClick={handleLogout} aria-label="Log out" title="Log out" className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-600"><LogOut size={17} /></button>
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-gray-50 text-gray-950">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-gray-200 bg-white lg:flex">{sidebar}</aside>
      {drawerOpen && <button className="fixed inset-0 z-40 bg-gray-950/30 lg:hidden" aria-label="Close navigation overlay" onClick={() => setDrawerOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-gray-200 bg-white shadow-xl transition-transform lg:hidden ${drawerOpen ? 'translate-x-0' : '-translate-x-full'}`}>{sidebar}</aside>
      <div className="min-h-screen lg:pl-64">
        <header className="sticky top-0 z-20 flex h-[73px] items-center justify-between border-b border-gray-200 bg-white/95 px-4 backdrop-blur sm:px-8">
          <div className="flex items-center gap-3"><button onClick={() => setDrawerOpen(true)} aria-label="Open navigation" className="rounded-xl border border-gray-200 p-2.5 text-gray-700 hover:bg-gray-50 lg:hidden"><Menu size={19} /></button><div><p className="text-sm font-semibold text-gray-900">{isAdmin ? activeAdminTab : 'Dashboard'}</p><p className="hidden text-xs text-gray-500 sm:block">Your Oryanta workspace</p></div></div>
          <span className="rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-600">{role === 'admin' ? 'Admin' : role === 'seller' ? 'Seller' : 'Customer'}</span>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-10">
          {isAdmin && activeAdminTab === 'Users' ? <AdminUsers /> : isAdmin && activeAdminTab === 'Sellers' ? <AdminSellers /> : isAdmin && activeAdminTab !== 'Overview' ? <section className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-14 text-center"><h1 className="text-xl font-semibold text-gray-900">{activeAdminTab}</h1><p className="mt-2 text-sm text-gray-500">This admin workspace section is ready for the next step.</p></section> : <>
            <div className="mb-8"><p className="text-sm font-medium text-gray-500">{isAdmin ? 'Admin workspace' : isSeller ? 'Seller workspace' : 'Your personal space'}</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-gray-950 sm:text-3xl">Welcome back, {name}</h1><p className="mt-2 text-sm text-gray-500">Here's a quick look at your {isAdmin || isSeller ? 'store' : 'style'} activity.</p></div>
            <section aria-label="Dashboard overview" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((item) => <div key={item} className="min-h-44 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:min-h-52" />)}</section>
          </>}
        </main>
      </div>
    </div>
  );
}

export default DashboardLayout;

