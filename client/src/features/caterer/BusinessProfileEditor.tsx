import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  FileCheck,
  Image as ImageIcon,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import {
  CATERER_PROFILE_CONSTRAINTS,
  CITIES,
  CUISINES,
  EVENT_TYPES,
  MEAL_TYPES,
  catererProfileSchema,
  type CatererProfileInput,
  type City,
  type Cuisine,
  type EventType,
  type MealType,
} from '@caterconnect/shared';

import { buttonClasses } from '../../components/ui/buttonStyles';
import { ApiError } from '../../lib/api';
import {
  deleteCatererImage,
  fetchOwnCatererProfile,
  resubmitCatererProfile,
  updateOwnCatererProfile,
  uploadCatererImage,
  type OwnCatererProfile,
} from '../../lib/caterers';

interface PackageFormItem {
  id: string;
  name: string;
  pricePerPlate?: number | '';
  highlights: string[];
  newHighlight: string;
}

export function BusinessProfileEditor() {
  const navigate = useNavigate();

  // Profile Data State
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [profile, setProfile] = useState<OwnCatererProfile | null>(null);

  // Form Fields State
  const [businessName, setBusinessName] = useState('');
  const [tagline, setTagline] = useState('');
  const [intro, setIntro] = useState('');
  const [baseCity, setBaseCity] = useState<City>('Mumbai');
  const [serviceAreas, setServiceAreas] = useState<City[]>([]);
  const [cuisines, setCuisines] = useState<Cuisine[]>([]);
  const [eventTypes, setEventTypes] = useState<EventType[]>([]);
  const [mealTypes, setMealTypes] = useState<MealType[]>([]);
  const [capacityMin, setCapacityMin] = useState<number | ''>('');
  const [capacityMax, setCapacityMax] = useState<number | ''>('');
  const [priceMinPp, setPriceMinPp] = useState<number | ''>('');
  const [priceMaxPp, setPriceMaxPp] = useState<number | ''>('');
  const [advanceNoticeDays, setAdvanceNoticeDays] = useState<number | ''>('');
  const [packages, setPackages] = useState<PackageFormItem[]>([]);
  const [imagePath, setImagePath] = useState<string | null>(null);

  // Image Uploading State
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Status & Feedback State
  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resubmitting, setResubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [showDiscardModal, setShowDiscardModal] = useState(false);

  // Load existing profile on mount
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError(null);

    fetchOwnCatererProfile(controller.signal)
      .then((data) => {
        setProfile(data);
        setBusinessName(data.businessName || '');
        setTagline(data.tagline || '');
        setIntro(data.intro || '');
        setBaseCity((data.baseCity as City) || 'Mumbai');
        setServiceAreas((data.serviceAreas as City[]) || []);
        setCuisines((data.cuisines as Cuisine[]) || []);
        setEventTypes((data.eventTypes as EventType[]) || []);
        setMealTypes((data.mealTypes as MealType[]) || []);
        setCapacityMin(data.capacityMin != null ? data.capacityMin : '');
        setCapacityMax(data.capacityMax != null ? data.capacityMax : '');
        setPriceMinPp(data.priceMinPp != null ? data.priceMinPp : '');
        setPriceMaxPp(data.priceMaxPp != null ? data.priceMaxPp : '');
        setAdvanceNoticeDays(data.advanceNoticeDays != null ? data.advanceNoticeDays : '');
        setImagePath(data.imagePath);

        const loadedPackages: PackageFormItem[] = (data.packages || []).map((pkg, i) => ({
          id: `pkg-${i}-${Date.now()}`,
          name: pkg.name,
          pricePerPlate: typeof pkg.pricePerPlate === 'number' ? pkg.pricePerPlate : '',
          highlights: pkg.highlights ? [...pkg.highlights] : [],
          newHighlight: '',
        }));
        setPackages(loadedPackages);
        setIsDirty(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load caterer profile.');
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, []);

  // Prevent accidental navigation with unsaved changes
  useEffect(() => {
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      if (isDirty) {
        e.preventDefault();
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  function markDirty() {
    setIsDirty(true);
    setFormSuccess(null);
  }

  // Toggle helper for multi-select arrays
  function toggleSelection<T>(list: T[], item: T, setter: (next: T[]) => void) {
    markDirty();
    setter(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  }

  // Package handlers
  function handleAddPackage() {
    if (packages.length >= CATERER_PROFILE_CONSTRAINTS.maxPackages) return;
    markDirty();
    setPackages((prev) => [
      ...prev,
      {
        id: `pkg-${Date.now()}`,
        name: '',
        pricePerPlate: '',
        highlights: [],
        newHighlight: '',
      },
    ]);
  }

  function handleRemovePackage(id: string) {
    markDirty();
    setPackages((prev) => prev.filter((p) => p.id !== id));
  }

  function handleUpdatePackageField(id: string, field: 'name' | 'pricePerPlate', value: string | number) {
    markDirty();
    setPackages((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        if (field === 'pricePerPlate') {
          const num = value === '' ? '' : Math.max(0, Number(value));
          return { ...p, pricePerPlate: num };
        }
        return { ...p, name: String(value) };
      })
    );
  }

  function handleAddHighlight(id: string) {
    markDirty();
    setPackages((prev) =>
      prev.map((p) => {
        if (p.id !== id || !p.newHighlight.trim()) return p;
        if (p.highlights.length >= CATERER_PROFILE_CONSTRAINTS.packageHighlightsMax) return p;
        return {
          ...p,
          highlights: [...p.highlights, p.newHighlight.trim()],
          newHighlight: '',
        };
      })
    );
  }

  function handleRemoveHighlight(id: string, index: number) {
    markDirty();
    setPackages((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        return {
          ...p,
          highlights: p.highlights.filter((_, i) => i !== index),
        };
      })
    );
  }

  // Image Upload Handler
  async function handleImageFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setImageError(null);

    // Validate size (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      setImageError('Image file size exceeds the 5 MB limit.');
      return;
    }

    // Validate type
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setImageError('Only JPEG, PNG, and WebP images are supported.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const base64Data = reader.result as string;
      try {
        setUploadingImage(true);
        const { imagePath: uploadedPath } = await uploadCatererImage(base64Data);
        setImagePath(uploadedPath);
        markDirty();
        setFormSuccess('Image uploaded successfully!');
      } catch (err) {
        setImageError(err instanceof Error ? err.message : 'Failed to upload image.');
      } finally {
        setUploadingImage(false);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleRemoveImage() {
    if (!window.confirm('Remove cover image from your business profile?')) return;
    try {
      setUploadingImage(true);
      await deleteCatererImage();
      setImagePath(null);
      markDirty();
      setFormSuccess('Cover image removed.');
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Failed to delete image.');
    } finally {
      setUploadingImage(false);
    }
  }

  // Resubmit Profile Handler (when suspended)
  async function handleResubmit() {
    try {
      setResubmitting(true);
      const updated = await resubmitCatererProfile();
      setProfile(updated);
      setFormSuccess('Your profile has been resubmitted for admin moderation review.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to resubmit profile.');
    } finally {
      setResubmitting(false);
    }
  }

  // Submit Profile Form
  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    setFieldErrors({});

    // Ensure capacity is entered
    if (capacityMin === '' || capacityMax === '') {
      setFieldErrors({
        capacityMin: capacityMin === '' ? ['Minimum capacity is required.'] : [],
        capacityMax: capacityMax === '' ? ['Maximum capacity is required.'] : [],
      });
      setFormError('Please specify your guest capacity range (minimum and maximum guests).');
      return;
    }

    const payload: CatererProfileInput = {
      businessName: businessName.trim(),
      tagline: tagline.trim() || null,
      intro: intro.trim() || null,
      baseCity,
      serviceAreas,
      cuisines,
      eventTypes,
      mealTypes,
      capacityMin: Number(capacityMin),
      capacityMax: Number(capacityMax),
      priceMinPp: priceMinPp !== '' ? Number(priceMinPp) : null,
      priceMaxPp: priceMaxPp !== '' ? Number(priceMaxPp) : null,
      advanceNoticeDays: advanceNoticeDays !== '' ? Number(advanceNoticeDays) : null,
      imagePath: imagePath || null,
      packages: packages
        .filter((p) => p.name.trim() !== '')
        .map((p) => ({
          name: p.name.trim(),
          pricePerPlate: p.pricePerPlate !== '' ? Number(p.pricePerPlate) : undefined,
          highlights: p.highlights.length > 0 ? p.highlights : undefined,
        })),
    };

    const parsed = catererProfileSchema.safeParse(payload);
    if (!parsed.success) {
      const flattened = parsed.error.flatten().fieldErrors as Record<string, string[]>;
      setFieldErrors(flattened);
      setFormError('Please resolve the errors highlighted below.');
      return;
    }

    try {
      setSaving(true);
      const updated = await updateOwnCatererProfile(parsed.data);
      setProfile(updated);
      setIsDirty(false);
      setFormSuccess('Business profile saved successfully!');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err instanceof ApiError && err.status === 400 && err.details) {
        setFieldErrors(err.details as Record<string, string[]>);
      }
      setFormError(err instanceof Error ? err.message : 'Failed to update business profile.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  }

  function handleCancel() {
    if (isDirty) {
      setShowDiscardModal(true);
    } else {
      navigate('/dashboard');
    }
  }

  if (loading) {
    return (
      <div className="container-app py-16 text-center">
        <Loader2 className="mx-auto animate-spin text-primary" size={36} />
        <p className="mt-3 text-sm text-ink-muted">Loading your business profile editor…</p>
      </div>
    );
  }

  if (loadError || !profile) {
    return (
      <div className="container-app py-16 text-center max-w-lg mx-auto">
        <div className="rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-8 shadow-card">
          <AlertCircle size={36} className="mx-auto text-danger mb-3" />
          <h2 className="font-display text-xl font-semibold text-ink">Unable to Load Profile</h2>
          <p className="mt-2 text-sm text-ink-muted">{loadError ?? 'Profile data not found.'}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className={`${buttonClasses('primary', 'sm')} mt-4`}
          >
            Retry Loading
          </button>
        </div>
      </div>
    );
  }

  const errorFor = (field: string) => fieldErrors[field]?.[0];

  return (
    <div className="container-app max-w-4xl py-10 sm:py-12 space-y-8">
      {/* Top Navigation & Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={handleCancel}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline mb-2 cursor-pointer"
          >
            <ArrowLeft size={14} /> Back to Dashboard
          </button>
          <h1 className="heading-display text-2xl sm:text-3xl text-ink">
            Business Profile &amp; Settings
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted mt-1">
            Configure your catering business, capacities, menu specialties, and service coverage.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleCancel}
            className={`${buttonClasses('secondary', 'sm')} cursor-pointer`}
          >
            Cancel
          </button>
          <button
            type="submit"
            form="profile-form"
            disabled={saving}
            className={`${buttonClasses('primary', 'sm')} cursor-pointer`}
          >
            {saving ? (
              <>
                <Loader2 size={16} className="animate-spin" /> Saving…
              </>
            ) : (
              'Save Profile'
            )}
          </button>
        </div>
      </div>

      {/* Profile Strength & Completion Card */}
      <div
        className="rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-5 shadow-card space-y-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-ink flex items-center gap-2">
              <Sparkles size={16} className="text-primary" />
              Profile Strength
            </h2>
            <p className="text-xs text-ink-muted">
              Complete all details to maximize visibility in customer recommendations.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-ink-muted">Profile Completion: {profile.profileCompletion ?? 0}%</span>
          </div>
        </div>

        {/* Progress bar */}
        <div
          className="h-2 rounded-full overflow-hidden"
          style={{ backgroundColor: 'var(--color-surface-hover)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${profile.profileCompletion ?? 0}%`,
              backgroundColor:
                (profile.profileCompletion ?? 0) >= 80
                  ? 'var(--color-success)'
                  : (profile.profileCompletion ?? 0) >= 50
                    ? 'var(--color-accent)'
                    : 'var(--color-danger)',
            }}
          />
        </div>

        {/* Checklist */}
        {profile.profileChecklist && profile.profileChecklist.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-2 border-t border-line/60">
            {profile.profileChecklist.map((item) => (
              <div
                key={item.key}
                className={`flex items-center gap-2 text-xs ${
                  item.completed ? 'text-secondary-600' : 'text-ink-muted'
                }`}
              >
                <CheckCircle2
                  size={14}
                  className={item.completed ? 'text-secondary-600' : 'text-ink-muted/40'}
                />
                <span className={item.completed ? 'line-through opacity-70' : ''}>
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Moderation Status Banner */}
      {profile.moderationStatus === 'PENDING_REVIEW' && (
        <div
          role="status"
          className="rounded-[var(--radius-md)] border p-4 text-sm flex items-start gap-3"
          style={{ borderColor: 'rgba(202,138,4,0.35)', backgroundColor: 'rgba(202,138,4,0.08)' }}
        >
          <AlertTriangle className="text-accent-600 shrink-0 mt-0.5" size={20} />
          <div>
            <strong className="font-semibold text-accent-600 block">
              Profile Under Review (Pending Moderation)
            </strong>
            <p className="mt-0.5 text-xs text-ink-muted">
              Your profile is currently awaiting review by our platform administration team. You can continue updating your information; your approved profile will automatically be featured in customer recommendations.
            </p>
          </div>
        </div>
      )}

      {profile.moderationStatus === 'SUSPENDED' && (
        <div
          role="alert"
          className="rounded-[var(--radius-md)] border p-4 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{ borderColor: 'rgba(220,38,38,0.35)', backgroundColor: 'rgba(220,38,38,0.08)' }}
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="text-danger shrink-0 mt-0.5" size={20} />
            <div>
              <strong className="font-semibold text-danger block">
                Profile Suspended / Changes Requested
              </strong>
              <p className="mt-0.5 text-xs text-ink-muted">
                {profile.moderationReason
                  ? `Moderator reason: "${profile.moderationReason}".`
                  : 'Your profile has been suspended by an administrator.'}
                {' '}Please update your profile details and resubmit for review.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResubmit}
            disabled={resubmitting}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-sm)] bg-danger px-3.5 text-xs font-semibold text-white hover:bg-danger/90 shrink-0 cursor-pointer"
          >
            {resubmitting ? (
              <>
                <Loader2 size={14} className="animate-spin" /> Submitting…
              </>
            ) : (
              <>
                <RefreshCw size={14} /> Resubmit for Review
              </>
            )}
          </button>
        </div>
      )}

      {profile.moderationStatus === 'APPROVED' && (
        <div
          role="status"
          className="rounded-[var(--radius-md)] border p-3 text-xs flex items-center justify-between gap-2"
          style={{ borderColor: 'rgba(22,163,74,0.3)', backgroundColor: 'rgba(22,163,74,0.08)' }}
        >
          <div className="flex items-center gap-2 text-secondary-600 font-medium">
            <CheckCircle2 size={16} />
            <span>Profile approved and active in public recommendations.</span>
          </div>
          <Link
            to={`/caterers/${profile.id}`}
            className="text-primary font-semibold hover:underline shrink-0"
          >
            View Public Profile &rarr;
          </Link>
        </div>
      )}

      {/* Feedback Banners */}
      {formSuccess && (
        <div
          role="alert"
          className="rounded-[var(--radius-md)] border p-4 text-sm flex items-center justify-between gap-2"
          style={{ borderColor: 'rgba(22,163,74,0.35)', backgroundColor: 'rgba(22,163,74,0.1)' }}
        >
          <div className="flex items-center gap-2 text-secondary-600 font-medium">
            <CheckCircle2 size={18} />
            <span>{formSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setFormSuccess(null)}
            className="text-ink-muted hover:text-ink cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="rounded-[var(--radius-md)] border p-4 text-sm flex items-center justify-between gap-2"
          style={{ borderColor: 'rgba(220,38,38,0.35)', backgroundColor: 'rgba(220,38,38,0.08)' }}
        >
          <div className="flex items-center gap-2 text-danger font-medium">
            <AlertCircle size={18} />
            <span>{formError}</span>
          </div>
          <button
            type="button"
            onClick={() => setFormError(null)}
            className="text-ink-muted hover:text-ink cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Main Profile Form */}
      <form id="profile-form" onSubmit={handleSubmit} className="space-y-8" noValidate>
        {/* Section 1: Basic Information */}
        <section
          aria-labelledby="basic-info-heading"
          className="rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-6 sm:p-8 shadow-card space-y-6"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-line">
            <Building2 size={20} className="text-primary" />
            <h2 id="basic-info-heading" className="font-display text-lg font-semibold text-ink">
              1. Basic Information
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="businessName" className="block text-xs font-semibold text-ink mb-1.5">
                Business Name <span className="text-danger">*</span>
              </label>
              <input
                id="businessName"
                type="text"
                value={businessName}
                onChange={(e) => {
                  markDirty();
                  setBusinessName(e.target.value);
                }}
                className="input-base"
                placeholder="e.g. Royal Rajputana Caterers"
                aria-invalid={Boolean(errorFor('businessName'))}
              />
              {errorFor('businessName') && (
                <p className="mt-1.5 text-xs text-danger">{errorFor('businessName')}</p>
              )}
            </div>

            <div>
              <label htmlFor="baseCity" className="block text-xs font-semibold text-ink mb-1.5">
                Primary Base City <span className="text-danger">*</span>
              </label>
              <select
                id="baseCity"
                value={baseCity}
                onChange={(e) => {
                  markDirty();
                  setBaseCity(e.target.value as City);
                }}
                className="input-base"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-ink-muted">
                Your kitchen headquarters. Automatically included in matching event discovery.
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="tagline" className="block text-xs font-semibold text-ink mb-1.5">
              Tagline / Catchphrase
            </label>
            <input
              id="tagline"
              type="text"
              value={tagline}
              onChange={(e) => {
                markDirty();
                setTagline(e.target.value);
              }}
              maxLength={CATERER_PROFILE_CONSTRAINTS.taglineMax}
              className="input-base"
              placeholder="e.g. Authentic Awadhi Dum Pukht &amp; Royal Wedding Banquets"
            />
            <div className="mt-1 flex justify-between text-[11px] text-ink-muted">
              <span>Short punchy summary displayed on your recommendation card.</span>
              <span>{tagline.length}/{CATERER_PROFILE_CONSTRAINTS.taglineMax}</span>
            </div>
            {errorFor('tagline') && (
              <p className="mt-1 text-xs text-danger">{errorFor('tagline')}</p>
            )}
          </div>

          <div>
            <label htmlFor="intro" className="block text-xs font-semibold text-ink mb-1.5">
              Business Introduction &amp; Culinary Bio
            </label>
            <textarea
              id="intro"
              rows={4}
              value={intro}
              onChange={(e) => {
                markDirty();
                setIntro(e.target.value);
              }}
              maxLength={CATERER_PROFILE_CONSTRAINTS.introMax}
              className="input-base resize-y"
              placeholder="Tell clients about your specialty dishes, team of chefs, decades of event experience, hygiene standards, and live counters…"
            />
            <div className="mt-1 flex justify-between text-[11px] text-ink-muted">
              <span>Full description displayed on your public profile page.</span>
              <span>{intro.length}/{CATERER_PROFILE_CONSTRAINTS.introMax}</span>
            </div>
            {errorFor('intro') && <p className="mt-1 text-xs text-danger">{errorFor('intro')}</p>}
          </div>
        </section>

        {/* Section 2: Capacity & Pricing */}
        <section
          aria-labelledby="capacity-pricing-heading"
          className="rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-6 sm:p-8 shadow-card space-y-6"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-line">
            <UtensilsCrossed size={20} className="text-primary" />
            <h2 id="capacity-pricing-heading" className="font-display text-lg font-semibold text-ink">
              2. Guest Capacity &amp; Pricing
            </h2>
          </div>

          {/* Guest Capacity */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-ink">
              Guest Capacity Range <span className="text-danger">*</span>
            </span>
            <p className="text-xs text-ink-muted">
              Events with guest counts within this range will be eligible for your catering services.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="capacityMin" className="block text-[11px] text-ink-muted mb-1">
                  Minimum Guests
                </label>
                <input
                  id="capacityMin"
                  type="number"
                  min={1}
                  max={5000}
                  value={capacityMin}
                  onChange={(e) => {
                    markDirty();
                    setCapacityMin(e.target.value === '' ? '' : Math.max(1, Number(e.target.value)));
                  }}
                  className="input-base"
                  placeholder="e.g. 50"
                  aria-invalid={Boolean(errorFor('capacityMin'))}
                />
                {errorFor('capacityMin') && (
                  <p className="mt-1 text-xs text-danger">{errorFor('capacityMin')}</p>
                )}
              </div>

              <div>
                <label htmlFor="capacityMax" className="block text-[11px] text-ink-muted mb-1">
                  Maximum Guests
                </label>
                <input
                  id="capacityMax"
                  type="number"
                  min={1}
                  max={5000}
                  value={capacityMax}
                  onChange={(e) => {
                    markDirty();
                    setCapacityMax(e.target.value === '' ? '' : Math.max(1, Number(e.target.value)));
                  }}
                  className="input-base"
                  placeholder="e.g. 1000"
                  aria-invalid={Boolean(errorFor('capacityMax'))}
                />
                {errorFor('capacityMax') && (
                  <p className="mt-1 text-xs text-danger">{errorFor('capacityMax')}</p>
                )}
              </div>
            </div>
          </div>

          {/* Price Range per Plate */}
          <div className="space-y-2 pt-2 border-t border-line/60">
            <span className="block text-xs font-semibold text-ink">
              Estimated Price Range Per Plate (₹)
            </span>
            <p className="text-xs text-ink-muted">
              Used to calculate budget fit against customer budgets in recommendation rankings.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="priceMinPp" className="block text-[11px] text-ink-muted mb-1">
                  Starting Price / Plate (₹)
                </label>
                <input
                  id="priceMinPp"
                  type="number"
                  min={0}
                  max={100000}
                  value={priceMinPp}
                  onChange={(e) => {
                    markDirty();
                    setPriceMinPp(e.target.value === '' ? '' : Math.max(0, Number(e.target.value)));
                  }}
                  className="input-base"
                  placeholder="e.g. 350"
                />
                {errorFor('priceMinPp') && (
                  <p className="mt-1 text-xs text-danger">{errorFor('priceMinPp')}</p>
                )}
              </div>

              <div>
                <label htmlFor="priceMaxPp" className="block text-[11px] text-ink-muted mb-1">
                  Top-end Price / Plate (₹)
                </label>
                <input
                  id="priceMaxPp"
                  type="number"
                  min={0}
                  max={100000}
                  value={priceMaxPp}
                  onChange={(e) => {
                    markDirty();
                    setPriceMaxPp(e.target.value === '' ? '' : Math.max(0, Number(e.target.value)));
                  }}
                  className="input-base"
                  placeholder="e.g. 900"
                />
                {errorFor('priceMaxPp') && (
                  <p className="mt-1 text-xs text-danger">{errorFor('priceMaxPp')}</p>
                )}
              </div>
            </div>
          </div>

          {/* Advance Booking Notice */}
          <div className="pt-2 border-t border-line/60">
            <label htmlFor="advanceNoticeDays" className="block text-xs font-semibold text-ink mb-1">
              Minimum Advance Booking Notice (Days)
            </label>
            <div className="max-w-xs">
              <input
                id="advanceNoticeDays"
                type="number"
                min={0}
                max={365}
                value={advanceNoticeDays}
                onChange={(e) => {
                  markDirty();
                  setAdvanceNoticeDays(e.target.value === '' ? '' : Math.max(0, Number(e.target.value)));
                }}
                className="input-base"
                placeholder="e.g. 3 days"
              />
            </div>
            <p className="mt-1 text-[11px] text-ink-muted">
              How many days in advance a customer must book before the event date.
            </p>
            {errorFor('advanceNoticeDays') && (
              <p className="mt-1 text-xs text-danger">{errorFor('advanceNoticeDays')}</p>
            )}
          </div>
        </section>

        {/* Section 3: Service Areas & Cuisines */}
        <section
          aria-labelledby="coverage-cuisines-heading"
          className="rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-6 sm:p-8 shadow-card space-y-6"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-line">
            <Sparkles size={20} className="text-primary" />
            <h2 id="coverage-cuisines-heading" className="font-display text-lg font-semibold text-ink">
              3. Service Areas &amp; Culinary Specialties
            </h2>
          </div>

          {/* Service Areas */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="block text-xs font-semibold text-ink">
                Additional Service Areas (Cities)
              </span>
              <span className="text-[11px] text-ink-muted">
                {serviceAreas.length} selected
              </span>
            </div>
            <p className="text-xs text-ink-muted mb-3">
              Cities other than your base city ({baseCity}) where you travel to cater events.
            </p>
            <div className="flex flex-wrap gap-2">
              {CITIES.map((city) => {
                const isBase = city === baseCity;
                const isSelected = serviceAreas.includes(city) || isBase;
                return (
                  <button
                    key={city}
                    type="button"
                    disabled={isBase}
                    onClick={() => toggleSelection(serviceAreas, city, setServiceAreas)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-primary text-canvas border border-primary font-semibold shadow-soft'
                        : 'border border-line bg-[var(--color-surface)] text-ink-muted hover:border-line-strong hover:text-ink'
                    } ${isBase ? 'opacity-80 cursor-default' : ''}`}
                  >
                    {isSelected && <Check size={12} />}
                    {city} {isBase && '(Base)'}
                  </button>
                );
              })}
            </div>
            {errorFor('serviceAreas') && (
              <p className="mt-2 text-xs text-danger">{errorFor('serviceAreas')}</p>
            )}
          </div>

          {/* Supported Cuisines */}
          <div className="pt-4 border-t border-line/60">
            <div className="flex items-center justify-between mb-1.5">
              <span className="block text-xs font-semibold text-ink">
                Specialty Cuisines <span className="text-danger">*</span>
              </span>
              <span className="text-[11px] text-ink-muted">{cuisines.length} selected</span>
            </div>
            <p className="text-xs text-ink-muted mb-3">
              Cuisines your kitchen prepares. Versatile caterers score higher in match rankings.
            </p>
            <div className="flex flex-wrap gap-2">
              {CUISINES.map((cuisine) => {
                const isSelected = cuisines.includes(cuisine);
                return (
                  <button
                    key={cuisine}
                    type="button"
                    onClick={() => toggleSelection(cuisines, cuisine, setCuisines)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-primary text-canvas border border-primary font-semibold shadow-soft'
                        : 'border border-line bg-[var(--color-surface)] text-ink-muted hover:border-line-strong hover:text-ink'
                    }`}
                  >
                    {isSelected && <Check size={12} />}
                    {cuisine}
                  </button>
                );
              })}
            </div>
            {errorFor('cuisines') && (
              <p className="mt-2 text-xs text-danger">{errorFor('cuisines')}</p>
            )}
          </div>

          {/* Event Types */}
          <div className="pt-4 border-t border-line/60">
            <div className="flex items-center justify-between mb-1.5">
              <span className="block text-xs font-semibold text-ink">
                Event Types Supported
              </span>
              <span className="text-[11px] text-ink-muted">{eventTypes.length} selected</span>
            </div>
            <p className="text-xs text-ink-muted mb-3">
              Types of gatherings and celebrations you cater.
            </p>
            <div className="flex flex-wrap gap-2">
              {EVENT_TYPES.map((eventType) => {
                const isSelected = eventTypes.includes(eventType);
                return (
                  <button
                    key={eventType}
                    type="button"
                    onClick={() => toggleSelection(eventTypes, eventType, setEventTypes)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-primary text-canvas border border-primary font-semibold shadow-soft'
                        : 'border border-line bg-[var(--color-surface)] text-ink-muted hover:border-line-strong hover:text-ink'
                    }`}
                  >
                    {isSelected && <Check size={12} />}
                    {eventType}
                  </button>
                );
              })}
            </div>
            {errorFor('eventTypes') && (
              <p className="mt-2 text-xs text-danger">{errorFor('eventTypes')}</p>
            )}
          </div>

          {/* Meal Types */}
          <div className="pt-4 border-t border-line/60">
            <div className="flex items-center justify-between mb-1.5">
              <span className="block text-xs font-semibold text-ink">
                Dietary &amp; Meal Types
              </span>
              <span className="text-[11px] text-ink-muted">{mealTypes.length} selected</span>
            </div>
            <p className="text-xs text-ink-muted mb-3">
              Dietary restrictions and meal styles your team caters for.
            </p>
            <div className="flex flex-wrap gap-2">
              {MEAL_TYPES.map((mealType) => {
                const isSelected = mealTypes.includes(mealType);
                return (
                  <button
                    key={mealType}
                    type="button"
                    onClick={() => toggleSelection(mealTypes, mealType, setMealTypes)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-primary text-canvas border border-primary font-semibold shadow-soft'
                        : 'border border-line bg-[var(--color-surface)] text-ink-muted hover:border-line-strong hover:text-ink'
                    }`}
                  >
                    {isSelected && <Check size={12} />}
                    {mealType}
                  </button>
                );
              })}
            </div>
            {errorFor('mealTypes') && (
              <p className="mt-2 text-xs text-danger">{errorFor('mealTypes')}</p>
            )}
          </div>
        </section>

        {/* Section 4: Cover Photograph & Branding */}
        <section
          aria-labelledby="image-heading"
          className="rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-6 sm:p-8 shadow-card space-y-6"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-line">
            <ImageIcon size={20} className="text-primary" />
            <h2 id="image-heading" className="font-display text-lg font-semibold text-ink">
              4. Business &amp; Food Cover Image
            </h2>
          </div>

          <p className="text-xs text-ink-muted">
            Upload an authentic photograph of your signature food presentation, buffet setup, or catering team. Supported formats: JPEG, PNG, WebP (max 5 MB).
          </p>

          {imageError && (
            <div className="p-3 text-xs rounded-[var(--radius-sm)] border border-danger/40 bg-danger-50 text-danger flex items-center gap-2">
              <AlertCircle size={16} />
              <span>{imageError}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center gap-6">
            {/* Image Preview Box */}
            <div
              className="relative w-full sm:w-64 h-44 rounded-[var(--radius-md)] border border-line overflow-hidden bg-[var(--color-surface)] flex items-center justify-center shrink-0"
            >
              {imagePath ? (
                <img
                  src={imagePath}
                  alt={`${businessName} cover`}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-ink-muted p-4 text-center">
                  <ImageIcon size={32} className="opacity-40 mb-1" />
                  <span className="text-xs">No cover image uploaded</span>
                </div>
              )}

              {uploadingImage && (
                <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center text-white text-xs gap-2">
                  <Loader2 size={18} className="animate-spin text-primary" /> Uploading…
                </div>
              )}
            </div>

            {/* Upload & Action Controls */}
            <div className="space-y-3 w-full sm:w-auto">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={handleImageFileChange}
              />
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => fileInputRef.current?.click()}
                  className={`${buttonClasses('secondary', 'sm')} cursor-pointer`}
                >
                  <Upload size={14} />
                  {imagePath ? 'Replace Image' : 'Upload Image'}
                </button>

                {imagePath && (
                  <button
                    type="button"
                    disabled={uploadingImage}
                    onClick={handleRemoveImage}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-sm)] border border-danger/40 px-3.5 text-xs font-semibold text-danger hover:bg-danger-50 transition-colors cursor-pointer"
                  >
                    <Trash2 size={14} /> Remove Image
                  </button>
                )}
              </div>
              <p className="text-[11px] text-ink-muted max-w-sm">
                Files are validated for security and stored securely with unique filenames.
              </p>
            </div>
          </div>
        </section>

        {/* Section 5: Sample Menus & Packages */}
        <section
          aria-labelledby="packages-heading"
          className="rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-6 sm:p-8 shadow-card space-y-6"
        >
          <div className="flex items-center justify-between pb-3 border-b border-line">
            <div className="flex items-center gap-2">
              <FileCheck size={20} className="text-primary" />
              <h2 id="packages-heading" className="font-display text-lg font-semibold text-ink">
                5. Sample Menus &amp; Packages
              </h2>
            </div>
            <button
              type="button"
              onClick={handleAddPackage}
              disabled={packages.length >= CATERER_PROFILE_CONSTRAINTS.maxPackages}
              className={`${buttonClasses('secondary', 'sm')} text-xs cursor-pointer`}
            >
              <Plus size={14} /> Add Package
            </button>
          </div>

          <p className="text-xs text-ink-muted">
            Showcase pre-priced menu options (e.g. Traditional Feast, Executive Buffet) with dish highlights to attract prospective clients.
          </p>

          {packages.length === 0 ? (
            <div className="rounded-[var(--radius-md)] border border-line bg-[var(--color-surface)] p-8 text-center">
              <p className="text-xs text-ink-muted">No sample packages added yet.</p>
              <button
                type="button"
                onClick={handleAddPackage}
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                <Plus size={14} /> Add your first catering package
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {packages.map((pkg, index) => (
                <div
                  key={pkg.id}
                  className="rounded-[var(--radius-md)] border border-line bg-[var(--color-surface)] p-5 space-y-4 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-primary uppercase tracking-wider">
                      Package #{index + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemovePackage(pkg.id)}
                      className="text-ink-muted hover:text-danger text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 size={14} /> Remove
                    </button>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] text-ink-muted mb-1">
                        Package Name <span className="text-danger">*</span>
                      </label>
                      <input
                        type="text"
                        value={pkg.name}
                        onChange={(e) => handleUpdatePackageField(pkg.id, 'name', e.target.value)}
                        placeholder="e.g. Grand Wedding Buffet"
                        className="input-base"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-ink-muted mb-1">
                        Price Per Plate (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={pkg.pricePerPlate}
                        onChange={(e) =>
                          handleUpdatePackageField(pkg.id, 'pricePerPlate', e.target.value)
                        }
                        placeholder="e.g. 650"
                        className="input-base"
                      />
                    </div>
                  </div>

                  {/* Highlights chips */}
                  <div className="space-y-2">
                    <label className="block text-[11px] text-ink-muted">
                      Highlights &amp; Key Inclusions (up to 8)
                    </label>

                    <div className="flex flex-wrap gap-1.5">
                      {pkg.highlights.map((highlight, hIdx) => (
                        <span
                          key={hIdx}
                          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium border border-line bg-[var(--color-surface-raised)] text-ink"
                        >
                          {highlight}
                          <button
                            type="button"
                            onClick={() => handleRemoveHighlight(pkg.id, hIdx)}
                            className="text-ink-muted hover:text-danger cursor-pointer"
                          >
                            <X size={12} />
                          </button>
                        </span>
                      ))}
                    </div>

                    {pkg.highlights.length < CATERER_PROFILE_CONSTRAINTS.packageHighlightsMax && (
                      <div className="flex items-center gap-2 max-w-sm pt-1">
                        <input
                          type="text"
                          value={pkg.newHighlight}
                          onChange={(e) => {
                            setPackages((prev) =>
                              prev.map((p) =>
                                p.id === pkg.id ? { ...p, newHighlight: e.target.value } : p
                              )
                            );
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddHighlight(pkg.id);
                            }
                          }}
                          placeholder="e.g. 3 Starters, 1 Live Counter"
                          className="input-base py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddHighlight(pkg.id)}
                          className={`${buttonClasses('secondary', 'sm')} py-1 text-xs shrink-0 cursor-pointer`}
                        >
                          Add
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Form Bottom Save Action */}
        <div className="flex items-center justify-between pt-4 border-t border-line">
          <button
            type="button"
            onClick={handleCancel}
            className={`${buttonClasses('secondary', 'md')} cursor-pointer`}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className={`${buttonClasses('primary', 'md')} cursor-pointer`}
          >
            {saving ? (
              <>
                <Loader2 size={18} className="animate-spin" /> Saving Profile…
              </>
            ) : (
              'Save & Complete Profile'
            )}
          </button>
        </div>
      </form>

      {/* Discard Unsaved Changes Modal */}
      {showDiscardModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="discard-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
        >
          <div className="rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-6 shadow-pop max-w-md w-full space-y-4">
            <h2 id="discard-title" className="font-display text-lg font-semibold text-ink">
              Discard Unsaved Changes?
            </h2>
            <p className="text-xs text-ink-muted leading-relaxed">
              You have modified your business profile settings. If you leave now, any unsaved adjustments will be lost.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowDiscardModal(false)}
                className={`${buttonClasses('secondary', 'sm')} cursor-pointer`}
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDiscardModal(false);
                  navigate('/dashboard');
                }}
                className={`${buttonClasses('danger', 'sm')} cursor-pointer`}
              >
                Discard &amp; Exit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
