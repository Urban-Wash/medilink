import { useParams, useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { MapPin, Phone, Mail, MessageCircle } from 'lucide-react';

const WholesalerDetailPage = () => {
  const { id } = useParams();
  const [wholesaler, setWholesaler] = useState(null);
  const [catalogue, setCatalogue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showPrices, setShowPrices] = useState(false);
  const [userRole, setUserRole] = useState('public');

  useEffect(() => {
    loadWholesaler();
    checkUserRole();
  }, [id]);

  const checkUserRole = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data } = await supabase.rpc('get_user_role');
      setUserRole(data || 'public');
    }
  };

  const loadWholesaler = async () => {
    const { data, error } = await supabase
      .from('wholesalers')
      .select('*')
      .eq('id', id)
      .eq('verification_status', 'verified')
      .single();

    if (!error && data) {
      setWholesaler(data);
      setShowPrices(data.show_price_to_public);
      loadCatalogue(data.id);
    }
    setLoading(false);
  };

  const loadCatalogue = async (wholesalerId) => {
    let query = supabase
      .from('catalogue_items')
      .select('*')
      .eq('wholesaler_id', wholesalerId)
      .eq('is_available', true)
      .order('item_name', { ascending: true });

    const { data, error } = await query;
    if (!error && data) {
      setCatalogue(data);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        Loading...
      </div>
    );
  }

  if (!wholesaler) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-600 mb-4">Wholesaler Not Found</h1>
          <a href="/" className="text-blue-600 hover:underline">Back to Home</a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-md">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <a href="/" className="text-blue-600 hover:underline">← Back to Directory</a>
        </div>
      </header>

      <main className="max-w-7xl mx-auto py-8 px-4">
        {/* Wholesaler Info */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h1 className="text-3xl font-bold text-gray-800 mb-4">
            {wholesaler.business_name}
          </h1>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <div className="flex items-start gap-2">
                <MapPin size={20} className="mt-1 text-gray-500" />
                <div>
                  <p className="font-semibold">Address</p>
                  <p className="text-gray-600">{wholesaler.address}</p>
                  <p className="text-gray-600">{wholesaler.city}</p>
                </div>
              </div>
              
              <div className="flex items-center gap-2">
                <Phone size={20} className="text-gray-500" />
                <div>
                  <p className="font-semibold">Phone</p>
                  <a href={`tel:${wholesaler.contact_phone}`} className="text-blue-600 hover:underline">
                    {wholesaler.contact_phone}
                  </a>
                </div>
              </div>
              
              {wholesaler.contact_whatsapp && (
                <div className="flex items-center gap-2">
                  <MessageCircle size={20} className="text-green-600" />
                  <div>
                    <p className="font-semibold">WhatsApp</p>
                    <a
                      href={`https://wa.me/${wholesaler.contact_whatsapp}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-green-600 hover:underline"
                    >
                      {wholesaler.contact_whatsapp}
                    </a>
                  </div>
                </div>
              )}
              
              <div className="flex items-center gap-2">
                <Mail size={20} className="text-gray-500" />
                <div>
                  <p className="font-semibold">Email</p>
                  <a href={`mailto:${wholesaler.email}`} className="text-blue-600 hover:underline">
                    {wholesaler.email}
                  </a>
                </div>
              </div>
            </div>
            
            <div className="space-y-3">
              <div>
                <p className="font-semibold text-gray-500">Delivery Options</p>
                <div className="mt-2 space-y-2">
                  {wholesaler.offers_delivery ? (
                    <p className="text-green-600">✓ Delivery Available</p>
                  ) : (
                    <p className="text-gray-400">✗ No Delivery</p>
                  )}
                  {wholesaler.offers_pickup ? (
                    <p className="text-green-600">✓ Pickup Available</p>
                  ) : (
                    <p className="text-gray-400">✗ No Pickup</p>
                  )}
                </div>
              </div>
              
              {wholesaler.offers_delivery && wholesaler.delivery_threshold_amount > 0 && (
                <div>
                  <p className="font-semibold text-gray-500">Minimum Order for Delivery</p>
                  <p className="text-lg">NPR {wholesaler.delivery_threshold_amount.toFixed(2)}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Product Catalogue */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-2xl font-bold text-gray-800 mb-4">Product Catalogue</h2>
          
          {catalogue.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              No products available at the moment.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-4">Item Code</th>
                    <th className="text-left py-3 px-4">Item Name</th>
                    <th className="text-left py-3 px-4">Generic Name</th>
                    <th className="text-left py-3 px-4">Manufacturer</th>
                    <th className="text-left py-3 px-4">Unit</th>
                    {(showPrices || userRole === 'retailer' || userRole === 'wholesaler') && (
                      <>
                        <th className="text-right py-3 px-4">Cost Price</th>
                        <th className="text-right py-3 px-4">MRP</th>
                      </>
                    )}
                    <th className="text-center py-3 px-4">Availability</th>
                  </tr>
                </thead>
                <tbody>
                  {catalogue.map(item => (
                    <tr key={item.id} className="border-b hover:bg-gray-50">
                      <td className="py-3 px-4">{item.item_code}</td>
                      <td className="py-3 px-4 font-semibold">{item.item_name}</td>
                      <td className="py-3 px-4">{item.generic_name}</td>
                      <td className="py-3 px-4">{item.manufacturer || '-'}</td>
                      <td className="py-3 px-4">{item.unit}</td>
                      {(showPrices || userRole === 'retailer' || userRole === 'wholesaler') && (
                        <>
                          <td className="py-3 px-4 text-right">
                            NPR {item.cost_price?.toFixed(2)}
                          </td>
                          <td className="py-3 px-4 text-right text-gray-600">
                            NPR {item.mrp?.toFixed(2) || '-'}
                          </td>
                        </>
                      )}
                      <td className="py-3 px-4 text-center">
                        {item.is_available ? (
                          <span className="text-green-600">● Available</span>
                        ) : (
                          <span className="text-red-600">● Out of Stock</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default WholesalerDetailPage;
