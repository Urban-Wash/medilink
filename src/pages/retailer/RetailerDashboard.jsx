import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { Search, ShoppingCart, Package, Users, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const RetailerDashboard = () => {
  const navigate = useNavigate();
  const { user, isVerified, isPending, isRejected } = useAuth();
  const [activeTab, setActiveTab] = useState('search'); // search, myWholesalers, otherWholesalers, orders
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [cities, setCities] = useState([]);
  const [selectedCity, setSelectedCity] = useState('');
  const [cart, setCart] = useState([]);
  const [myWholesalers, setMyWholesalers] = useState([]);
  const [otherWholesalers, setOtherWholesalers] = useState([]);
  const [loading, setLoading] = useState(false);

  // Load cart from localStorage on mount
  useEffect(() => {
    const savedCart = localStorage.getItem('medlink_cart');
    if (savedCart) {
      setCart(JSON.parse(savedCart));
    }
    loadCities();
  }, []);

  // Load data based on active tab
  useEffect(() => {
    if (activeTab === 'myWholesalers') {
      loadMyWholesalers();
    } else if (activeTab === 'otherWholesalers') {
      loadOtherWholesalers();
    }
  }, [activeTab]);

  const loadCities = async () => {
    const { data } = await supabase
      .from('wholesalers')
      .select('city')
      .eq('verification_status', 'verified');
    
    if (data) {
      const uniqueCities = [...new Set(data.map(w => w.city))].filter(Boolean).sort();
      setCities(uniqueCities);
    }
  };

  const searchMedicines = async () => {
    if (!searchTerm.trim()) return;
    
    setLoading(true);
    let query = supabase
      .from('catalogue_items')
      .select(`
        *,
        wholesalers (
          id,
          business_name,
          city,
          offers_delivery,
          delivery_threshold_amount
        )
      `)
      .eq('is_available', true)
      .ilike('item_name', `%${searchTerm}%`)
      .or(`generic_name.ilike.%${searchTerm}%`);

    if (selectedCity) {
      query = query.in('wholesalers.city', [selectedCity]);
    }

    const { data, error } = await query;
    if (!error && data) {
      setSearchResults(data);
    }
    setLoading(false);
  };

  const loadMyWholesalers = async () => {
    // Get retailers's own ID first
    const { data: retailerData } = await supabase
      .from('retailers')
      .select('id')
      .eq('user_id', user?.id)
      .single();

    if (!retailerData) return;

    const { data, error } = await supabase
      .from('wholesaler_retailer_relationships')
      .select(`
        wholesalers (
          id,
          business_name,
          city,
          address,
          contact_phone
        ),
        first_order_date
      `)
      .eq('retailer_id', retailerData.id)
      .order('first_order_date', { ascending: false });

    if (!error && data) {
      setMyWholesalers(data);
    }
  };

  const loadOtherWholesalers = async () => {
    // Get list of wholesaler IDs the retailer has ordered from
    const { data: retailerData } = await supabase
      .from('retailers')
      .select('id')
      .eq('user_id', user?.id)
      .single();

    if (!retailerData) return;

    const { data: relationships } = await supabase
      .from('wholesaler_retailer_relationships')
      .select('wholesaler_id')
      .eq('retailer_id', retailerData.id);

    const orderedFromIds = relationships?.map(r => r.wholesaler_id) || [];

    // Get all verified wholesalers except those in the relationship
    let query = supabase
      .from('wholesalers')
      .select('*')
      .eq('verification_status', 'verified');

    if (orderedFromIds.length > 0) {
      query = query.not('id', 'in', `(${orderedFromIds.join(',')})`);
    }

    if (selectedCity) {
      query = query.eq('city', selectedCity);
    }

    const { data, error } = await query;
    if (!error && data) {
      setOtherWholesalers(data);
    }
  };

  const addToCart = (item) => {
    setCart(prev => {
      const existingIndex = prev.findIndex(
        c => c.catalogue_item_id === item.id && c.wholesaler_id === item.wholesaler_id
      );
      
      if (existingIndex >= 0) {
        const newCart = [...prev];
        newCart[existingIndex].quantity += 1;
        return newCart;
      }
      
      return [...prev, {
        catalogue_item_id: item.id,
        wholesaler_id: item.wholesaler_id,
        wholesaler_name: item.wholesalers.business_name,
        item_name: item.item_name,
        generic_name: item.generic_name,
        manufacturer: item.manufacturer,
        unit: item.unit,
        cost_price: parseFloat(item.cost_price),
        vat_percent: parseFloat(item.vat_percent) || 0,
        quantity: 1,
      }];
    });
    
    // Save to localStorage
    setTimeout(() => {
      localStorage.setItem('medlink_cart', JSON.stringify(cart));
    }, 0);
  };

  const removeFromCart = (index) => {
    const newCart = cart.filter((_, i) => i !== index);
    setCart(newCart);
    localStorage.setItem('medlink_cart', JSON.stringify(newCart));
  };

  const updateQuantity = (index, newQuantity) => {
    if (newQuantity < 1) return;
    const newCart = [...cart];
    newCart[index].quantity = newQuantity;
    setCart(newCart);
    localStorage.setItem('medlink_cart', JSON.stringify(newCart));
  };

  const getCartTotal = () => {
    return cart.reduce((sum, item) => {
      const lineTotal = item.cost_price * item.quantity;
      const vatAmount = lineTotal * (item.vat_percent / 100);
      return sum + lineTotal + vatAmount;
    }, 0);
  };

  const getCartByWholesaler = () => {
    const grouped = {};
    cart.forEach(item => {
      if (!grouped[item.wholesaler_id]) {
        grouped[item.wholesaler_id] = {
          wholesaler_id: item.wholesaler_id,
          wholesaler_name: item.wholesaler_name,
          items: [],
          subtotal: 0,
          vatAmount: 0,
          total: 0,
        };
      }
      const lineTotal = item.cost_price * item.quantity;
      const vatAmount = lineTotal * (item.vat_percent / 100);
      grouped[item.wholesaler_id].items.push(item);
      grouped[item.wholesaler_id].subtotal += lineTotal;
      grouped[item.wholesaler_id].vatAmount += vatAmount;
      grouped[item.wholesaler_id].total += lineTotal + vatAmount;
    });
    return grouped;
  };

  if (!isVerified) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white rounded-lg shadow-md p-8 max-w-md text-center">
          <AlertCircle size={48} className="mx-auto mb-4 text-yellow-600" />
          <h2 className="text-2xl font-bold mb-4">Account Pending Verification</h2>
          <p className="text-gray-600 mb-4">
            Your registration is currently being reviewed by our admin team. You will be able to place orders once your account is verified.
          </p>
          {isRejected && (
            <p className="text-red-600">Your application was rejected. Please contact support for more information.</p>
          )}
          <button onClick={() => navigate('/')} className="mt-4 text-blue-600 hover:underline">
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-blue-600 text-white py-4 px-4 shadow-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold">MedLink Retailer</h1>
            <p className="text-sm text-blue-100">{user?.email}</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative">
              <ShoppingCart size={24} />
              {cart.length > 0 && (
                <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                  {cart.length}
                </span>
              )}
            </div>
            <button onClick={() => navigate('/')} className="hover:underline text-sm">Logout</button>
          </div>
        </div>
      </header>

      {/* Tab Navigation - Mobile optimized */}
      <nav className="bg-white shadow-sm overflow-x-auto">
        <div className="max-w-7xl mx-auto flex">
          {[
            { id: 'search', label: 'Search', icon: Search },
            { id: 'myWholesalers', label: 'My Wholesalers', icon: Users },
            { id: 'otherWholesalers', label: 'Browse All', icon: Package },
            { id: 'orders', label: 'Orders', icon: Package },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 min-w-max px-4 py-3 text-sm font-semibold border-b-2 ${
                activeTab === tab.id
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-600 hover:text-gray-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </nav>

      <main className="max-w-7xl mx-auto py-6 px-4 pb-24">
        {activeTab === 'search' && (
          <div>
            {/* Search Bar - Persistent */}
            <div className="sticky top-28 z-30 bg-gray-50 pb-4">
              <div className="flex gap-2 mb-4">
                <input
                  type="text"
                  placeholder="Search medicines..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && searchMedicines()}
                  className="flex-1 px-4 py-3 border border-gray-300 rounded-lg"
                />
                <button
                  onClick={searchMedicines}
                  disabled={loading}
                  className="bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold disabled:bg-gray-400"
                >
                  <Search size={20} />
                </button>
              </div>
              
              {/* City Filter */}
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium">Filter by city:</label>
                <select
                  value={selectedCity}
                  onChange={(e) => setSelectedCity(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                >
                  <option value="">All Cities</option>
                  {cities.map(city => (
                    <option key={city} value={city}>{city}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Results */}
            {loading && <div className="text-center py-8">Searching...</div>}
            
            {!loading && searchTerm && searchResults.length === 0 && (
              <div className="text-center py-8 text-gray-500">
                No results found for "{searchTerm}"
              </div>
            )}

            <div className="space-y-4">
              {searchResults.map(item => (
                <div key={item.id} className="bg-white rounded-lg shadow p-4">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h3 className="font-bold text-lg">{item.item_name}</h3>
                      <p className="text-sm text-gray-600">{item.generic_name}</p>
                      {item.manufacturer && (
                        <p className="text-xs text-gray-500">{item.manufacturer}</p>
                      )}
                      <p className="text-xs text-gray-500">Unit: {item.unit}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-green-600">NPR {item.cost_price}</p>
                      {item.mrp && (
                        <p className="text-xs text-gray-500">MRP: NPR {item.mrp}</p>
                      )}
                    </div>
                  </div>
                  
                  <div className="flex justify-between items-center mt-3">
                    <div>
                      <p className="text-sm font-semibold">{item.wholesalers.business_name}</p>
                      <p className="text-xs text-gray-500">{item.wholesalers.city}</p>
                    </div>
                    <button
                      onClick={() => addToCart(item)}
                      className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-blue-700"
                    >
                      Add to Cart
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'myWholesalers' && (
          <div>
            <h2 className="text-xl font-bold mb-4">My Wholesalers</h2>
            {myWholesalers.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                You haven't ordered from any wholesalers yet. Browse the catalogue and place your first order!
              </div>
            ) : (
              <div className="space-y-4">
                {myWholesalers.map(rel => {
                  const w = rel.wholesalers;
                  return (
                    <div key={w.id} className="bg-white rounded-lg shadow p-4">
                      <h3 className="font-bold text-lg">{w.business_name}</h3>
                      <p className="text-sm text-gray-600">{w.address}, {w.city}</p>
                      <p className="text-sm text-gray-600">Phone: {w.contact_phone}</p>
                      <p className="text-xs text-gray-500 mt-2">
                        First order: {new Date(rel.first_order_date).toLocaleDateString()}
                      </p>
                      <button
                        onClick={() => navigate(`/wholesaler/${w.id}`)}
                        className="mt-3 text-blue-600 hover:underline text-sm"
                      >
                        View Catalogue →
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'otherWholesalers' && (
          <div>
            <h2 className="text-xl font-bold mb-4">Browse All Wholesalers</h2>
            
            {/* City Filter */}
            <div className="mb-4 flex items-center gap-2">
              <label className="text-sm font-medium">Filter by city:</label>
              <select
                value={selectedCity}
                onChange={(e) => {
                  setSelectedCity(e.target.value);
                  loadOtherWholesalers();
                }}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
              >
                <option value="">All Cities</option>
                {cities.map(city => (
                  <option key={city} value={city}>{city}</option>
                ))}
              </select>
            </div>

            {otherWholesalers.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                No wholesalers available{selectedCity ? ` in ${selectedCity}` : ''}.
              </div>
            ) : (
              <div className="space-y-4">
                {otherWholesalers.map(w => (
                  <div key={w.id} className="bg-white rounded-lg shadow p-4">
                    <h3 className="font-bold text-lg">{w.business_name}</h3>
                    <p className="text-sm text-gray-600">{w.address}, {w.city}</p>
                    <p className="text-sm text-gray-600">Phone: {w.contact_phone}</p>
                    <div className="mt-2 flex gap-4 text-xs">
                      {w.offers_delivery && (
                        <span className="text-green-600">✓ Delivery</span>
                      )}
                      {w.offers_pickup && (
                        <span className="text-green-600">✓ Pickup</span>
                      )}
                    </div>
                    <button
                      onClick={() => navigate(`/wholesaler/${w.id}`)}
                      className="mt-3 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-blue-700"
                    >
                      View Catalogue
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'orders' && (
          <div>
            <h2 className="text-xl font-bold mb-4">Order History</h2>
            <div className="text-center py-8 text-gray-500">
              Order history feature coming soon.
            </div>
          </div>
        )}
      </main>

      {/* Cart Bottom Sheet - Mobile optimized */}
      {cart.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 bg-white shadow-lg border-t z-50">
          <div className="max-w-7xl mx-auto p-4">
            <div className="flex justify-between items-center mb-2">
              <h3 className="font-bold">Cart ({cart.length} items)</h3>
              <span className="font-semibold">Total: NPR {getCartTotal().toFixed(2)}</span>
            </div>
            
            <div className="max-h-48 overflow-y-auto mb-3 space-y-2">
              {cart.map((item, idx) => (
                <div key={idx} className="flex justify-between items-center text-sm border-b pb-2">
                  <div className="flex-1">
                    <p className="font-semibold">{item.item_name}</p>
                    <p className="text-xs text-gray-500">{item.wholesaler_name}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <button
                        onClick={() => updateQuantity(idx, item.quantity - 1)}
                        className="w-6 h-6 bg-gray-200 rounded"
                      >-</button>
                      <span>{item.quantity}</span>
                      <button
                        onClick={() => updateQuantity(idx, item.quantity + 1)}
                        className="w-6 h-6 bg-gray-200 rounded"
                      >+</button>
                    </div>
                  </div>
                  <div className="text-right">
                    <p>NPR {(item.cost_price * item.quantity * (1 + item.vat_percent/100)).toFixed(2)}</p>
                    <button
                      onClick={() => removeFromCart(idx)}
                      className="text-red-600 text-xs hover:underline"
                    >Remove</button>
                  </div>
                </div>
              ))}
            </div>
            
            <button
              onClick={() => navigate('/checkout')}
              className="w-full bg-green-600 text-white py-3 rounded-lg font-semibold hover:bg-green-700"
            >
              Proceed to Checkout
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default RetailerDashboard;
