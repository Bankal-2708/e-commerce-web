import express from 'express';
import { randomUUID } from 'node:crypto';
import { protect } from '../middleware/auth.js';
import { Product } from '../models/Product.js';
import { generateText } from '../config/geminiText.js';

const router = express.Router();
const sessions = new Map();
const TTL = 60 * 60 * 1000;
const rateWindows = new Map();
const stages = ['purpose', 'skinTone', 'style', 'clothingType', 'colours', 'budget', 'additional'];
const questions = {
  purpose: { text: 'Why are you looking to buy clothes today?', options: ['Daily wear', 'Office wear', 'Party or event', 'Wedding', 'Travel', 'Casual outing', 'Other'] },
  skinTone: { text: 'How would you describe your skin tone? This is optional and only helps suggest colours you may enjoy.', options: ['Fair', 'Light', 'Medium', 'Olive', 'Brown', 'Deep', 'Prefer not to say', 'Skip'] },
  style: { text: 'Which fashion style do you prefer?', options: ['Minimalist', 'Casual', 'Formal', 'Streetwear', 'Traditional / Ethnic', 'Trendy', 'Smart casual', 'Not sure — suggest something for me'] },
  clothingType: { text: 'What type of clothing are you looking for?', options: ['Shirts', 'T-shirts', 'Trousers', 'Jeans', 'Dresses', 'Ethnic wear', 'Complete outfit', 'Any — suggest something for me'] },
  colours: { text: 'Which colours do you prefer? Choose any that you like.', options: ['Black', 'White', 'Blue', 'Green', 'Red', 'Beige', 'Brown', 'Pastel colours', 'No preference'] },
  budget: { text: 'What is your approximate budget?', options: ['Under ₹1,000', '₹1,000–₹2,500', '₹2,500–₹5,000', '₹5,000–₹10,000', 'Above ₹10,000'] },
  additional: { text: 'Anything else we should consider? You can also choose a size, or skip this step.', options: ['Skip'] },
};
const sizeOptions = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free Size'];
const budgets = {
  'Under ₹1,000': { min: 0, max: 999.99 }, '₹1,000–₹2,500': { min: 1000, max: 2500 },
  '₹2,500–₹5,000': { min: 2500, max: 5000 }, '₹5,000–₹10,000': { min: 5000, max: 10000 },
  'Above ₹10,000': { min: 10000, max: Infinity },
};
const customerOnly = (req, res, next) => req.user?.userRole === 'customer'
  ? next()
  : res.status(403).json({ success: false, code: 'CUSTOMER_ONLY', message: 'The personal stylist is available to customer accounts only.' });
const limitRequests = (req, res, next) => {
  const key = String(req.user._id);
  const now = Date.now();
  const windowState = rateWindows.get(key);
  if (!windowState || now - windowState.startedAt >= 60_000) {
    rateWindows.set(key, { startedAt: now, count: 1 });
    return next();
  }
  if (windowState.count >= 30) return res.status(429).json({ success: false, code: 'STYLIST_RATE_LIMIT', message: 'You’ve sent several requests in a short time. Please wait a moment and try again.' });
  windowState.count += 1;
  return next();
};
const sessionFor = (req, res, id) => {
  const session = sessions.get(id);
  if (!session || session.userId !== String(req.user._id) || Date.now() - session.updatedAt > TTL) {
    if (session) sessions.delete(id);
    res.status(404).json({ success: false, code: 'STYLIST_SESSION_EXPIRED', message: 'This styling session has expired. Start again to continue.' });
    return null;
  }
  session.updatedAt = Date.now();
  return session;
};
const sendError = (res, error) => {
  const status = error.status || 500;
  if (status >= 500) console.error('AI stylist request failed:', error.code || error.name || 'unknown');
  return res.status(status).json({ success: false, code: error.code || 'STYLIST_FAILED', message: status >= 500 && !error.code ? 'The stylist could not complete that request. Please try again.' : error.message });
};
const currentQuestion = (session) => {
  const step = stages.find((key) => !(key in session.answers));
  return step ? { step, ...questions[step], progress: Object.keys(session.answers).length, total: stages.length } : null;
};
const isText = (value, max = 120) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max;

