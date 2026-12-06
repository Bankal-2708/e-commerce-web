import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Bot, Check, LoaderCircle, RotateCcw, Sparkles } from 'lucide-react';
import Navbar from './navbar';
import { useAuth } from '../../ContextAPI/AuthApi/authUse';

const API = import.meta.env.VITE_API_URL || '/api';
const call = async (path, data) => {
  const response = await fetch(`${API}/ai-stylist/${path}`, {
    method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.success) throw new Error(result.message || 'The stylist could not connect. Please try again.');
  return result;
};
const labels = { purpose: 'Shopping purpose', skinTone: 'Skin tone', style: 'Preferred style', clothingType: 'Clothing type', colours: 'Colours', budget: 'Budget', additional: 'Extra preferences' };

function AIStylist() {
  const { user, userRole, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [sessionId, setSessionId] = useState('');
  const [question, setQuestion] = useState(null);
  const [answers, setAnswers] = useState({});
  const [styles, setStyles] = useState([]);
  const [recommendations, setRecommendations] = useState(null);
  const [selectedColours, setSelectedColours] = useState([]);
  const [custom, setCustom] = useState('');
  const [notes, setNotes] = useState('');
  const [size, setSize] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [retryAction, setRetryAction] = useState(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) navigate('/authscreen', { replace: true });
    else if (userRole !== 'customer') navigate('/home', { replace: true });
  }, [authLoading, user, userRole, navigate]);

  const start = async () => {
    setBusy(true); setError(''); setRetryAction(null); setStyles([]); setRecommendations(null); setAnswers({}); setSelectedColours([]); setCustom(''); setNotes(''); setSize('');
    try {
      const data = await call('start', {});
      setSessionId(data.sessionId); setQuestion(data.question);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };
  useEffect(() => { if (user && userRole === 'customer') start(); }, [user, userRole]);

  const generateStyles = async (id = sessionId) => {
    setBusy(true); setError(''); setRetryAction(null); setQuestion(null);
    try {
      const data = await call('style-options', { sessionId: id });
      if (!Array.isArray(data.styles) || data.styles.length !== 3 || data.styles.some((style) => !style.id || !style.title || !style.styleName || !Array.isArray(style.clothingItems) || !Array.isArray(style.suggestedColors))) throw new Error('The stylist returned incomplete options. Please retry.');
      setStyles(data.styles);
    }
    catch (e) { setError(e.message); setRetryAction({ type: 'styles' }); }
    finally { setBusy(false); }
  };

  const submitAnswer = async (value) => {
    if (!question || busy) return;
    setBusy(true); setError(''); setRetryAction(null);
    try {
      const data = await call('answer', { sessionId, step: question.step, value });
      const nextAnswers = data.answers || { ...answers, [question.step]: value };
      setAnswers(nextAnswers); setCustom(''); setSelectedColours([]); setNotes(''); setSize('');
      if (data.complete) await generateStyles(sessionId);
      else setQuestion(data.question);
    } catch (e) { setError(e.message); setRetryAction({ type: 'answer', value }); }
    finally { setBusy(false); }
  };

  const editAnswer = async (step) => {
    if (busy) return;
    setBusy(true); setError(''); setRetryAction(null); setStyles([]); setRecommendations(null);
    try {
      const data = await call('edit', { sessionId, step });
      setAnswers(data.answers); setQuestion(data.question); setCustom(''); setSelectedColours([]);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const chooseStyle = async (styleId) => {
    setBusy(true); setError(''); setRetryAction(null);
    try { setRecommendations(await call('select-style', { sessionId, styleId })); }
    catch (e) { setError(e.message); setRetryAction({ type: 'style', styleId }); }
    finally { setBusy(false); }
  };

  const submitCustom = () => {
    const value = custom.trim();
    if (!value) return;
    if (question.step === 'purpose') submitAnswer(`Other: ${value}`);
    else if (question.step === 'budget') submitAnswer(value);
    else if (question.step === 'colours') submitAnswer([...selectedColours.filter((c) => c !== 'No preference'), value]);
  };

  const optionClick = (option) => {
    if (question.step === 'additional' && option === 'Skip') return submitAnswer({ notes: '', size: '' });
    if (question.step === 'colours') {
      if (option === 'No preference') setSelectedColours(['No preference']);
      else setSelectedColours((current) => current.includes(option) ? current.filter((item) => item !== option && item !== 'No preference') : [...current.filter((item) => item !== 'No preference'), option]);
    } else submitAnswer(option);
  };

  const retry = () => {
    if (!retryAction || busy) return;
    if (retryAction.type === 'answer') submitAnswer(retryAction.value);
    else if (retryAction.type === 'style') chooseStyle(retryAction.styleId);
    else generateStyles();
  };

  if (authLoading || !user || userRole !== 'customer') return <div className="min-h-screen bg-stone-50 flex items-center justify-center"><LoaderCircle className="animate-spin" /></div>;
  const selected = recommendations?.style?.id;

  return (
    <div className="min-h-screen bg-[#f7f6f2] text-stone-900">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <button onClick={() => navigate('/home')} className="mb-7 flex items-center gap-2 text-sm text-stone-600 hover:text-black"><ArrowLeft size={16} /> Back</button>
        <header className="mb-8 rounded-3xl bg-[#18241f] p-6 text-white sm:p-9">
          <div className="mb-3 flex items-center gap-2 text-sm text-emerald-200"><Sparkles size={17} /> YOUR PERSONAL STYLIST</div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Let’s find a look that feels like you.</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-white/70">A few quick questions, three thoughtful outfit ideas, then real pieces from Oryanta’s catalogue.</p>
          {question && <div className="mt-6"><div className="mb-2 flex justify-between text-xs text-white/70"><span>Your style brief</span><span>{Math.min(question.progress + 1, question.total)} of {question.total}</span></div><div className="h-1.5 rounded-full bg-white/15"><div className="h-full rounded-full bg-emerald-300 transition-all" style={{ width: `${(question.progress / question.total) * 100}%` }} /></div></div>}
        </header>

        <section className="space-y-5">
          <div className="flex gap-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#18241f] text-white"><Bot size={18} /></div><div className="max-w-2xl rounded-2xl rounded-tl-sm bg-white p-4 shadow-sm ring-1 ring-black/5"><p className="text-sm leading-6">Hi{user.fullName ? ` ${user.fullName.split(' ')[0]}` : ''}! I’m your Oryanta stylist. I’ll help you find a look and match it to pieces we actually have in stock.</p></div></div>

          {Object.entries(answers).map(([step, answer]) => <div key={step} className="flex justify-end"><button onClick={() => editAnswer(step)} className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#e6ebe5] px-4 py-3 text-left text-sm hover:bg-[#dce4db]" title={`Edit ${labels[step]}`}><span className="mr-2 text-xs text-stone-500">{labels[step]} · Edit</span><span className="block font-medium">{Array.isArray(answer) ? answer.join(', ') : typeof answer === 'object' ? [answer.size, answer.notes].filter(Boolean).join(' · ') || 'Skipped' : answer || 'Skipped'}</span></button></div>)}

          {question && <div className="flex gap-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#18241f] text-white"><Bot size={18} /></div><div className="w-full max-w-2xl rounded-2xl rounded-tl-sm bg-white p-4 shadow-sm ring-1 ring-black/5 sm:p-5"><p className="mb-4 text-sm font-medium leading-6">{question.text}</p>
            {question.step === 'additional' && <div className="mb-4 space-y-3"><textarea value={notes} onChange={(e) => setNotes(e.target.value.slice(0, 300))} placeholder="Comfort, fit, occasion details… (optional)" rows={3} className="w-full resize-none rounded-xl border border-stone-200 p-3 text-sm outline-none focus:border-stone-500" /><div><label className="mb-1 block text-xs text-stone-500">Size (optional)</label><div className="flex flex-wrap gap-2">{question.sizes?.map((item) => <button key={item} onClick={() => setSize(size === item ? '' : item)} className={`rounded-lg border px-3 py-2 text-xs ${size === item ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-200'}`}>{item}</button>)}</div></div><button disabled={busy} onClick={() => submitAnswer({ notes, size })} className="rounded-xl bg-[#18241f] px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">Continue</button></div>}
            <div className="flex flex-wrap gap-2">{question.options?.map((option) => <button key={option} disabled={busy} onClick={() => optionClick(option)} className={`rounded-xl border px-3.5 py-2.5 text-left text-sm transition disabled:opacity-50 ${question.step === 'colours' && selectedColours.includes(option) ? 'border-[#18241f] bg-[#e6ebe5]' : 'border-stone-200 hover:border-stone-500 hover:bg-stone-50'}`}>{question.step === 'colours' && selectedColours.includes(option) && <Check size={14} className="mr-1 inline" />}{option}</button>)}</div>
            {['purpose', 'budget', 'colours'].includes(question.step) && <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (question.step === 'colours' && !custom.trim()) submitAnswer(selectedColours); else submitCustom(); }}><input value={custom} onChange={(e) => setCustom(e.target.value)} type={question.step === 'budget' ? 'number' : 'text'} min={question.step === 'budget' ? '0' : undefined} placeholder={question.step === 'purpose' ? 'Or tell me another reason' : question.step === 'budget' ? 'Custom budget in ₹' : 'Add another colour'} className="min-w-0 flex-1 rounded-xl border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-stone-500" /><button disabled={busy || (!custom.trim() && !selectedColours.length)} className="rounded-xl bg-stone-900 px-4 text-sm text-white disabled:opacity-40">{question.step === 'colours' && !custom.trim() ? 'Done' : 'Add'}</button></form>}
            {question.step === 'skinTone' && <p className="mt-3 text-xs text-stone-500">Optional. We never infer this from a photo, and you can skip it.</p>}
          </div></div>}

          {busy && <div className="flex items-center gap-2 pl-12 text-sm text-stone-500"><LoaderCircle size={16} className="animate-spin" /> Your stylist is thinking…</div>}
          {error && <div className="ml-12 flex flex-wrap items-center gap-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-800"><span>{error}</span>{retryAction && <button onClick={retry} disabled={busy} className="font-semibold underline disabled:opacity-50">Try again</button>}</div>}

          {styles.length > 0 && <div className="ml-0 sm:ml-12"><div className="mb-4"><h2 className="text-xl font-semibold">Three directions for your look</h2><p className="mt-1 text-sm text-stone-600">Here are three styles that might suit you. Which one would you like to explore?</p></div><div className="grid gap-4 md:grid-cols-3">{styles.map((style, index) => <article key={style.id} className={`rounded-2xl bg-white p-5 shadow-sm ring-1 ${selected === style.id ? 'ring-2 ring-[#18241f]' : 'ring-black/5'}`}><p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">Look 0{index + 1}</p><h3 className="mt-2 text-lg font-semibold">{style.title}</h3><p className="mt-1 text-sm font-medium text-stone-500">{style.styleName}</p><p className="mt-2 text-sm leading-6 text-stone-600">{style.outfitDescription}</p><div className="mt-4"><p className="text-xs font-semibold text-stone-500">THE PIECES</p><p className="mt-1 text-sm">{style.clothingItems.join(' · ')}</p></div><div className="mt-3"><p className="text-xs font-semibold text-stone-500">COLOUR STORY</p><p className="mt-1 text-sm">{style.suggestedColors.join(', ')}</p></div><p className="mt-3 text-xs text-stone-500">{style.occasionSuitability}</p><p className="mt-3 text-sm leading-5">{style.explanation}</p><button onClick={() => chooseStyle(style.id)} disabled={busy} className="mt-5 w-full rounded-xl bg-[#18241f] px-4 py-3 text-sm font-medium text-white hover:bg-[#26372f] disabled:opacity-50">{selected === style.id ? 'Selected' : 'Explore this style'}</button></article>)}</div></div>}

          {recommendations && <div className="ml-0 sm:ml-12"><h2 className="text-xl font-semibold">Pieces from the Oryanta catalogue</h2>{recommendations.catalogueEmpty ? <p className="mt-3 rounded-2xl bg-white p-5 text-sm text-stone-600">I have outfit ideas for you, but there are no catalogue products available to purchase right now.</p> : recommendations.noExactMatch ? <p className="mt-3 rounded-2xl bg-white p-5 text-sm text-stone-600">I couldn’t find an exact match in stock for this combination. Try editing your budget, colours, clothing type, or style and I’ll look again.</p> : <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{recommendations.recommendations.map((product) => <article key={product._id} className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5"><img src={product.images?.[0] || '/placeholder.png'} alt={product.name} className="aspect-[4/3] w-full bg-stone-100 object-cover" onError={(e) => { e.currentTarget.src = '/placeholder.png'; }} /><div className="p-4"><h3 className="font-semibold">{product.name}</h3><p className="mt-1 font-semibold">₹{product.price}</p><p className="mt-2 text-xs leading-5 text-stone-600">{product.reason}</p><button onClick={() => navigate(product.url)} className="mt-4 w-full rounded-xl border border-stone-300 px-4 py-2.5 text-sm font-semibold hover:bg-stone-50">View product</button></div></article>)}</div>}</div>}
        </section>

        <div className="mt-10 flex justify-center"><button onClick={start} disabled={busy} className="flex items-center gap-2 rounded-full border border-stone-300 bg-white px-5 py-3 text-sm font-medium hover:bg-stone-50 disabled:opacity-50"><RotateCcw size={15} /> Start again</button></div>
      </main>
    </div>
  );
}

export default AIStylist;
