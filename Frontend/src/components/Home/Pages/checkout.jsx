import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, MapPin, User, Phone, Home as HomeIcon,
  Truck, ShieldCheck, Package, Loader2, Copy, Check, CreditCard
} from 'lucide-react';
import { useCart } from '../../ContextAPI/CartContext/useCart';

const API = '/api';
const initialAddress = { fullName: '', phone: '', address: '', city: '', state: '', pincode: '' };

function Checkout() {
  const navigate = useNavigate();
  const { cart, totalItems, totalPrice, clearCart } = useCart();

  const [address, setAddress] = useState(initialAddress);
  const [paymentMethod, setPaymentMethod] = useState('cod'); // 'cod' ya 'online'
  const [utr, setUtr] = useState('');
  const [errors, setErrors] = useState({});
  const [placing, setPlacing] = useState(false);
  const [apiError, setApiError] = useState('');
  const [copied, setCopied] = useState(false);

  // Cart me se seller ki UPI ID nikalna (agar available ho)
  const sellerUpiId = useMemo(() => {
    const itemWithUpi = cart.find(item => item.seller?.upiId);
    return itemWithUpi ? itemWithUpi.seller.upiId : null;
  }, [cart]);

  const upiAvailable = !!sellerUpiId;

  // Agar UPI available nahi hai, toh force COD
  useEffect(() => {
    if (!upiAvailable && paymentMethod === 'online') setPaymentMethod('cod');
  }, [upiAvailable, paymentMethod]);

  if (cart.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl p-10 text-center border border-gray-100 max-w-md w-full">
          <Package className="w-14 h-14 mx-auto text-gray-300 mb-4" />
          <h2 className="font-bold text-xl text-gray-900">Your cart is empty</h2>
          <button onClick={() => navigate('/shopList')} className="mt-6 w-full bg-black text-white py-3 rounded-xl font-semibold">Go Shopping</button>
        </div>
      </div>
    );
  }

  const deliveryCharge = totalPrice > 500 ? 0 : 60;
  const grandTotal = totalPrice + deliveryCharge;

  const setField = (key, value) => {
    setAddress((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: '' }));
  };

  const validate = () => {
    const e = {};
    if (!address.fullName.trim()) e.fullName = 'Required';
    if (!address.phone.trim()) e.phone = 'Required';
    else if (!/^\d{10}$/.test(address.phone.trim())) e.phone = '10 digit number daalein';
    if (!address.address.trim()) e.address = 'Required';
    if (!address.city.trim()) e.city = 'Required';
    if (!address.state.trim()) e.state = 'Required';
    if (!address.pincode.trim()) e.pincode = 'Required';
    else if (!/^\d{6}$/.test(address.pincode.trim())) e.pincode = '6 digit pincode';
    
    // Online payment select kiya hai toh UTR zaroori hai
    if (paymentMethod === 'online' && !utr.trim()) {
      e.utr = 'Payment karne ke baad 12-digit UTR / Transaction ID daalna zaroori hai';
    }
    
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handlePlaceOrder = async () => {
    setApiError('');
    if (!validate()) return;

    setPlacing(true);
    try {
      const payload = {
        items: cart.map((item) => ({
          product: item._id,
          name: item.name,
          quantity: item.quantity,
          size: item.selectedSize || '',
        })),
        shippingAddress: address,
        // Backend me enum abhi 'qr' aur 'cod' hai, isliye 'online' ko 'qr' bhej rahe hain
        paymentMethod: paymentMethod === 'online' ? 'qr' : 'cod',
        utrReference: paymentMethod === 'online' ? utr.trim() : '',
      };

      const res = await fetch(`${API}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok || !data.success) throw new Error(data.message || 'Order place nahi ho paya');

      clearCart();
      navigate(`/order-success/${data.order._id}`);
    } catch (err) {
      setApiError(err.message);
    } finally {
      setPlacing(false);
    }
  };

  // UPI App Open karne ka function (GPay, PhonePe, Paytm)
  const handlePayOnline = () => {
    if (!upiAvailable) return;
    
    // NPCI Standard UPI Deep Link Format
    // pa = Payee Address, pn = Payee Name, am = Amount, cu = Currency, tn = Transaction Note
    const upiUrl = `upi://pay?pa=${sellerUpiId}&pn=OryantaSeller&am=${grandTotal}&cu=INR&tn=Oryanta_Order_${Date.now()}`;
    
    // Mobile me app khul jayega, Desktop pe error de sakta hai agar UPI app nahi hai
    window.location.href = upiUrl;
  };

  const copyUtr = async () => {
    if (!utr) return;
    try {
      await navigator.clipboard.writeText(utr);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="p-2 rounded-xl hover:bg-gray-100 transition cursor-pointer">
            <ArrowLeft className="w-5 h-5 text-gray-700" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-gray-900 leading-tight">Checkout</h1>
            <p className="text-xs text-gray-500">{totalItems} {totalItems === 1 ? 'item' : 'items'}</p>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Side - Address & Payment */}
        <div className="lg:col-span-2 space-y-5">
          
          {/* Shipping Address */}
          <div className="bg-white rounded-2xl border border-gray-100 p-5">
            <div className="flex items-center gap-2 mb-4">
              <MapPin className="w-5 h-5 text-gray-700" />
              <h2 className="font-bold text-gray-900">Shipping Address</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <InputField icon={User} placeholder="Full name" value={address.fullName} onChange={(v) => setField('fullName', v)} error={errors.fullName} />
              <InputField icon={Phone} placeholder="Phone (10 digits)" value={address.phone} onChange={(v) => setField('phone', v.replace(/\D/g, '').slice(0, 10))} error={errors.phone} inputMode="numeric" />
              <div className="sm:col-span-2">
                <InputField icon={HomeIcon} placeholder="House no., street, area" value={address.address} onChange={(v) => setField('address', v)} error={errors.address} />
              </div>
              <InputField placeholder="City" value={address.city} onChange={(v) => setField('city', v)} error={errors.city} />
              <InputField placeholder="State" value={address.state} onChange={(v) => setField('state', v)} error={errors.state} />
              <InputField placeholder="Pincode (6 digits)" value={address.pincode} onChange={(v) => setField('pincode', v.replace(/\D/g, '').slice(0, 6))} error={errors.pincode} inputMode="numeric" />
            </div>
          </div>

          {/* Payment Method */}
          <div className="bg-white rounded-2xl border border-gray-100 p-5">
            <h2 className="font-bold text-gray-900 mb-4">Payment Method</h2>

            {/* ONLINE PAYMENT OPTION */}
            <button
              type="button"
              onClick={() => upiAvailable && setPaymentMethod('online')}
              disabled={!upiAvailable}
              className={`w-full text-left rounded-2xl border-2 p-4 mb-3 transition ${
                !upiAvailable ? 'border-gray-100 bg-gray-50 cursor-not-allowed opacity-60'
                : paymentMethod === 'online' ? 'border-black bg-gray-50'
                : 'border-gray-200 hover:border-gray-300 cursor-pointer'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white border flex items-center justify-center shrink-0">
                  <CreditCard className="w-5 h-5 text-gray-800" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-gray-900 text-sm">Pay Online (UPI)</p>
                  <p className="text-xs text-gray-500">
                    {upiAvailable ? 'GPay, PhonePe, Paytm open hoga' : 'Seller ne UPI ID add nahi ki hai'}
                  </p>
                </div>
                <div className={`w-5 h-5 rounded-full border-2 shrink-0 ${paymentMethod === 'online' ? 'border-black bg-black' : 'border-gray-300'}`}>
                  {paymentMethod === 'online' && <div className="w-full h-full rounded-full bg-white scale-50" />}
                </div>
              </div>
            </button>

            {/* ONLINE PANEL (Button & UTR Input) */}
            {paymentMethod === 'online' && upiAvailable && (
              <div className="rounded-2xl border border-gray-200 p-4 mb-3 bg-white">
                <button
                  onClick={handlePayOnline}
                  className="w-full bg-[#00B9F1] text-white font-bold py-3 rounded-xl mb-4 hover:bg-[#00a3d6] transition shadow-sm"
                >
                  Pay ₹{grandTotal} via UPI App
                </button>
                <p className="text-xs text-gray-500 mb-2">
                  Payment app me pay karne ke baad 12-digit UTR (Transaction ID) yahan daalein:
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. 412345678901"
                    value={utr}
                    onChange={(e) => {
                      setUtr(e.target.value);
                      if (errors.utr) setErrors((p) => ({ ...p, utr: '' }));
                    }}
                    className={`flex-1 px-3 py-2.5 text-sm border rounded-xl outline-none ${
                      errors.utr ? 'border-red-400 focus:border-red-500' : 'border-gray-200 focus:border-black'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={copyUtr}
                    disabled={!utr}
                    className="px-3 rounded-xl border border-gray-200 hover:bg-gray-50 disabled:opacity-40 transition"
                    title="Copy UTR"
                  >
                    {copied ? <Check size={16} className="text-green-600" /> : <Copy size={16} className="text-gray-600" />}
                  </button>
                </div>
                {errors.utr && <p className="text-xs text-red-500 mt-1">{errors.utr}</p>}
              </div>
            )}

            {/* COD OPTION */}
            <button
              type="button"
              onClick={() => setPaymentMethod('cod')}
              className={`w-full text-left rounded-2xl border-2 p-4 transition ${
                paymentMethod === 'cod' ? 'border-black bg-gray-50' : 'border-gray-200 hover:border-gray-300 cursor-pointer'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white border flex items-center justify-center shrink-0">
                  <Truck className="w-5 h-5 text-gray-800" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-gray-900 text-sm">Cash on Delivery</p>
                  <p className="text-xs text-gray-500">Pay when the order arrives</p>
                </div>
                <div className={`w-5 h-5 rounded-full border-2 shrink-0 ${paymentMethod === 'cod' ? 'border-black bg-black' : 'border-gray-300'}`}>
                  {paymentMethod === 'cod' && <div className="w-full h-full rounded-full bg-white scale-50" />}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-2 mt-4 text-xs text-gray-500">
              <ShieldCheck size={14} className="text-green-600 shrink-0" />
              <span>All payments are secure and manually verified</span>
            </div>
          </div>

          {apiError && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">
              {apiError}
            </div>
          )}
        </div>

        {/* Right Side - Order Summary */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-2xl border border-gray-100 p-5 lg:sticky lg:top-20">
            <h2 className="font-bold text-gray-900 mb-4">Order Summary</h2>
            
            <div className="space-y-3 max-h-64 overflow-y-auto mb-4 pr-1">
              {cart.map((item) => (
                <div key={`${item._id}-${item.selectedSize || ''}`} className="flex gap-3">
                  <img 
                    src={item.images?.[0] || '/placeholder.png'} 
                    alt={item.name} 
                    className="w-14 h-14 rounded-lg object-cover bg-gray-100 shrink-0" 
                    onError={(e) => (e.target.src = '/placeholder.png')} 
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{item.name}</p>
                    <p className="text-xs text-gray-500">Qty {item.quantity}{item.selectedSize ? ` • ${item.selectedSize}` : ''}</p>
                  </div>
                  <p className="text-sm font-semibold text-gray-900 shrink-0">₹{item.price * item.quantity}</p>
                </div>
              ))}
            </div>

            <div className="border-t border-gray-100 pt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Subtotal</span>
                <span className="font-medium text-gray-900">₹{totalPrice}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Delivery</span>
                <span className="font-medium">
                  {deliveryCharge === 0 ? <span className="text-green-600">FREE</span> : <span className="text-gray-900">₹{deliveryCharge}</span>}
                </span>
              </div>
            </div>

            <div className="border-t border-gray-100 mt-4 pt-4 flex justify-between items-center">
              <span className="font-bold text-gray-900">Total</span>
              <span className="font-bold text-xl text-gray-900">₹{grandTotal}</span>
            </div>

            <button
              onClick={handlePlaceOrder}
              disabled={placing}
              className="mt-5 w-full bg-black text-white py-3.5 rounded-xl font-semibold hover:bg-gray-800 disabled:bg-gray-400 transition cursor-pointer flex items-center justify-center gap-2"
            >
              {placing ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Placing order...</>
              ) : (
                <>Place Order • ₹{grandTotal}</>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Reusable Input Component
function InputField({ icon: Icon, placeholder, value, onChange, error, inputMode }) {
  return (
    <div>
      <div className={`flex items-center gap-2 border rounded-xl px-3 py-2.5 bg-white ${error ? 'border-red-400' : 'border-gray-200 focus-within:border-black'}`}>
        {Icon && <Icon className="w-4 h-4 text-gray-400 shrink-0" />}
        <input 
          type="text" 
          inputMode={inputMode} 
          placeholder={placeholder} 
          value={value} 
          onChange={(e) => onChange(e.target.value)} 
          className="flex-1 text-sm outline-none bg-transparent placeholder-gray-400" 
        />
      </div>
      {error && <p className="text-xs text-red-500 mt-1 ml-1">{error}</p>}
    </div>
  );
}

export default Checkout;