router.use(protect, customerOnly, limitRequests);

router.post('/start', async (req, res) => {
  try {
    const id = randomUUID();
    const session = { userId: String(req.user._id), answers: {}, styles: [], updatedAt: Date.now(), requests: [] };
    sessions.set(id, session);
    // Catalogue categories are audience labels, so expose real clothing terms discovered in names/tags.
    const products = await Product.find({ isActive: true, stock: { $gt: 0 } }).select('name tags').limit(500).lean();
    const terms = ['Shirts', 'T-shirts', 'Trousers', 'Jeans', 'Dresses', 'Ethnic wear'];
    const available = terms.filter((term) => products.some((p) => `${p.name} ${(p.tags || []).join(' ')}`.toLowerCase().includes(term.toLowerCase().replace('-', ' '))));
    const clothingOptions = [...available, 'Complete outfit', 'Any — suggest something for me'];
    return res.json({ success: true, sessionId: id, message: 'Hi! I’m your Oryanta stylist. I’ll ask a few quick questions and then find real pieces from our catalogue.', question: { ...currentQuestion(session), options: questions.purpose.options }, clothingOptions });
  } catch (error) { return sendError(res, error); }
});

router.post('/answer', async (req, res) => {
  try {
    const { sessionId, step, value } = req.body || {};
    if (!isText(sessionId, 80) || !stages.includes(step)) return res.status(400).json({ success: false, message: 'Please send a valid session and question answer.' });
    const session = sessionFor(req, res, sessionId);
    if (!session) return;
    if (step !== stages.find((key) => !(key in session.answers))) return res.status(400).json({ success: false, message: 'That answer does not match the current question. Use Back to edit an earlier answer.' });
    if (step === 'purpose') {
      if (!isText(value, 80) || (!questions.purpose.options.includes(value) && !value.startsWith('Other: '))) return res.status(400).json({ success: false, message: 'Choose a listed shopping purpose or provide a short custom answer.' });
    } else if (step === 'skinTone') {
      if (!questions.skinTone.options.includes(value)) return res.status(400).json({ success: false, message: 'Choose an option or skip the skin tone question.' });
    } else if (step === 'style') {
      if (!questions.style.options.includes(value)) return res.status(400).json({ success: false, message: 'Choose one of the listed style options.' });
    } else if (step === 'clothingType') {
      if (!isText(value, 80)) return res.status(400).json({ success: false, message: 'Choose a clothing option.' });
      session.clothingOptions = session.clothingOptions || [...questions.clothingType.options];
      if (!session.clothingOptions.includes(value)) return res.status(400).json({ success: false, message: 'Choose a clothing type supported by the catalogue.' });
    } else if (step === 'colours') {
      if (!Array.isArray(value) || value.length > 10 || value.some((v) => !isText(v, 40)) || !value.length) return res.status(400).json({ success: false, message: 'Select one or more colours, or choose No preference.' });
      if (value.includes('No preference') && value.length > 1) return res.status(400).json({ success: false, message: 'No preference cannot be combined with other colours.' });
    } else if (step === 'budget') {
      if (typeof value === 'string' && !(value in budgets) && !/^\d+(?:\.\d{1,2})?$/.test(value)) return res.status(400).json({ success: false, message: 'Choose a budget range or enter a valid amount in rupees.' });
      if (typeof value === 'string' && !(value in budgets) && Number(value) > 10000000) return res.status(400).json({ success: false, message: 'Enter a budget no higher than ₹10,000,000.' });
      if (typeof value === 'number' && (!Number.isFinite(value) || value < 0 || value > 10000000)) return res.status(400).json({ success: false, message: 'Enter a valid budget amount in rupees.' });
    } else if (step === 'additional') {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return res.status(400).json({ success: false, message: 'Please send your optional preferences and size.' });
      const { notes = '', size = '' } = value;
      if (typeof notes !== 'string' || notes.length > 300 || (size && !sizeOptions.includes(size))) return res.status(400).json({ success: false, message: 'Keep preferences under 300 characters and choose a supported size.' });
      session.answers[step] = { notes: notes.trim(), size };
    }
    if (step !== 'additional') session.answers[step] = value;
    session.updatedAt = Date.now();
    const next = currentQuestion(session);
    if (!next) return res.json({ success: true, complete: true, progress: stages.length, total: stages.length, answers: session.answers, message: 'Lovely, I have what I need. I’m putting together three outfit directions for you.' });
    if (next.step === 'clothingType') {
      const products = await Product.find({ isActive: true, stock: { $gt: 0 } }).select('name tags').limit(500).lean();
      session.clothingOptions = ['Shirts', 'T-shirts', 'Trousers', 'Jeans', 'Dresses', 'Ethnic wear'].filter((term) => products.some((p) => `${p.name} ${(p.tags || []).join(' ')}`.toLowerCase().includes(term.toLowerCase().replace('-', ' '))));
      session.clothingOptions.push('Complete outfit', 'Any — suggest something for me');
      next.options = session.clothingOptions;
    }
    if (next.step === 'additional') next.sizes = sizeOptions;
    return res.json({ success: true, complete: false, question: next, answers: session.answers });
  } catch (error) { return sendError(res, error); }
});

