import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  User, Mail, Shield, LogOut, ArrowLeft, 
  Package, Clock, KeyRound, ChevronRight, Camera, X 
} from 'lucide-react';
import { useAuth } from '../../ContextAPI/AuthApi/authUse';

function ProfileSet() {
  const navigate = useNavigate();
  const { user, userRole, logout } = useAuth();
  
  // State for password reset modal
  const [showResetModal, setShowResetModal] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/authscreen');
  };

  // Placeholder for avatar upload logic (Backend needed)
  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      console.log("Selected image for upload:", file);
      // Yahan Cloudinary upload ka logic aayega
      alert("Image upload feature coming soon!");
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center p-4 sm:p-6 pb-20">
      <div className="w-full max-w-md">

        {/* Top Navigation */}
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={() => navigate('/home')}
            className="p-2 rounded-xl bg-white border border-gray-200 hover:bg-gray-100 transition cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5 text-gray-700" />
          </button>
          <h1 className="text-xl font-bold text-gray-900">My Account</h1>
          <div className="w-9" /> {/* Spacer for alignment */}
        </div>

        {/* Profile Card */}
        <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm mb-6 flex flex-col items-center text-center relative">
          
          {/* Avatar Section */}
          <div className="relative mb-4">
            <div className="w-24 h-24 rounded-full bg-gray-900 text-white flex items-center justify-center text-3xl font-bold shadow-md overflow-hidden border-4 border-white">
              {user?.avatar ? (
                <img src={user.avatar} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                user?.fullName ? user.fullName.charAt(0).toUpperCase() : 'U'
              )}
            </div>
            {/* Camera Icon for Upload */}
            <label className="absolute bottom-0 right-0 bg-white p-2 rounded-full shadow-md border border-gray-100 cursor-pointer hover:bg-gray-50 transition">
              <Camera className="w-4 h-4 text-gray-700" />
              <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
            </label>
          </div>

          <h2 className="text-xl font-bold text-gray-900">
            {user?.fullName || 'Oryanta User'}
          </h2>
          <p className="text-sm text-gray-500 mt-0.5">
            {user?.email || 'No email registered'}
          </p>
          <span className="inline-block mt-3 px-3 py-1 bg-gray-100 text-gray-700 text-xs font-semibold rounded-full uppercase tracking-wider">
            {userRole || user?.userRole || 'Customer'}
          </span>
        </div>

        {/* Recent Orders Section (Dummy UI for now) */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm mb-6 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <Package className="w-5 h-5 text-gray-700" />
              <h3 className="font-bold text-gray-900">Recent Orders</h3>
            </div>
            <button onClick={() => alert("Order History page coming soon!")} className="text-xs text-gray-500 font-semibold hover:text-black flex items-center">
              View All <ChevronRight className="w-4 h-4 ml-0.5" />
            </button>
          </div>
          
          {/* Dummy Order Item */}
          <div className="p-5 flex items-center gap-4 hover:bg-gray-50 transition cursor-pointer">
            <div className="w-16 h-16 bg-gray-100 rounded-xl flex items-center justify-center shrink-0">
               <Package className="w-6 h-6 text-gray-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-900 truncate">Order #ORD-2026-1234</p>
              <p className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                <Clock className="w-3 h-3" /> Processing
              </p>
            </div>
            <p className="text-sm font-bold text-gray-900">₹1,499</p>
          </div>
          
          <div className="p-5 flex items-center gap-4 hover:bg-gray-50 transition cursor-pointer border-t border-gray-100">
            <div className="w-16 h-16 bg-gray-100 rounded-xl flex items-center justify-center shrink-0">
               <Package className="w-6 h-6 text-gray-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-900 truncate">Order #ORD-2026-1122</p>
              <p className="text-xs text-green-600 font-medium mt-1 flex items-center gap-1">
                <Clock className="w-3 h-3" /> Delivered
              </p>
            </div>
            <p className="text-sm font-bold text-gray-900">₹2,999</p>
          </div>
        </div>

        {/* Settings List */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm divide-y divide-gray-100 mb-6">
          <div className="flex items-center px-5 py-4">
            <User className="w-5 h-5 text-gray-400 mr-3 shrink-0" />
            <div className="text-left flex-1">
              <p className="text-xs text-gray-400 font-medium">Full Name</p>
              <p className="text-sm font-semibold text-gray-800">
                {user?.fullName || 'Not provided'}
              </p>
            </div>
          </div>

          <div className="flex items-center px-5 py-4">
            <Mail className="w-5 h-5 text-gray-400 mr-3 shrink-0" />
            <div className="text-left flex-1">
              <p className="text-xs text-gray-400 font-medium">Email Address</p>
              <p className="text-sm font-semibold text-gray-800">
                {user?.email || 'Not provided'}
              </p>
            </div>
          </div>

          <div className="flex items-center px-5 py-4">
            <Shield className="w-5 h-5 text-gray-400 mr-3 shrink-0" />
            <div className="text-left flex-1">
              <p className="text-xs text-gray-400 font-medium">Account Role</p>
              <p className="text-sm font-semibold text-gray-800 capitalize">
                {userRole || user?.userRole || 'customer'}
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-3">
          <button
            onClick={() => setShowResetModal(true)}
            className="w-full bg-white border border-gray-200 hover:bg-gray-50 text-gray-800 font-semibold py-3.5 rounded-2xl transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <KeyRound className="w-4 h-4" />
            <span>Reset Password</span>
          </button>

          <button
            onClick={handleLogout}
            className="w-full bg-red-50 hover:bg-red-100 text-red-600 font-semibold py-3.5 rounded-2xl transition flex items-center justify-center gap-2 cursor-pointer border border-red-100"
          >
            <LogOut className="w-4 h-4" />
            <span>Log Out</span>
          </button>
        </div>

      </div>

      {/* Reset Password Modal (Simple UI Flow) */}
      {showResetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl w-full max-w-sm p-6 shadow-2xl relative">
            <button 
              onClick={() => setShowResetModal(false)}
              className="absolute top-4 right-4 p-1 rounded-full hover:bg-gray-100 text-gray-500"
            >
              <X className="w-5 h-5" />
            </button>
            
            <div className="text-center mb-6">
              <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <KeyRound className="w-6 h-6 text-gray-800" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">Change Password</h3>
              <p className="text-sm text-gray-500 mt-1">
                We'll send a reset code to <br/> <b>{user?.email}</b>
              </p>
            </div>

            <button 
              onClick={() => {
                setShowResetModal(false);
                // Log out the user and send them to the Forgot Password flow
                logout();
                navigate('/authscreen', { state: { showForgot: true } }); 
              }}
              className="w-full bg-black hover:bg-gray-800 text-white py-3 rounded-xl font-semibold transition"
            >
              Send Reset Code
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default ProfileSet;