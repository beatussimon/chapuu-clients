import { useState, useRef } from 'react';
import { useAppStore } from '../store/useStore';
import apiClient from '../api/client';
import toast from 'react-hot-toast';
import useInfiniteScroll from '../hooks/useInfiniteScroll';
import { Search, UserCheck, Store, MapPin, Phone, Mail, Upload, Plus, X, ArrowRight, RefreshCcw, Image as ImageIcon, ClipboardList } from 'lucide-react';

export default function StaffPortal() {
  const { userRole } = useAppStore();
  const [activeTab, setActiveTab] = useState('REGISTER');

  // Lookup State
  const [searchUsername, setSearchUsername] = useState('');
  const [foundUser, setFoundUser] = useState(null);
  const [isSearching, setIsSearching] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    store_name: '',
    store_type: 'RESTAURANT',
    location: '',
    latitude: '',
    longitude: '',
    directions: '',
    contact_phone: '',
    contact_email: '',
    estimated_customer_base: '',
    service_quality_rating: 'MID',
    staff_notes: '',
    trial_period_days: 0,
  });
  const [venuePhotos, setVenuePhotos] = useState([]); // Array of File objects
  const [existingPhotos, setExistingPhotos] = useState([]); // Array of existing photos
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Submissions State
  const {
    items: submissions, isLoading: isLoadingSubmissions, isLoadingMore, hasMore, loadMore,
    error: submissionsError, refresh: retrySubmissions, count: submissionCount,
  } = useInfiniteScroll('/seller-applications/', {}, activeTab === 'SUBMISSIONS');

  // Edit Mode State
  const [editAppId, setEditAppId] = useState(null);
  const fileInputRef = useRef(null);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchUsername.trim()) return;
    setIsSearching(true);
    setFoundUser(null);
    try {
      const res = await apiClient.get('/seller-applications/lookup_user/', { params: { q: searchUsername.trim() } });
      setFoundUser(res.data);
      setFormData(prev => ({ ...prev, contact_phone: res.data.phone_number || '', contact_email: res.data.email || '' }));
    } catch (err) {
      toast.error(err.response?.data?.error || "User not found");
    } finally {
      setIsSearching(false);
    }
  };

  const handleFormChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleGeolocate = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation not supported by browser");
      return;
    }
    toast.loading("Locating...", { id: "geo" });
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setFormData(prev => ({
          ...prev,
          latitude: position.coords.latitude.toFixed(6),
          longitude: position.coords.longitude.toFixed(6)
        }));
        toast.success("Location captured!", { id: "geo" });
      },
      () => {
        toast.error("Failed to get location", { id: "geo" });
      }
    );
  };

  const handlePhotoSelect = (e) => {
    const files = Array.from(e.target.files);
    if (venuePhotos.length + files.length > 5) {
      toast.error("Maximum 5 venue photos allowed.");
      return;
    }
    setVenuePhotos([...venuePhotos, ...files]);
  };

  const removePhoto = (index) => {
    setVenuePhotos(venuePhotos.filter((_, i) => i !== index));
  };

  const resetForm = () => {
    setFoundUser(null);
    setSearchUsername('');
    setFormData({
      store_name: '', store_type: 'RESTAURANT', location: '', latitude: '', longitude: '', directions: '', contact_phone: '', contact_email: '', estimated_customer_base: '', service_quality_rating: 'MID', staff_notes: '', trial_period_days: 0
    });
    setVenuePhotos([]);
    setExistingPhotos([]);
    setEditAppId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!foundUser && !editAppId) {
      toast.error("Please find a customer first.");
      return;
    }
    if (venuePhotos.length === 0 && !editAppId) {
      toast.error("At least one venue photo is required.");
      return;
    }

    setIsSubmitting(true);
    try {
      let appId = editAppId;

      if (!editAppId) {
        // Create new application
        const payload = {
          ...formData,
          applicant: foundUser.id
        };
        const res = await apiClient.post('/seller-applications/', payload);
        appId = res.data.id;
      } else {
        // Edit rejected application
        await apiClient.patch(`/seller-applications/${editAppId}/`, formData);
      }

      // Upload new photos sequentially
      for (const photo of venuePhotos) {
        if (photo instanceof File) {
          const formData = new FormData();
          formData.append('image', photo);
          await apiClient.post(`/seller-applications/${appId}/upload_photos/`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
          });
        }
      }

      toast.success(editAppId ? "Application re-submitted successfully!" : "Application submitted successfully!");
      resetForm();
      setActiveTab('SUBMISSIONS');
    } catch (err) {
      toast.error(err.response?.data?.error || "Submission failed. Check details and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditRejected = async (appId) => {
    toast.loading("Loading application details...", { id: "edit" });
    try {
      const res = await apiClient.get(`/seller-applications/${appId}/`);
      const app = res.data;
      setEditAppId(app.id);
      setFormData({
        store_name: app.store_name,
        store_type: app.store_type,
        location: app.location,
        latitude: app.latitude || '',
        longitude: app.longitude || '',
        directions: app.directions,
        contact_phone: app.contact_phone,
        contact_email: app.contact_email,
        estimated_customer_base: app.estimated_customer_base || '',
        service_quality_rating: app.service_quality_rating || 'MID',
        staff_notes: app.staff_notes || '',
        trial_period_days: app.trial_period_days || 0,
      });
      // Look up the user to populate the card
      const userRes = await apiClient.get(`/seller-applications/lookup_user/?q=${app.applicant_username}`);
      setFoundUser(userRes.data);
      setVenuePhotos([]); // Clear local photos, existing ones are on server
      setExistingPhotos(app.venue_photos || []);
      setActiveTab('REGISTER');
      toast.dismiss("edit");
    } catch {
      toast.error("Failed to load application.", { id: "edit" });
    }
  };

  const getStatusBadge = (status) => {
    const badges = {
      'AWAITING_SIGNATURE': 'bg-ui-inset text-ui-muted border-ui-border',
      'PENDING_REVIEW': 'bg-ui-warning-bg text-ui-warning-text border-ui-warning-border',
      'UNDER_REVIEW': 'bg-ui-info-bg text-ui-info-text border-ui-info-border',
      'APPROVED': 'bg-ui-success-bg text-ui-success-text border-ui-success-border',
      'REJECTED': 'bg-ui-error-bg text-ui-error-text border-ui-error-border',
    };
    return <span className={`px-2 py-1 text-xs font-semibold capitalize whitespace-nowrap rounded-full ${badges[status] || badges['PENDING_REVIEW']}`}>{status.replaceAll('_', ' ').toLowerCase()}</span>;
  };

  if (userRole !== 'CHAPUUSTAFF') return null;

  return (
    <div className="max-w-6xl mx-auto text-ui-text [overflow-wrap:anywhere]">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">Staff Portal</h1>
          <p className="text-sm mt-2 text-ui-muted">Register new sellers and manage your submissions.</p>
        </div>
      </div>

      <div className="flex gap-5 mb-6 border-b border-ui-border text-sm font-semibold">
        {['REGISTER', 'SUBMISSIONS'].map(tab => (
          <button key={tab} type="button" onClick={() => setActiveTab(tab)} aria-pressed={activeTab === tab}
            className="min-h-12 border-b-2 border-transparent text-ui-muted hover:text-ui-text aria-pressed:border-ui-primary aria-pressed:text-ui-text">
            {tab === 'REGISTER' ? (editAppId ? 'Edit application' : 'Register seller') : 'My submissions'}
          </button>
        ))}
      </div>

      {activeTab === 'REGISTER' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left Column: Customer Lookup */}
          <div className="lg:col-span-1 min-w-0 space-y-6">
            <div className="bg-ui-panel rounded-2xl p-4 sm:p-6">
              <h2 className="text-lg font-bold text-ui-text mb-4">Find a customer</h2>
              {!editAppId ? (
                <form onSubmit={handleSearch} className="flex min-w-0 gap-2">
                  <div className="relative min-w-0 flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-ui-muted" size={18} />
                    <input type="text" value={searchUsername} onChange={(e) => setSearchUsername(e.target.value)} aria-label="Customer username" placeholder="Username" className="w-full min-w-0 bg-ui-canvas rounded-xl py-2 pl-10 pr-4 text-ui-text focus:outline-none focus:border-ui-focus transition-colors" />
                  </div>
                  <button type="submit" disabled={isSearching} className="bg-ui-primary hover:opacity-90 text-ui-on-primary px-5 rounded-full font-bold transition-colors cursor-pointer">
                    {isSearching ? '...' : 'Find'}
                  </button>
                </form>
              ) : (
                <p className="text-xs text-ui-warning-text bg-ui-warning-bg p-2 rounded-lg">Editing application #{editAppId}. Customer cannot be changed.</p>
              )}

              {foundUser && (
                <div className="mt-6 p-4 rounded-xl border border-ui-border bg-ui-inset">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 rounded-full bg-ui-info-bg flex items-center justify-center text-ui-text">
                      <UserCheck size={20} />
                    </div>
                    <div>
                      <h3 className="text-ui-text font-bold">{foundUser.first_name} {foundUser.last_name}</h3>
                      <p className="text-xs text-ui-muted">@{foundUser.username}</p>
                    </div>
                  </div>
                  <div className="space-y-1 text-sm mt-4">
                    <p className="text-ui-text">Email · {foundUser.email}</p>
                    <p className="text-ui-text">Phone · {foundUser.phone_number || 'N/A'}</p>
                  </div>
                  
                  {foundUser.role === 'SELLER' && (
                    <div className="mt-4 p-2 bg-ui-error-bg border border-ui-error-border rounded-lg text-ui-error-text text-xs font-bold">
                      This user is already a SELLER.
                    </div>
                  )}
                  {foundUser.has_active_application && !editAppId && (
                    <div className="mt-4 p-2 bg-ui-error-bg border border-ui-error-border rounded-lg text-ui-error-text text-xs font-bold">
                      This user already has an active application.
                    </div>
                  )}
                  {foundUser.role === 'CUSTOMER' && !foundUser.has_active_application && !editAppId && (
                    <div className="mt-4 p-2 bg-ui-success-bg border border-ui-success-border rounded-lg text-ui-success-text text-xs font-bold">
                      Eligible for Seller Application
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Store Details & Submission */}
          <div className="lg:col-span-2 min-w-0">
            <form onSubmit={handleSubmit} className="bg-ui-panel rounded-2xl p-4 sm:p-6 space-y-6">
              <h2 className="text-lg font-bold text-ui-text mb-4">Store and venue details</h2>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="staff-store_name" className="block text-sm font-medium text-ui-text mb-2">Store Name *</label>
                  <input required type="text" id="staff-store_name" name="store_name" value={formData.store_name} onChange={handleFormChange} className="w-full min-w-0 bg-ui-canvas rounded-xl py-3 px-4 text-ui-text focus:outline-none focus:border-ui-focus transition-colors" placeholder="e.g. Mama Ntilie's Kitchen" />
                </div>
                <div>
                  <label htmlFor="staff-store_type" className="block text-sm font-medium text-ui-text mb-2">Store Type *</label>
                  <select id="staff-store_type" name="store_type" value={formData.store_type} onChange={handleFormChange} className="w-full min-w-0 bg-ui-canvas rounded-xl py-3 px-4 text-ui-text focus:outline-none focus:border-ui-focus transition-colors">
                    <option value="RESTAURANT">Restaurant / Food</option>
                    <option value="SHOP">Retail Shop</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="staff-location" className="block text-sm font-medium text-ui-text mb-2">Location Name *</label>
                <input required type="text" id="staff-location" name="location" value={formData.location} onChange={handleFormChange} className="w-full min-w-0 bg-ui-canvas rounded-xl py-3 px-4 text-ui-text focus:outline-none focus:border-ui-focus transition-colors" placeholder="e.g. Masaki, Dar es Salaam" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-ui-text mb-2 flex flex-wrap justify-between">
                    <span>GPS Coordinates</span>
                    <button type="button" onClick={handleGeolocate} className="text-ui-text hover:text-ui-text">Use my location</button>
                  </label>
                  <div className="flex min-w-0 gap-2">
                    <input type="text" aria-label="Latitude" name="latitude" value={formData.latitude} onChange={handleFormChange} placeholder="Lat" className="w-1/2 bg-ui-canvas rounded-xl py-2 px-3 text-sm text-ui-text" />
                    <input type="text" aria-label="Longitude" name="longitude" value={formData.longitude} onChange={handleFormChange} placeholder="Lng" className="w-1/2 bg-ui-canvas rounded-xl py-2 px-3 text-sm text-ui-text" />
                  </div>
                </div>
                <div>
                  <label htmlFor="staff-directions" className="block text-sm font-medium text-ui-text mb-2">Directions / Landmarks</label>
                  <input type="text" id="staff-directions" name="directions" value={formData.directions} onChange={handleFormChange} className="w-full min-w-0 bg-ui-canvas rounded-xl py-2 px-3 text-sm text-ui-text" placeholder="Near the big baobab tree" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="staff-contact_phone" className="block text-sm font-medium text-ui-text mb-2">Store Phone</label>
                  <input type="text" id="staff-contact_phone" name="contact_phone" value={formData.contact_phone} onChange={handleFormChange} className="w-full min-w-0 bg-ui-canvas rounded-xl py-2 px-3 text-sm text-ui-text" />
                </div>
                <div>
                  <label htmlFor="staff-contact_email" className="block text-sm font-medium text-ui-text mb-2">Store Email</label>
                  <input type="email" id="staff-contact_email" name="contact_email" value={formData.contact_email} onChange={handleFormChange} className="w-full min-w-0 bg-ui-canvas rounded-xl py-2 px-3 text-sm text-ui-text" />
                </div>
              </div>

              {/* Staff Evaluation Checklist */}
              <div className="pt-4 border-t border-ui-border space-y-4">
                <h3 className="text-sm font-bold text-ui-text">Staff Evaluation Checklist</h3>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="staff-estimated_customer_base" className="block text-sm font-medium text-ui-text mb-2">Estimated Customer Base</label>
                    <input type="text" id="staff-estimated_customer_base" name="estimated_customer_base" value={formData.estimated_customer_base} onChange={handleFormChange} className="w-full min-w-0 bg-ui-canvas rounded-xl py-2 px-3 text-sm text-ui-text" placeholder="e.g. 50-100 daily" />
                  </div>
                  <div>
                    <label htmlFor="staff-service_quality_rating" className="block text-sm font-medium text-ui-text mb-2">Service Quality Rating *</label>
                    <select id="staff-service_quality_rating" name="service_quality_rating" value={formData.service_quality_rating} onChange={handleFormChange} className="w-full min-w-0 bg-ui-canvas rounded-xl py-2 px-3 text-sm text-ui-text focus:outline-none focus:border-ui-focus transition-colors">
                      <option value="LOW">Low</option>
                      <option value="MID">Mid</option>
                      <option value="HIGH">High</option>
                      <option value="SUPER">Super</option>
                      <option value="PERFECT">Perfect</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="staff-trial_period_days" className="block text-sm font-medium text-ui-text mb-2">Free Trial Offer</label>
                  <select id="staff-trial_period_days" name="trial_period_days" value={formData.trial_period_days} onChange={handleFormChange} className="w-full min-w-0 bg-ui-canvas rounded-xl py-2 px-3 text-sm text-ui-text focus:outline-none focus:border-ui-focus transition-colors">
                    <option value={0}>None</option>
                    <option value={7}>7 Days</option>
                    <option value={14}>14 Days</option>
                    <option value={30}>30 Days</option>
                    <option value={60}>60 Days</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="staff-staff_notes" className="block text-sm font-medium text-ui-text mb-2">Staff Notes & Explanation</label>
                  <textarea id="staff-staff_notes" name="staff_notes" value={formData.staff_notes} onChange={handleFormChange} rows={3} className="w-full min-w-0 bg-ui-canvas rounded-xl py-2 px-3 text-sm text-ui-text resize-none" placeholder="Provide extra info about the venue, owner, or potential..." />
                </div>
              </div>

              {/* Photos */}
              <div className="pt-4 border-t border-ui-border">
                <label className="block text-sm font-medium text-ui-text mb-2">Venue Photos (1-5 required) *</label>
                <input type="file" multiple accept="image/*" className="hidden" ref={fileInputRef} onChange={handlePhotoSelect} />
                
                <div className="flex flex-wrap gap-4 mt-4">
                  {existingPhotos.map((photo) => (
                    <div key={photo.id} className="relative w-24 h-24 rounded-xl overflow-hidden border border-ui-border bg-ui-canvas group">
                      <img src={photo.image} alt="existing" className="w-full h-full object-cover opacity-60 grayscale-[50%]" />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                        <span className="text-xs uppercase font-bold text-ui-text tracking-widest bg-ui-canvas px-2 py-1 rounded">Saved</span>
                      </div>
                    </div>
                  ))}
                  {venuePhotos.map((photo, index) => (
                    <div key={index} className="relative w-24 h-24 rounded-xl overflow-hidden border border-ui-border bg-ui-canvas group">
                      <img src={URL.createObjectURL(photo)} alt="preview" className="w-full h-full object-cover" />
                      <button type="button" aria-label="Remove photo" onClick={() => removePhoto(index)} className="absolute top-1 right-1 w-8 h-8 bg-black/60 hover:bg-red-600 rounded-full flex items-center justify-center text-white transition-colors">
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                  
                  {venuePhotos.length < 5 && (
                    <button type="button" onClick={() => fileInputRef.current.click()} className="w-24 h-24 rounded-xl border-2 border-dashed border-ui-border hover:border-ui-border hover:bg-ui-border flex flex-col items-center justify-center text-ui-muted hover:text-ui-text transition-all">
                      <Plus size={24} className="mb-1" />
                      <span className="text-xs uppercase font-bold">Add Photo</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-6 border-t border-ui-border flex flex-wrap justify-end gap-4">
                {editAppId && (
                  <button type="button" onClick={resetForm} className="px-6 py-3 rounded-full font-bold text-ui-text hover:bg-ui-border transition-colors cursor-pointer">Cancel Edit</button>
                )}
                <button 
                  type="submit" 
                  disabled={isSubmitting || !foundUser || (venuePhotos.length === 0 && !editAppId)} 
                  className="px-4 py-3.5 rounded-xl text-sm font-bold bg-ui-primary hover:opacity-90 text-ui-on-primary disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md flex items-center gap-2 cursor-pointer"
                >
                  {isSubmitting ? 'Submitting...' : (editAppId ? 'Submit Corrections' : 'Send to Customer to Sign')}
                  {!isSubmitting && <ArrowRight size={18} />}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeTab === 'SUBMISSIONS' && (
        <div className="bg-ui-panel rounded-2xl overflow-hidden">
          {submissionsError && (
            <p role="alert" className="p-5 text-ui-error-text">Could not load submissions. <button onClick={retrySubmissions} className="underline">Retry</button></p>
          )}
          {isLoadingSubmissions ? (
            <div className="p-8 text-center text-ui-muted">Loading...</div>
          ) : submissions.length === 0 ? submissionsError ? null : (
            <div className="p-12 text-center text-ui-muted">
              <ClipboardList size={48} className="mx-auto mb-4 opacity-20" />
              <p>You haven't submitted any applications yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="block w-full md:table md:min-w-[750px] text-left text-sm text-ui-text">
                <thead className="hidden md:table-header-group bg-ui-canvas text-xs uppercase font-black text-ui-muted border-b border-ui-border">
                  <tr>
                    <th className="px-4 py-4">Date</th>
                    <th className="px-4 py-4">Customer</th>
                    <th className="px-4 py-4">Store Name</th>
                    <th className="px-4 py-4">Photos</th>
                    <th className="px-4 py-4">Status</th>
                    <th className="px-4 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="block md:table-row-group divide-y divide-ui-border">
                  {submissions.map((app) => (
                    <tr key={app.id} className="grid grid-cols-[1fr_auto] items-center gap-2 p-4 md:table-row md:p-0 md:hover:bg-ui-inset transition-colors">
                      <td className="row-start-4 text-xs text-ui-muted md:text-sm md:px-4 md:py-4">{new Date(app.created_at).toLocaleDateString()}</td>
                      <td className="row-start-2 col-span-2 break-all md:px-4 md:py-4">
                        <div className="font-bold text-ui-text">{app.applicant_name}</div>
                        <div className="text-xs text-ui-muted">@{app.applicant_username}</div>
                      </td>
                      <td className="row-start-1 col-span-2 break-words font-semibold md:px-4 md:py-4 font-medium text-ui-text">{app.store_name}</td>
                      <td className="row-start-4 justify-self-end md:px-4 md:py-4">
                        <span className="flex items-center gap-1 text-xs text-ui-muted"><ImageIcon size={14} /> {app.venue_photos_count}</span>
                      </td>
                      <td className="row-start-3 col-span-2 md:px-4 md:py-4">{getStatusBadge(app.status)}</td>
                      <td className="row-start-5 col-span-2 md:px-4 md:py-4 text-right">
                        {app.status === 'REJECTED' && (
                          <button onClick={() => handleEditRejected(app.id)} className="text-xs font-bold text-ui-warning-text bg-ui-warning-bg hover:bg-ui-warning-bg px-3.5 min-h-11 md:min-h-0 py-1.5 rounded-full transition-colors flex items-center gap-1 ml-auto cursor-pointer">
                            <RefreshCcw size={12} /> Edit & Resubmit
                          </button>
                        )}
                        {app.status !== 'REJECTED' && (
                          <span className="hidden md:inline text-xs text-ui-muted">Locked</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex items-center justify-between p-4 text-sm text-ui-muted">
                <span>{submissions.length} of {submissionCount} submissions</span>
                {hasMore && <button onClick={loadMore} disabled={isLoadingMore} className="min-h-11 px-4 font-semibold text-ui-text">{isLoadingMore ? 'Loading…' : 'Load more'}</button>}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