router.post('/edit', (req, res) => {
  const { sessionId, step } = req.body || {};
  if (!isText(sessionId, 80) || !stages.includes(step)) return res.status(400).json({ success: false, message: 'Choose a valid answer to edit.' });
  const session = sessionFor(req, res, sessionId);
  if (!session) return;
  delete session.answers[step];
  for (const later of stages.slice(stages.indexOf(step) + 1)) delete session.answers[later];
  return res.json({ success: true, question: { step, ...questions[step], progress: Object.keys(session.answers).length, total: stages.length, ...(step === 'additional' ? { sizes: sizeOptions } : {}), ...(step === 'clothingType' && session.clothingOptions ? { options: session.clothingOptions } : {}) }, answers: session.answers });
});

router.post('/style-options', async (req, res) => {
  try {
    const session = sessionFor(req, res, req.body?.sessionId);
    if (!session) return;
    if (stages.some((key) => !(key in session.answers))) return res.status(400).json({ success: false, message: 'Please finish the styling questions first.' });
    const prompt = `Act as a kind, professional fashion stylist. Create exactly three distinct outfit concepts using this customer preference JSON: ${JSON.stringify(session.answers)}. Skin tone is optional; never judge it or say colours cannot be worn. Use it only as a gentle optional colour consideration. Do not mention or invent catalogue products. Return one JSON object with a styles array. Each style must contain title, styleName, outfitDescription, clothingItems (string array), suggestedColors (string array), occasionSuitability, and explanation. Keep every value concise and personalized.`;
    const raw = await generateText(prompt);
    let parsed;
    try { parsed = JSON.parse(raw); } catch (error) {
      console.error('AI Stylist response JSON parse failed', { endpoint: '/api/ai-stylist/style-options', model: process.env.GEMINI_TEXT_MODEL || 'gemini-3.5-flash-lite', message: error.message });
      throw Object.assign(new Error('The stylist returned an unreadable response. Please retry.'), { status: 502, code: 'AI_INVALID_RESPONSE' });
    }
    const validStyle = (style) => isText(style.title, 80)
      && isText(style.styleName, 80)
      && isText(style.outfitDescription, 500)
      && Array.isArray(style.clothingItems) && style.clothingItems.length >= 1 && style.clothingItems.length <= 6
      && style.clothingItems.every((item) => isText(item, 60))
      && Array.isArray(style.suggestedColors) && style.suggestedColors.length <= 8
      && style.suggestedColors.every((color) => isText(color, 40))
      && isText(style.occasionSuitability, 100)
      && isText(style.explanation, 500);
    if (!Array.isArray(parsed?.styles) || parsed.styles.length !== 3 || !parsed.styles.every(validStyle)) {
      console.error('AI Stylist response validation failed', { endpoint: '/api/ai-stylist/style-options', model: process.env.GEMINI_TEXT_MODEL || 'gemini-3.5-flash-lite', count: parsed?.styles?.length });
      throw Object.assign(new Error('The stylist returned an incomplete response. Please retry.'), { status: 502, code: 'AI_INVALID_RESPONSE' });
    }
    session.styles = parsed.styles.map((style) => ({ ...style, id: randomUUID() }));
    return res.json({ success: true, styles: session.styles });
  } catch (error) { return sendError(res, error); }
});

