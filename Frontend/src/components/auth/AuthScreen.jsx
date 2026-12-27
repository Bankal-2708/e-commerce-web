import React, { useState } from 'react';
import { User, Mail, Lock, Eye, EyeOff, Store, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import logoImg from '../../assets/images/logo.jpeg';
import { useAuth } from '../ContextAPI/AuthApi/authUse';

function AuthScreen() {
  const { setUserRole, login, loading, error, setError } = useAuth();
  const navigate = useNavigate();

  // Modes: 'login', 'signup', or 'forgot'
  const [activeTab, setActiveTab] = useState('login');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');
  
  // OTP states for both Signup and Forgot Password
  const [signupStep, setSignupStep] = useState('details');
  const [forgotStep, setForgotStep] = useState('request'); // 'request' or 'reset'
  const [otp, setOtp] = useState('');
  const [localLoading, setLocalLoading] = useState(false);

  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  
  const [signupForm, setSignupForm] = useState({
    fullName: '',
    email: '',
    password: '',
    userRole: 'customer',
  });

  // Forgot password form
  const [forgotForm, setForgotForm] = useState({
    email: '',
    newPassword: '',
  });

  const isLogin = activeTab === 'login';
  const isSignup = activeTab === 'signup';
  const isForgot = activeTab === 'forgot';

  // Reset everything when switching tabs
  const handleTabSwitch = (tab) => {
    setActiveTab(tab);
    setFormError('');
    setSignupStep('details');
    setForgotStep('request');
    setOtp('');
    if (setError) setError(null);
  };

  const togglePasswordVisibility = () => setShowPassword((prev) => !prev);

  // Generic input handlers
  const handleLoginChange = (e) => setLoginForm({ ...loginForm, [e.target.name]: e.target.value });
  const handleSignupChange = (e) => setSignupForm({ ...signupForm, [e.target.name]: e.target.value });
  const handleForgotChange = (e) => setForgotForm({ ...forgotForm, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    // ================= LOGIN =================
    if (isLogin) {
      if (!loginForm.email || !loginForm.password) {
        setFormError('Please enter both email and password.');
        return;
      }
      
      const res = await login(loginForm.email, loginForm.password);
      if (res.success) {
        if (res.user?.role === 'admin') navigate('/dashboard', { replace: true });
        else navigate('/home');
      } else {
        setFormError(res.error || 'Login failed. Please check your credentials.');
      }
    } 
    
    // ================= SIGNUP =================
    else if (isSignup) {
      if (signupStep === 'details') {
        setUserRole(signupForm.userRole);
        if (!signupForm.fullName || !signupForm.email || !signupForm.password) {
          setFormError('Please fill in all required fields.');
          return;
        }
        if (signupForm.password.length < 6) {
          setFormError('Password must be at least 6 characters long.');
          return;
        }

        setLocalLoading(true);
        try {
          const res = await fetch('/api/auth/send-otp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: signupForm.email })
          });
          const data = await res.json();

          if (data.success) setSignupStep('otp');
          else setFormError(data.message || 'Failed to send OTP.');
        } catch (err) {
          setFormError('Failed to connect to server. Please try again.');
        } finally {
          setLocalLoading(false);
        }
      } else {
        // Verify OTP for signup
        if (otp.length !== 6) {
          setFormError('Please enter a valid 6-digit OTP.');
          return;
        }
        setLocalLoading(true);
        try {
          const res = await fetch('/api/auth/verify-otp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...signupForm, otp })
          });
          const data = await res.json();

          if (data.success) navigate('/home');
          else setFormError(data.message || 'Invalid OTP. Please try again.');
        } catch (err) {
          setFormError('Verification failed. Please try again.');
        } finally {
          setLocalLoading(false);
        }
      }
    } 
    
    // ================= FORGOT PASSWORD =================
    else if (isForgot) {
      if (forgotStep === 'request') {
        if (!forgotForm.email) {
          setFormError('Please enter your registered email address.');
          return;
        }

        setLocalLoading(true);
        try {
          const res = await fetch('/api/auth/forgot-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: forgotForm.email })
          });
          const data = await res.json();

          if (data.success) setForgotStep('reset'); // Move to reset screen
          else setFormError(data.message || 'Failed to send reset code.');
        } catch (err) {
          setFormError('Failed to connect to server. Please try again.');
        } finally {
          setLocalLoading(false);
        }
      } else {
        // Verify OTP & Update Password
        if (otp.length !== 6) {
          setFormError('Please enter a valid 6-digit OTP.');
          return;
        }
        if (forgotForm.newPassword.length < 6) {
          setFormError('New password must be at least 6 characters long.');
          return;
        }

        setLocalLoading(true);
        try {
          const res = await fetch('/api/auth/reset-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
              email: forgotForm.email, 
              otp, 
              newPassword: forgotForm.newPassword 
            })
          });
          const data = await res.json();

          if (data.success) {
            alert('Password reset successful! Please login with your new password.');
            handleTabSwitch('login'); // Send back to login
          } else {
            setFormError(data.message || 'Failed to reset password.');
          }
        } catch (err) {
          setFormError('Reset failed. Please try again.');
        } finally {
          setLocalLoading(false);
        }
      }
    }
  };

  const displayedError = formError || error;
  const isLoading = loading || localLoading;

  return (
    <div className="min-h-screen w-full bg-white flex flex-col items-center justify-center px-4 py-10 font-sans select-none">
      <div className="w-full max-w-[460px] flex flex-col items-center">
        
        {/* Logo */}
        <div className="w-28 h-28 md:w-32 md:h-32 mb-6 bg-black rounded-2xl flex items-center justify-center overflow-hidden shadow-sm">
          <img src={logoImg} alt="Oryanta Logo" className="w-full h-full object-contain" />
        </div>

        {/* Dynamic Titles */}
        <div className="text-center mb-7">
          <h1 className="text-[28px] md:text-3xl font-bold text-gray-900 tracking-tight flex items-center justify-center gap-2 transition-all duration-300">
            {isLogin && <><span>Welcome Back</span> <span>✨</span></>}
            {isSignup && (signupStep === 'otp' ? <span>Verify Your Email 📩</span> : <span>Create Account</span>)}
            {isForgot && (forgotStep === 'reset' ? <span>Set New Password 🔒</span> : <span>Reset Password 🔑</span>)}
          </h1>
          <p className="text-sm text-gray-400 mt-2 font-normal transition-all duration-300">
            {isLogin && 'Continue your personalized fashion journey.'}
            {isSignup && (signupStep === 'otp' ? `We sent a code to ${signupForm.email}` : 'Join Oryanta and discover fashion made for you.')}
            {isForgot && (forgotStep === 'reset' ? `Enter the code sent to ${forgotForm.email}` : 'Enter your email to receive a reset code.')}
          </p>
        </div>

        {/* Tab Switcher - hidden during OTP steps */}
        {(isLogin || (isSignup && signupStep === 'details') || (isForgot && forgotStep === 'request')) && (
          <div className="w-full bg-[#f0f0f0] p-1.5 rounded-2xl flex items-center mb-6">
            <button
              type="button"
              onClick={() => handleTabSwitch('login')}
              className={`flex-1 py-3 text-sm font-semibold rounded-xl transition-all duration-300 ${isLogin ? 'bg-black text-white shadow-sm' : 'text-gray-600 hover:text-black'}`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => handleTabSwitch('signup')}
              className={`flex-1 py-3 text-sm font-semibold rounded-xl transition-all duration-300 ${isSignup ? 'bg-black text-white shadow-sm' : 'text-gray-600 hover:text-black'}`}
            >
              Sign Up
            </button>
          </div>
        )}

        {/* Error Box */}
        {displayedError && (
          <div className="w-full mb-4 px-4 py-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
            <span>{displayedError}</span>
          </div>
        )}

        <form className="w-full flex flex-col gap-4" onSubmit={handleSubmit}>
          
          {/* ================= FORGOT PASSWORD FLOW ================= */}
          {isForgot ? (
            <>
              {forgotStep === 'request' ? (
                // Step 1: Ask for Email
                <>
                  <div className="w-full flex items-center bg-white border border-gray-100 rounded-2xl px-5 py-4 shadow-sm focus-within:border-gray-300">
                    <Mail className="w-5 h-5 text-gray-700 mr-3.5 shrink-0" strokeWidth={1.8} />
                    <input
                      type="email" name="email" placeholder="Registered Email"
                      value={forgotForm.email} onChange={handleForgotChange}
                      className="w-full text-sm md:text-base outline-none bg-transparent"
                    />
                  </div>
                  <button type="submit" disabled={isLoading} className="w-full bg-black text-white py-4 rounded-2xl font-semibold hover:bg-neutral-900 transition mt-2 disabled:bg-gray-400">
                    {isLoading ? 'Sending Code...' : 'Send Reset Code'}
                  </button>
                  <button type="button" onClick={() => handleTabSwitch('login')} className="text-sm text-gray-500 hover:text-black underline mt-2 text-center">
                    Back to Login
                  </button>
                </>
              ) : (
                // Step 2: Enter OTP & New Password
                <>
                  <div className="w-full flex items-center bg-white border border-gray-100 rounded-2xl px-5 py-4 shadow-sm focus-within:border-gray-300">
                    <input
                      type="text" placeholder="000000" maxLength="6"
                      value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      className="w-full text-center text-2xl tracking-[0.5em] font-bold outline-none bg-transparent" autoFocus
                    />
                  </div>
                  <div className="w-full flex items-center bg-white border border-gray-100 rounded-2xl px-5 py-4 shadow-sm focus-within:border-gray-300">
                    <Lock className="w-5 h-5 text-gray-700 mr-3.5 shrink-0" strokeWidth={1.8} />
                    <input
                      type={showPassword ? 'text' : 'password'} name="newPassword" placeholder="New Password"
                      value={forgotForm.newPassword} onChange={handleForgotChange}
                      className="w-full text-sm md:text-base outline-none bg-transparent"
                    />
                    <button type="button" onClick={togglePasswordVisibility} className="text-gray-500 hover:text-black ml-2">
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                  <button type="submit" disabled={isLoading || otp.length !== 6} className="w-full bg-black text-white py-4 rounded-2xl font-semibold hover:bg-neutral-900 transition mt-2 disabled:bg-gray-400">
                    {isLoading ? 'Resetting...' : 'Reset Password'}
                  </button>
                  <button type="button" onClick={() => setForgotStep('request')} className="text-sm text-gray-500 hover:text-black underline mt-2 text-center">
                    Resend Code
                  </button>
                </>
              )}
            </>
          ) : 
          
          // ================= SIGNUP & LOGIN FLOW =================
          !isLogin && signupStep === 'otp' ? (
            // Signup OTP Screen
            <div className="w-full flex flex-col gap-4">
              <div className="w-full flex items-center bg-white border border-gray-100 rounded-2xl px-5 py-4 shadow-sm focus-within:border-gray-300">
                <input
                  type="text" placeholder="000000" value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full text-center text-2xl tracking-[0.5em] font-bold outline-none bg-transparent" autoFocus
                />
              </div>
              <button type="submit" disabled={isLoading || otp.length !== 6} className="w-full bg-black text-white py-4 rounded-2xl font-semibold hover:bg-neutral-900 transition mt-2 disabled:bg-gray-400">
                {isLoading ? 'Verifying...' : 'Verify & Create Account'}
              </button>
              <button type="button" onClick={() => setSignupStep('details')} className="text-sm text-gray-500 hover:text-black underline mt-2 text-center">
                Back to edit details
              </button>
            </div>
          ) : (
            // Main Login/Signup Form
            <>
              {/* Full Name */}
              <div className={`grid transition-all duration-300 ease-in-out ${isSignup ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'}`}>
                <div className="overflow-hidden">
                  <div className="w-full flex items-center bg-white border border-gray-100 rounded-2xl px-5 py-4 shadow-sm focus-within:border-gray-300">
                    <User className="w-5 h-5 text-gray-700 mr-3.5 shrink-0" />
                    <input type="text" name="fullName" placeholder="Full Name" value={signupForm.fullName} onChange={handleSignupChange} className="w-full text-sm md:text-base outline-none bg-transparent" />
                  </div>
                </div>
              </div>

              {/* Email */}
              <div className="w-full flex items-center bg-white border border-gray-100 rounded-2xl px-5 py-4 shadow-sm focus-within:border-gray-300">
                <Mail className="w-5 h-5 text-gray-700 mr-3.5 shrink-0" />
                <input
                  type="email" name="email" placeholder="Email"
                  value={isLogin ? loginForm.email : signupForm.email}
                  onChange={isLogin ? handleLoginChange : handleSignupChange}
                  className="w-full text-sm md:text-base outline-none bg-transparent"
                />
              </div>

              {/* Password */}
              <div className="w-full flex flex-col gap-1">
                <div className="w-full flex items-center bg-white border border-gray-100 rounded-2xl px-5 py-4 shadow-sm focus-within:border-gray-300">
                  <Lock className="w-5 h-5 text-gray-700 mr-3.5 shrink-0" />
                  <input
                    type={showPassword ? 'text' : 'password'} name="password" placeholder="Password"
                    value={isLogin ? loginForm.password : signupForm.password}
                    onChange={isLogin ? handleLoginChange : handleSignupChange}
                    className="w-full text-sm md:text-base outline-none bg-transparent"
                  />
                  <button type="button" onClick={togglePasswordVisibility} className="text-gray-500 hover:text-black ml-2">
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
                {/* Forgot Password Link (Only on Login) */}
                {isLogin && (
                  <div className="text-right">
                    <button type="button" onClick={() => handleTabSwitch('forgot')} className="text-xs text-gray-500 hover:text-black font-medium hover:underline">
                      Forgot Password?
                    </button>
                  </div>
                )}
              </div>

              {/* Role Selection */}
              <div className={`grid transition-all duration-300 ease-in-out ${isSignup ? 'grid-rows-[1fr] opacity-100 mt-2' : 'grid-rows-[0fr] opacity-0 pointer-events-none'}`}>
                <div className="overflow-hidden">
                  <p className="text-sm font-semibold text-gray-900 mb-3">How will you use Oryanta?</p>
                  <div className="grid grid-cols-2 gap-3.5">
                    <div onClick={() => setSignupForm({ ...signupForm, userRole: 'customer' })} className={`cursor-pointer rounded-2xl p-4 border transition-all ${signupForm.userRole === 'customer' ? 'bg-black text-white border-black' : 'bg-white text-gray-800 border-gray-100'}`}>
                      <User className={`w-5 h-5 mb-3.5 ${signupForm.userRole === 'customer' ? 'text-white' : 'text-gray-800'}`} />
                      <p className="text-sm font-bold">Fashion User</p>
                    </div>
                    <div onClick={() => setSignupForm({ ...signupForm, userRole: 'seller' })} className={`cursor-pointer rounded-2xl p-4 border transition-all ${signupForm.userRole === 'seller' ? 'bg-black text-white border-black' : 'bg-white text-gray-800 border-gray-100'}`}>
                      <Store className={`w-5 h-5 mb-3.5 ${signupForm.userRole === 'seller' ? 'text-white' : 'text-gray-800'}`} />
                      <p className="text-sm font-bold">Brand / Seller</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Submit Button */}
              <button type="submit" disabled={isLoading} className="w-full bg-black text-white py-4 rounded-2xl font-semibold hover:bg-neutral-900 transition mt-2 disabled:bg-gray-400">
                {isLoading ? 'Please wait...' : (isLogin ? 'Login' : 'Create Account')}
              </button>
            </>
          )}
        </form>
      </div>
    </div>
  );
}

export default AuthScreen;
