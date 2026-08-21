import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Search, MapPin, Phone, Mail } from 'lucide-react';

const HomePage = () => {
  const [wholesalers, setWholesalers] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [cities, setCities] = useState([]);
  const [selectedCity, setSelectedCity] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('directory'); // 'directory' or 'medicines'
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadWholesalers();
    loadCities();
  }, []);

  const loadWholesalers = async (cityFilter = '') => {
    let query = supabase
      .from('wholesalers')
      .select('id, business_name, address, city, contact_phone, contact_whatsapp, email')
      .eq('verification_status', 'verified');

    if (cityFilter) {
      query = query.eq('city', cityFilter);
    }

    const { data, error } = await query;
    if (!error && data) {
      setWholesalers(data);
    }
    setLoading(false);
  };

  const loadCities = async () => {
    const { data, error } = await supabase
      .from('wholesalers')
      .select('city')
      .eq('verification_status', 'verified');

    if (!error && data) {
      const uniqueCities = [...new Set(data.map(w => w.city))].filter(Boolean).sort();
      setCities(uniqueCities);
    }
  };

  const searchMedicines = async () => {
    if (!searchTerm.trim()) {
      setMedicines([]);
      return;
    }

    setLoading(true);
    let query = supabase
      .from('medicines')
      .select(`
        id,
        item_name,
        generic_name,
        manufacturer,
        category,
        catalogue_items!inner (
          wholesaler_id,
          is_available,
          wholesalers!inner (
            id,
            business_name,
            city,
            contact_phone,
            verification_status
          )
        )
      `)
      .ilike('item_name', `%${searchTerm}%`)
      .or(`generic_name.ilike.%${searchTerm}%`);

    if (selectedCity) {
      query = query.contains('catalogue_items', { wholesalers: [{ city: selectedCity }] });
    }

    const { data, error } = await query;
    if (!error && data) {
      setMedicines(data);
    }
    setLoading(false);
  };

  const handleCityFilter = (city) => {
    setSelectedCity(city);
    if (activeTab === 'directory') {
      loadWholesalers(city);
    } else if (searchTerm) {
      searchMedicines();
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-blue-600 text-white py-4 px-4 shadow-md">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <h1 className="text-2xl font-bold">MedLink</h1>
          <nav className="space-x-4">
            <a href="/login" className="hover:underline">Login</a>
            <a href="/register/wholesaler" className="hover:underline">Wholesaler Sign Up</a>
            <a href="/register/retailer" className="hover:underline">Retailer Sign Up</a>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-blue-500 text-white py-12 px-4">
        <div className="max-w-7xl mx-auto text-center">
          <h2 className="text-4xl font-bold mb-4">
            Connect with Verified Pharmaceutical Wholesalers
          </h2>
          <p className="text-xl mb-8">
            Discover medicines, compare suppliers, and place orders with confidence
          </p>
          
          {/* Tab Switcher */}
          <div className="flex justify-center mb-6">
            <button
              onClick={() => setActiveTab('directory')}
              className={`px-6 py-3 rounded-l-lg font-semibold ${
                activeTab === 'directory'
                  ? 'bg-white text-blue-600'
                  : 'bg-blue-700 text-white'
              }`}
            >
              Browse Wholesalers
            </button>
            <button
              onClick={() => setActiveTab('medicines')}
              className={`px-6 py-3 rounded-r-lg font-semibold ${
                activeTab === 'medicines'
                  ? 'bg-white text-blue-600'
                  : 'bg-blue-700 text-white'
              }`}
            >
              Search Medicines
            </button>
          </div>

          {/* City Filter */}
          <div className="flex justify-center items-center gap-4 mb-6">
            <label className="font-semibold">Filter by City:</label>
            <select
              value={selectedCity}
              onChange={(e) => handleCityFilter(e.target.value)}
              className="px-4 py-2 rounded-lg text-gray-800"
            >
              <option value="">All Cities</option>
              {cities.map(city => (
                <option key={city} value={city}>{city}</option>
              ))}
            </select>
          </div>

          {/* Medicine Search */}
          {activeTab === 'medicines' && (
            <div className="flex justify-center gap-2 max-w-2xl mx-auto">
              <input
                type="text"
                placeholder="Search by medicine name or generic name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && searchMedicines()}
                className="flex-1 px-4 py-3 rounded-lg text-gray-800"
              />
              <button
                onClick={searchMedicines}
                className="bg-white text-blue-600 px-6 py-3 rounded-lg font-semibold hover:bg-blue-50"
              >
                <Search size={20} />
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto py-8 px-4">
        {loading ? (
          <div className="text-center py-12">Loading...</div>
        ) : activeTab === 'directory' ? (
          /* Wholesaler Directory */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {wholesalers.length === 0 ? (
              <div className="col-span-full text-center py-12 text-gray-500">
                No verified wholesalers found{selectedCity ? ` in ${selectedCity}` : ''}.
              </div>
            ) : (
              wholesalers.map(wholesaler => (
                <div
                  key={wholesaler.id}
                  className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition-shadow"
                >
                  <h3 className="text-xl font-bold text-gray-800 mb-2">
                    {wholesaler.business_name}
                  </h3>
                  <div className="space-y-2 text-gray-600">
                    <div className="flex items-start gap-2">
                      <MapPin size={16} className="mt-1 flex-shrink-0" />
                      <span>{wholesaler.address}, {wholesaler.city}</span>
                    </div>
                    {wholesaler.contact_phone && (
                      <div className="flex items-center gap-2">
                        <Phone size={16} />
                        <a href={`tel:${wholesaler.contact_phone}`} className="hover:text-blue-600">
                          {wholesaler.contact_phone}
                        </a>
                      </div>
                    )}
                    {wholesaler.contact_whatsapp && (
                      <div className="flex items-center gap-2">
                        <span className="text-green-600 font-semibold">WhatsApp</span>
                        <a
                          href={`https://wa.me/${wholesaler.contact_whatsapp}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-green-700"
                        >
                          {wholesaler.contact_whatsapp}
                        </a>
                      </div>
                    )}
                    {wholesaler.email && (
                      <div className="flex items-center gap-2">
                        <Mail size={16} />
                        <a href={`mailto:${wholesaler.email}`} className="hover:text-blue-600">
                          {wholesaler.email}
                        </a>
                      </div>
                    )}
                  </div>
                  <a
                    href={`/wholesaler/${wholesaler.id}`}
                    className="mt-4 block text-center bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700"
                  >
                    View Details
                  </a>
                </div>
              ))
            )}
          </div>
        ) : (
          /* Medicine Search Results */
          <div className="space-y-6">
            {medicines.length === 0 && searchTerm ? (
              <div className="text-center py-12 text-gray-500">
                No medicines found matching "{searchTerm}"{selectedCity ? ` in ${selectedCity}` : ''}.
              </div>
            ) : (
              medicines.map(medicine => (
                <div
                  key={medicine.id}
                  className="bg-white rounded-lg shadow-md p-6"
                >
                  <h3 className="text-xl font-bold text-gray-800 mb-2">
                    {medicine.item_name}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <div>
                      <p className="text-sm text-gray-500">Generic Name</p>
                      <p className="font-semibold">{medicine.generic_name}</p>
                    </div>
                    {medicine.manufacturer && (
                      <div>
                        <p className="text-sm text-gray-500">Manufacturer</p>
                        <p className="font-semibold">{medicine.manufacturer}</p>
                      </div>
                    )}
                    {medicine.category && (
                      <div>
                        <p className="text-sm text-gray-500">Category</p>
                        <p className="font-semibold">{medicine.category}</p>
                      </div>
                    )}
                  </div>
                  
                  <div className="border-t pt-4">
                    <h4 className="font-semibold mb-3">Available at:</h4>
                    <div className="space-y-2">
                      {medicine.catalogue_items.map((ci, idx) => {
                        const w = ci.wholesalers;
                        return (
                          <div
                            key={idx}
                            className="flex justify-between items-center p-3 bg-gray-50 rounded"
                          >
                            <div>
                              <p className="font-semibold">{w.business_name}</p>
                              <p className="text-sm text-gray-500">{w.city}</p>
                              <p className="text-sm text-gray-500">
                                {ci.is_available ? (
                                  <span className="text-green-600">● Available</span>
                                ) : (
                                  <span className="text-red-600">● Out of Stock</span>
                                )}
                              </p>
                            </div>
                            <a
                              href={`/wholesaler/${w.id}`}
                              className="text-blue-600 hover:underline text-sm"
                            >
                              View →
                            </a>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-gray-800 text-white py-8 px-4 mt-12">
        <div className="max-w-7xl mx-auto text-center">
          <p>&copy; 2024 MedLink. Connecting pharmaceutical wholesalers and retail pharmacies.</p>
        </div>
      </footer>
    </div>
  );
};

export default HomePage;