router.post('/select-style', async (req, res) => {
  try {
    const { sessionId, styleId } = req.body || {};
    const session = sessionFor(req, res, sessionId);
    if (!session) return;
    const style = session.styles.find((item) => item.id === styleId);
    if (!style) return res.status(400).json({ success: false, message: 'Choose one of the style options from this session.' });
    const all = await Product.find({ isActive: true, stock: { $gt: 0 } }).limit(1000).lean();
    const prefs = session.answers;
    const budget = typeof prefs.budget === 'number' || /^\d/.test(String(prefs.budget)) ? { min: 0, max: Number(prefs.budget) } : budgets[prefs.budget];
    const size = prefs.additional?.size;
    const terms = [...style.clothingItems, prefs.clothingType === 'Any — suggest something for me' ? '' : prefs.clothingType].filter(Boolean).map((v) => v.toLowerCase());
    const colors = (prefs.colours || []).filter((c) => c !== 'No preference').map((c) => c.toLowerCase());
    const scored = all.map((product) => {
      const text = `${product.name} ${product.description} ${(product.tags || []).join(' ')}`.toLowerCase();
      const price = Number(product.price);
      const typeMatch = prefs.clothingType === 'Complete outfit' || prefs.clothingType === 'Any — suggest something for me' || terms.some((term) => term && text.includes(term.replace('-', ' ')));
      const colorMatch = !colors.length || colors.some((color) => text.includes(color) || (color === 'pastel colours' && /pastel|soft pink|lavender|mint/.test(text)));
      const sizeMatch = !size || (product.sizes || []).includes(size);
      const budgetMatch = !budget || (price >= budget.min && price <= budget.max);
      const itemMatch = style.clothingItems.some((item) => item.toLowerCase().split(/\s+/).some((word) => word.length > 3 && text.includes(word)));
      return { product, score: (typeMatch ? 5 : 0) + (colorMatch ? 3 : 0) + (sizeMatch ? 2 : 0) + (budgetMatch ? 3 : 0) + (itemMatch ? 2 : 0), matches: { typeMatch, colorMatch, sizeMatch, budgetMatch } };
    }).filter(({ product, matches }) => product.isActive && product.stock > 0 && matches.sizeMatch && matches.budgetMatch)
      .sort((a, b) => b.score - a.score);
    const exact = scored.filter(({ matches }) => matches.typeMatch && matches.colorMatch);
    const relevant = exact.length ? exact : scored.filter(({ score }) => score >= 5);
    const chosen = relevant.slice(0, 8);
    const recommendations = chosen.map(({ product, matches }) => ({
      _id: product._id, name: product.name, price: product.price, discountPrice: product.discountPrice || 0,
      images: product.images || [], sizes: product.sizes || [], stock: product.stock, category: product.category,
      url: `/product/${product._id}`,
      reason: `${matches.typeMatch ? 'Fits the clothing direction' : 'A nearby catalogue alternative'}${matches.colorMatch ? ' and preferred colours' : ''}${matches.budgetMatch ? ' within your budget' : ''}${matches.sizeMatch && size ? ` in size ${size}` : ''}.`,
    }));
    return res.json({ success: true, style, recommendations, catalogueEmpty: all.length === 0, noExactMatch: recommendations.length === 0 });
  } catch (error) { return sendError(res, error); }
});

export default router;
