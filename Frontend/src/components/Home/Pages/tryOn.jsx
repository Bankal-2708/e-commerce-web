import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Download, ImagePlus, LoaderCircle, RefreshCw, Sparkles, Upload, WandSparkles } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../ContextAPI/AuthApi/authUse';
import Navbar from './navbar';

const API = '/api';
const MAX_PHOTO_SIZE = 8 * 1024 * 1024;
const SUPPORTED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const SUPPORTED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const validatePhoto = (file) => {
  const extension = file.name.toLowerCase().slice(file.name.lastIndexOf('.'));
  if (!SUPPORTED_EXTENSIONS.has(extension) || !SUPPORTED_MIME_TYPES.has(file.type.toLowerCase())) {
    return 'Choose a JPG, JPEG, PNG, or WEBP photo.';
  }
  if (file.size > MAX_PHOTO_SIZE) return 'Your photo must be 8 MB or smaller.';
  return '';
};

function TryOn() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const productId = searchParams.get('productId');
  const { user, userRole, loading: authLoading } = useAuth();
  const [product, setProduct] = useState(null);
  const [productLoading, setProductLoading] = useState(Boolean(productId));
  const [productError, setProductError] = useState('');
  const [selectedImage, setSelectedImage] = useState(0);
  const [personPhoto, setPersonPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [result, setResult] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('Choose a clear, well-lit photo and a product image to prepare your preview.');

  useEffect(() => {
    if (!productId) {
      setProduct(null);
      setProductLoading(false);
      return undefined;
    }

    let active = true;
    setProductLoading(true);
    setProductError('');
    fetch(`${API}/products/${encodeURIComponent(productId)}`, { credentials: 'include' })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.message || 'Could not load this product.');
        if (active) {
          setProduct(data.product);
          setSelectedImage(0);
        }
      })
      .catch((fetchError) => {
        if (active) setProductError(fetchError.message || 'Could not load this product.');
      })
      .finally(() => {
        if (active) setProductLoading(false);
      });

    return () => { active = false; };
  }, [productId]);

  useEffect(() => {
    if (!personPhoto) {
      setPhotoPreview('');
      return undefined;
    }
    const objectUrl = URL.createObjectURL(personPhoto);
    setPhotoPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [personPhoto]);

  const handlePhotoChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    setError('');
    setResult('');
    if (!file) return;
    const validationMessage = validatePhoto(file);
    if (validationMessage) {
      setPersonPhoto(null);
      setError(validationMessage);
      return;
    }
    setPersonPhoto(file);
    setStatus('Photo preview ready. The photo stays in this browser until you submit a generation request.');
  };

  const handleGenerate = async () => {
    if (!personPhoto) {
      setError('Upload your photo before generating a preview.');
      return;
    }
    if (!product?._id || !product.images?.[selectedImage]) {
      setError('Choose an available product image first.');
      return;
    }
    if (!user || userRole !== 'customer') {
      setError('Sign in with a customer account to use Virtual Try-On.');
      return;
    }

    setGenerating(true);
    setError('');
    setResult('');
    setStatus('Checking generation availability…');
    try {
      const formData = new FormData();
      formData.append('personImage', personPhoto);
      formData.append('productId', product._id);
      formData.append('productImageIndex', String(selectedImage));

      const response = await fetch(`${API}/virtual-try-on/generate`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || 'Virtual Try-On is unavailable right now.');
      if (typeof data.imageDataUrl !== 'string' || !data.imageDataUrl.startsWith('data:image/')) {
        throw new Error('The AI provider did not return an image. No preview was created.');
      }

      setResult(data.imageDataUrl);
      setStatus(data.message || 'AI-generated preview ready. Fit and identity details may not be exact.');
    } catch (requestError) {
      setStatus('No AI image was generated.');
      setError(requestError.message || 'Virtual Try-On is unavailable right now.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8f7f4] pb-12">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-10">
        <button onClick={() => navigate(-1)} className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-black">
          <ArrowLeft size={17} /> Back
        </button>

        <div className="mb-8 max-w-2xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-gray-700 shadow-sm">
            <Sparkles size={14} /> Oryanta AI preview
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-gray-950 sm:text-4xl">Virtual Try-On</h1>
          <p className="mt-2 text-sm leading-6 text-gray-600 sm:text-base">Preview a selected Oryanta garment with your own photo. AI results are illustrative and may not reproduce exact fit or identity details.</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="rounded-3xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">Step 1</p>
                <h2 className="mt-1 text-lg font-semibold text-gray-900">Your photograph</h2>
              </div>
              {personPhoto && <button onClick={() => { setPersonPhoto(null); setResult(''); setError(''); }} className="text-sm font-medium text-gray-500 hover:text-red-600">Remove</button>}
            </div>

            <label className="group relative flex min-h-72 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-gray-300 bg-gray-50 text-center transition hover:border-gray-500 hover:bg-gray-100 sm:min-h-[410px]">
              {photoPreview ? (
                <>
                  <img src={photoPreview} alt="Preview of your uploaded photograph" className="absolute inset-0 h-full w-full object-contain" />
                  <span className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/75 px-3 py-2 text-xs font-medium text-white"><ImagePlus size={14} /> Replace photo</span>
                </>
              ) : (
                <span className="flex max-w-xs flex-col items-center px-6">
                  <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-gray-700 shadow-sm"><Upload size={23} /></span>
                  <span className="font-semibold text-gray-900">Upload a clear full-body photo</span>
                  <span className="mt-2 text-sm text-gray-500">JPG, JPEG, PNG, or WEBP · Up to 8 MB</span>
                  <span className="mt-5 rounded-xl bg-black px-4 py-2.5 text-sm font-semibold text-white">Choose photo</span>
                </span>
              )}
              <input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={handlePhotoChange} className="sr-only" />
            </label>
          </section>

          <div className="space-y-6">
            <section className="rounded-3xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">Step 2</p>
                  <h2 className="mt-1 text-lg font-semibold text-gray-900">Selected product</h2>
                </div>
                <Link to="/shopList" className="text-sm font-semibold text-gray-700 underline underline-offset-4 hover:text-black">Change product</Link>
              </div>

              {productLoading ? (
                <div className="flex min-h-60 items-center justify-center rounded-2xl bg-gray-50 text-sm text-gray-500">Loading product…</div>
              ) : product ? (
                <>
                  <div className="overflow-hidden rounded-2xl bg-gray-50">
                    <img src={product.images?.[selectedImage]} alt={`${product.name} selected garment`} className="h-64 w-full object-contain sm:h-72" />
                  </div>
                  <p className="mt-3 truncate font-semibold text-gray-900">{product.name}</p>
                  {product.images?.length > 1 && (
                    <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                      {product.images.map((image, index) => (
                        <button key={`${image}-${index}`} type="button" onClick={() => { setSelectedImage(index); setResult(''); }} aria-label={`Select product image ${index + 1}`} aria-pressed={selectedImage === index} className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 ${selectedImage === index ? 'border-black' : 'border-gray-200'}`}>
                          <img src={image} alt="" className="h-full w-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="flex min-h-60 flex-col items-center justify-center rounded-2xl bg-gray-50 px-5 text-center">
                  <p className="font-medium text-gray-800">{productError || 'Start from a product you want to try on.'}</p>
                  <Link to="/shopList" className="mt-4 rounded-xl bg-black px-4 py-2.5 text-sm font-semibold text-white">Browse products</Link>
                </div>
              )}
            </section>

            <section className="rounded-3xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
              <div className="mb-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">Step 3</p>
                <h2 className="mt-1 text-lg font-semibold text-gray-900">Generate your preview</h2>
              </div>
              <button type="button" onClick={handleGenerate} disabled={generating || authLoading || !product || !personPhoto || userRole !== 'customer'} className="flex w-full items-center justify-center gap-2 rounded-xl bg-black px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:bg-gray-300">
                {generating ? <LoaderCircle size={18} className="animate-spin" /> : <WandSparkles size={18} />}
                {generating ? 'Preparing preview…' : 'Generate Try-On'}
              </button>
              <div role="status" aria-live="polite" className="mt-3 flex items-start gap-2 text-sm text-gray-600">
                {result ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-green-600" /> : <Sparkles size={16} className="mt-0.5 shrink-0 text-gray-400" />}
                <span>{status}</span>
              </div>
              {error && <p role="alert" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">{error}</p>}
              {!authLoading && !user && <p className="mt-3 text-sm text-gray-600">Please <Link className="font-semibold underline" to="/authscreen">sign in</Link> with a customer account to generate.</p>}
              {!authLoading && user && userRole !== 'customer' && <p className="mt-3 text-sm text-amber-800">Virtual Try-On is only available to customer accounts.</p>}
              <p className="mt-4 border-t border-gray-100 pt-4 text-xs leading-5 text-gray-500">Privacy: your photo is held temporarily in memory for a request and is not saved by Oryanta. If paid Gemini image generation is enabled on the backend, your photo and the selected product image are sent to Google for processing.</p>
            </section>

            {result && (
              <section className="rounded-3xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">AI-generated preview</p>
                    <h2 className="mt-1 text-lg font-semibold text-gray-900">Your result</h2>
                  </div>
                  <a href={result} download="oryanta-virtual-try-on.png" className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-50"><Download size={16} /> Download</a>
                </div>
                <img src={result} alt="AI-generated virtual try-on preview" className="max-h-[520px] w-full rounded-2xl bg-gray-50 object-contain" />
                <p className="mt-3 text-xs leading-5 text-gray-500">AI-generated preview. Garment fit, color details, and identity preservation may not be exact.</p>
                <button type="button" onClick={handleGenerate} disabled={generating} className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-gray-800 hover:text-black disabled:opacity-50"><RefreshCw size={15} /> Try again</button>
              </section>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default TryOn;