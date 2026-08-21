import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useNavigate, Link } from 'react-router-dom';

const WholesalerRegisterPage = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    business_name: '',
    address: '',
    city: '',
    contact_phone: '',
    contact_whatsapp: '',
    email: '',
    pan_number: '',
    vat_number: '',
    registration_number: '',
    ocr_number: '',
    dda_license_number: '',
    delivery_threshold_amount: '',
    offers_delivery: false,
    offers_pickup: true,
    show_price_to_public: false,
    show_price_to_retailers: true,
  });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      // Create auth user first via Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
      });

      if (authError) throw authError;

      // Create wholesaler profile
      const { error: profileError } = await supabase.from('wholesalers').insert({
        user_id: authData.user.id,
        business_name: formData.business_name,
        address: formData.address,
        city: formData.city,
        contact_phone: formData.contact_phone,
        contact_whatsapp: formData.contact_whatsapp || null,
        email: formData.email,
        pan_number: formData.pan_number,
        vat_number: formData.vat_number || null,
        registration_number: formData.registration_number,
        ocr_number: formData.ocr_number,
        dda_license_number: formData.dda_license_number,
        delivery_threshold_amount: parseFloat(formData.delivery_threshold_amount) || 0,
        offers_delivery: formData.offers_delivery,
        offers_pickup: formData.offers_pickup,
        show_price_to_public: formData.show_price_to_public,
        show_price_to_retailers: formData.show_price_to_retailers,
      });

      if (profileError) throw profileError;

      alert('Registration successful! Your account is pending verification. You will be able to access all features once approved by our admin team.');
      navigate('/login');
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="mb-6">
          <Link to="/" className="text-blue-600 hover:underline">← Back to Home</Link>
        </div>

        <div className="bg-white rounded-lg shadow-md p-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">
            Wholesaler Registration
          </h1>
          <p className="text-gray-600 mb-6">
            Register your wholesale business on MedLink. After submission, your application will be reviewed and verified by our admin team.
          </p>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-6">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Business Information */}
            <div>
              <h2 className="text-xl font-semibold text-gray-700 mb-4">Business Information</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Business Name *
                  </label>
                  <input
                    type="text"
                    name="business_name"
                    required
                    value={formData.business_name}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    City *
                  </label>
                  <input
                    type="text"
                    name="city"
                    required
                    value={formData.city}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Address *
                  </label>
                  <textarea
                    name="address"
                    required
                    rows="3"
                    value={formData.address}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>
            </div>

            {/* Contact Information */}
            <div>
              <h2 className="text-xl font-semibold text-gray-700 mb-4">Contact Information</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Email *
                  </label>
                  <input
                    type="email"
                    name="email"
                    required
                    value={formData.email}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Password *
                  </label>
                  <input
                    type="password"
                    name="password"
                    required
                    minLength="6"
                    value={formData.password || ''}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Contact Phone *
                  </label>
                  <input
                    type="tel"
                    name="contact_phone"
                    required
                    value={formData.contact_phone}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    WhatsApp Number (optional)
                  </label>
                  <input
                    type="tel"
                    name="contact_whatsapp"
                    value={formData.contact_whatsapp}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>
            </div>

            {/* License & Registration Numbers */}
            <div>
              <h2 className="text-xl font-semibold text-gray-700 mb-4">License & Registration</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    PAN Number *
                  </label>
                  <input
                    type="text"
                    name="pan_number"
                    required
                    value={formData.pan_number}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    VAT Number (optional)
                  </label>
                  <input
                    type="text"
                    name="vat_number"
                    value={formData.vat_number}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Registration Number *
                  </label>
                  <input
                    type="text"
                    name="registration_number"
                    required
                    value={formData.registration_number}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    OCR Number *
                  </label>
                  <input
                    type="text"
                    name="ocr_number"
                    required
                    value={formData.ocr_number}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    DDA License Number *
                  </label>
                  <input
                    type="text"
                    name="dda_license_number"
                    required
                    value={formData.dda_license_number}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>
            </div>

            {/* Delivery Settings */}
            <div>
              <h2 className="text-xl font-semibold text-gray-700 mb-4">Delivery Settings</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    name="offers_delivery"
                    id="offers_delivery"
                    checked={formData.offers_delivery}
                    onChange={handleChange}
                    className="w-4 h-4"
                  />
                  <label htmlFor="offers_delivery" className="text-sm font-medium text-gray-700">
                    We offer delivery
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    name="offers_pickup"
                    id="offers_pickup"
                    checked={formData.offers_pickup}
                    onChange={handleChange}
                    className="w-4 h-4"
                  />
                  <label htmlFor="offers_pickup" className="text-sm font-medium text-gray-700">
                    We offer pickup
                  </label>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Minimum Order Amount for Delivery (NPR)
                  </label>
                  <input
                    type="number"
                    name="delivery_threshold_amount"
                    min="0"
                    step="0.01"
                    value={formData.delivery_threshold_amount}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>
            </div>

            {/* Price Visibility Settings */}
            <div>
              <h2 className="text-xl font-semibold text-gray-700 mb-4">Price Visibility</h2>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    name="show_price_to_public"
                    id="show_price_to_public"
                    checked={formData.show_price_to_public}
                    onChange={handleChange}
                    className="w-4 h-4"
                  />
                  <label htmlFor="show_price_to_public" className="text-sm font-medium text-gray-700">
                    Show prices to public visitors (default: hidden)
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    name="show_price_to_retailers"
                    id="show_price_to_retailers"
                    checked={formData.show_price_to_retailers}
                    onChange={handleChange}
                    className="w-4 h-4"
                  />
                  <label htmlFor="show_price_to_retailers" className="text-sm font-medium text-gray-700">
                    Show prices to verified retailers (default: shown)
                  </label>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 disabled:bg-gray-400"
            >
              {loading ? 'Submitting...' : 'Submit Registration'}
            </button>
          </form>

          <p className="mt-6 text-center text-gray-600">
            Already have an account?{' '}
            <Link to="/login" className="text-blue-600 hover:underline">
              Login here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default WholesalerRegisterPage;
