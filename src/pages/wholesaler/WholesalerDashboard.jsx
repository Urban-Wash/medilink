import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import Papa from 'papaparse';
import { Upload, Download, Edit, Trash2, CheckCircle, XCircle } from 'lucide-react';

const WholesalerDashboard = () => {
  const { user, isVerified, isPending, isRejected } = useAuth();
  const [activeTab, setActiveTab] = useState('orders');
  const [wholesalerId, setWholesalerId] = useState(null);
  const [wholesalerData, setWholesalerData] = useState(null);
  
  // Orders state
  const [orders, setOrders] = useState([]);
  
  // Products state
  const [products, setProducts] = useState([]);
  const [importPreview, setImportPreview] = useState(null);
  const [showImportModal, setShowImportModal] = useState(false);
  
  // Customers state
  const [customers, setCustomers] = useState([]);
  
  // Settings state
  const [settings, setSettings] = useState({
    delivery_threshold_amount: 0,
    offers_delivery: false,
    offers_pickup: true,
    show_price_to_public: false,
    show_price_to_retailers: true,
  });

  useEffect(() => {
    loadWholesalerData();
  }, [user]);

  useEffect(() => {
    if (wholesalerId) {
      if (activeTab === 'orders') loadOrders();
      else if (activeTab === 'products') loadProducts();
      else if (activeTab === 'customers') loadCustomers();
    }
  }, [activeTab, wholesalerId]);

  const loadWholesalerData = async () => {
    const { data, error } = await supabase
      .from('wholesalers')
      .select('*')
      .eq('user_id', user?.id)
      .single();

    if (!error && data) {
      setWholesalerId(data.id);
      setWholesalerData(data);
      setSettings({
        delivery_threshold_amount: data.delivery_threshold_amount || 0,
        offers_delivery: data.offers_delivery || false,
        offers_pickup: data.offers_pickup !== false,
        show_price_to_public: data.show_price_to_public || false,
        show_price_to_retailers: data.show_price_to_retailers !== false,
      });
    }
  };

  const loadOrders = async () => {
    const { data, error } = await supabase
      .from('orders')
      .select(`
        *,
        retailers (
          business_name,
          address,
          city,
          contact_phone,
          email
        ),
        order_items (
          catalogue_item_id,
          quantity,
          unit_price_at_order_time,
          vat_percent_at_order_time,
          line_total_with_vat,
          catalogue_items (
            item_name,
            generic_name,
            unit
          )
        )
      `)
      .eq('wholesaler_id', wholesalerId)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setOrders(data);
    }
  };

  const loadProducts = async () => {
    const { data, error } = await supabase
      .from('catalogue_items')
      .select('*')
      .eq('wholesaler_id', wholesalerId)
      .order('item_name', { ascending: true });

    if (!error && data) {
      setProducts(data);
    }
  };

  const loadCustomers = async () => {
    const { data, error } = await supabase
      .from('wholesaler_retailer_relationships')
      .select(`
        retailers (
          id,
          business_name,
          address,
          city,
          contact_phone,
          email
        ),
        first_order_date
      `)
      .eq('wholesaler_id', wholesalerId)
      .order('first_order_date', { ascending: false });

    if (!error && data) {
      setCustomers(data);
    }
  };

  const handleFileImport = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        // Validate required columns
        const requiredColumns = ['item_code', 'item_name', 'generic_name', 'unit', 'cost_price'];
        const missingColumns = requiredColumns.filter(col => !results.data[0]?.hasOwnProperty(col));
        
        if (missingColumns.length > 0) {
          alert(`Missing required columns: ${missingColumns.join(', ')}`);
          return;
        }

        setImportPreview(results.data);
        setShowImportModal(true);
      },
      error: (error) => {
        alert('Error parsing CSV: ' + error.message);
      }
    });
  };

  const commitImport = async () => {
    if (!importPreview || importPreview.length === 0) return;

    const itemsToInsert = importPreview.map(row => ({
      wholesaler_id: wholesalerId,
      item_code: row.item_code,
      item_name: row.item_name,
      generic_name: row.generic_name,
      category: row.category || null,
      manufacturer: row.manufacturer || null,
      unit: row.unit,
      is_available: row.is_available !== 'false' && row.is_available !== false,
      cost_price: parseFloat(row.cost_price) || 0,
      mrp: row.mrp ? parseFloat(row.mrp) : null,
      vat_percent: row.vat_percent ? parseFloat(row.vat_percent) : 0,
      bonus_percent: row.bonus_percent ? parseFloat(row.bonus_percent) : 0,
      last_updated_at: new Date().toISOString(),
    }));

    // Upsert - update on conflict
    const { error } = await supabase
      .from('catalogue_items')
      .upsert(itemsToInsert, {
        onConflict: 'wholesaler_id,item_code'
      });

    if (error) {
      alert('Error importing: ' + error.message);
    } else {
      alert(`Successfully imported ${itemsToInsert.length} items!`);
      setShowImportModal(false);
      setImportPreview(null);
      loadProducts();
    }
  };

  const downloadTemplate = () => {
    const template = [
      {
        item_code: 'PROD001',
        item_name: 'Paracetamol 500mg Tablet',
        generic_name: 'Paracetamol',
        category: 'Analgesic',
        manufacturer: 'Pharma Corp',
        unit: 'Strip of 10',
        is_available: true,
        cost_price: 25.50,
        mrp: 35.00,
        vat_percent: 13,
        bonus_percent: 0,
      }
    ];
    
    const csv = Papa.unparse(template);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'medlink_catalogue_template.csv';
    a.click();
  };

  const exportCatalogue = async () => {
    const { data } = await supabase
      .from('catalogue_items')
      .select('*')
      .eq('wholesaler_id', wholesalerId);

    if (data) {
      const csv = Papa.unparse(data);
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'medlink_catalogue_export.csv';
      a.click();
    }
  };

  const toggleAvailability = async (productId, currentStatus) => {
    const { error } = await supabase
      .from('catalogue_items')
      .update({
        is_available: !currentStatus,
        last_updated_at: new Date().toISOString(),
      })
      .eq('id', productId);

    if (!error) {
      loadProducts();
    }
  };

  const updateOrderStage = async (orderId, currentStage) => {
    if (currentStage >= 3) return; // Can't go beyond stage 3
    
    const { error } = await supabase
      .from('orders')
      .update({
        order_stage: currentStage + 1,
        updated_at: new Date().toISOString(),
      })
      .eq('id', orderId);

    if (!error) {
      loadOrders();
    }
  };

  const saveSettings = async () => {
    const { error } = await supabase
      .from('wholesalers')
      .update({
        ...settings,
        updated_at: new Date().toISOString(),
      })
      .eq('id', wholesalerId);

    if (!error) {
      alert('Settings saved successfully!');
      loadWholesalerData();
    } else {
      alert('Error saving settings: ' + error.message);
    }
  };

  const getOrderStageLabel = (stage, method) => {
    const labels = {
      delivery: ['Your order is being prepared', 'On the way', 'Delivered'],
      pickup: ['Your order is being prepared', 'Ready for pickup', 'Picked up'],
    };
    return labels[method]?.[stage - 1] || labels.delivery[stage - 1];
  };

  if (!isVerified) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white rounded-lg shadow-md p-8 max-w-md text-center">
          <h2 className="text-2xl font-bold mb-4">Account Pending Verification</h2>
          <p className="text-gray-600 mb-4">
            Your registration is currently being reviewed. You will be able to manage your catalogue and receive orders once verified.
          </p>
          {isRejected && (
            <p className="text-red-600">Your application was rejected: {wholesalerData?.verification_notes}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header - Desktop optimized */}
      <header className="bg-blue-600 text-white py-4 px-6 shadow-md">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold">MedLink Wholesaler Portal</h1>
            <p className="text-sm text-blue-100">{wholesalerData?.business_name} • {user?.email}</p>
          </div>
          <button onClick={() => window.location.href='/'} className="hover:underline text-sm">Logout</button>
        </div>
      </header>

      {/* Tab Navigation - Desktop layout */}
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto flex">
          {['orders', 'products', 'customers', 'settings'].map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-6 py-4 text-sm font-semibold border-b-2 capitalize ${
                activeTab === tab
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-600 hover:text-gray-800'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </nav>

      <main className="max-w-7xl mx-auto py-6 px-6">
        {/* ORDERS TAB */}
        {activeTab === 'orders' && (
          <div>
            <h2 className="text-xl font-bold mb-4">Incoming Orders</h2>
            {orders.length === 0 ? (
              <div className="text-center py-12 text-gray-500">No orders yet.</div>
            ) : (
              <div className="space-y-4">
                {orders.map(order => (
                  <div key={order.id} className="bg-white rounded-lg shadow p-6">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="font-bold text-lg">Order #{order.id.slice(0, 8)}</h3>
                        <p className="text-sm text-gray-600">{order.retailers.business_name}</p>
                        <p className="text-sm text-gray-600">{order.retailers.address}, {order.retailers.city}</p>
                        <p className="text-sm text-gray-600">Phone: {order.retailers.contact_phone}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-gray-500">{new Date(order.created_at).toLocaleString()}</p>
                        <p className="font-semibold">NPR {order.grand_total.toFixed(2)}</p>
                        <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${
                          order.order_stage === 1 ? 'bg-yellow-100 text-yellow-800' :
                          order.order_stage === 2 ? 'bg-blue-100 text-blue-800' :
                          'bg-green-100 text-green-800'
                        }`}>
                          {getOrderStageLabel(order.order_stage, order.delivery_method)}
                        </span>
                      </div>
                    </div>
                    
                    <div className="border-t pt-4">
                      <h4 className="font-semibold mb-2">Items:</h4>
                      <div className="space-y-2">
                        {order.order_items.map((item, idx) => (
                          <div key={idx} className="flex justify-between text-sm">
                            <span>
                              {item.catalogue_items?.item_name} × {item.quantity} {item.catalogue_items?.unit}
                            </span>
                            <span>NPR {item.line_total_with_vat.toFixed(2)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    
                    <div className="mt-4 flex gap-2">
                      <span className="text-sm text-gray-600">
                        Delivery: {order.delivery_method} • Payment: {order.payment_method}
                      </span>
                      {order.order_stage < 3 && (
                        <button
                          onClick={() => updateOrderStage(order.id, order.order_stage)}
                          className="ml-auto bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700"
                        >
                          Advance to Stage {order.order_stage + 1}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* PRODUCTS TAB */}
        {activeTab === 'products' && (
          <div>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Product Catalogue</h2>
              <div className="flex gap-2">
                <button
                  onClick={downloadTemplate}
                  className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded hover:bg-gray-50"
                >
                  <Download size={16} /> Download Template
                </button>
                <label className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 cursor-pointer">
                  <Upload size={16} /> Import CSV
                  <input
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    onChange={handleFileImport}
                    className="hidden"
                  />
                </label>
                <button
                  onClick={exportCatalogue}
                  className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded hover:bg-gray-50"
                >
                  <Download size={16} /> Export
                </button>
              </div>
            </div>

            {products.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                No products in your catalogue. Import a CSV or add items manually.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full bg-white rounded-lg shadow">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="text-left py-3 px-4">Code</th>
                      <th className="text-left py-3 px-4">Item Name</th>
                      <th className="text-left py-3 px-4">Generic</th>
                      <th className="text-left py-3 px-4">Manufacturer</th>
                      <th className="text-left py-3 px-4">Unit</th>
                      <th className="text-right py-3 px-4">Price</th>
                      <th className="text-center py-3 px-4">Available</th>
                      <th className="text-center py-3 px-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map(product => (
                      <tr key={product.id} className="border-t hover:bg-gray-50">
                        <td className="py-3 px-4">{product.item_code}</td>
                        <td className="py-3 px-4 font-semibold">{product.item_name}</td>
                        <td className="py-3 px-4">{product.generic_name}</td>
                        <td className="py-3 px-4">{product.manufacturer || '-'}</td>
                        <td className="py-3 px-4">{product.unit}</td>
                        <td className="py-3 px-4 text-right">NPR {product.cost_price}</td>
                        <td className="py-3 px-4 text-center">
                          <button
                            onClick={() => toggleAvailability(product.id, product.is_available)}
                            className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm ${
                              product.is_available
                                ? 'bg-green-100 text-green-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {product.is_available ? <CheckCircle size={14} /> : <XCircle size={14} />}
                            {product.is_available ? 'Yes' : 'No'}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button className="text-blue-600 hover:underline text-sm">Edit</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* CUSTOMERS TAB */}
        {activeTab === 'customers' && (
          <div>
            <h2 className="text-xl font-bold mb-4">My Customers</h2>
            {customers.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                No customers yet. Customers will appear here after they place their first order.
              </div>
            ) : (
              <div className="space-y-4">
                {customers.map(rel => {
                  const r = rel.retailers;
                  return (
                    <div key={r.id} className="bg-white rounded-lg shadow p-6">
                      <div className="flex justify-between items-start">
                        <div>
                          <h3 className="font-bold text-lg">{r.business_name}</h3>
                          <p className="text-sm text-gray-600">{r.address}, {r.city}</p>
                          <p className="text-sm text-gray-600">Phone: {r.contact_phone}</p>
                          <p className="text-sm text-gray-600">Email: {r.email}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm text-gray-500">Customer since</p>
                          <p className="font-semibold">{new Date(rel.first_order_date).toLocaleDateString()}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SETTINGS TAB */}
        {activeTab === 'settings' && (
          <div>
            <h2 className="text-xl font-bold mb-4">Business Settings</h2>
            <div className="bg-white rounded-lg shadow p-6 space-y-6 max-w-2xl">
              <div>
                <h3 className="font-semibold mb-3">Delivery Settings</h3>
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="offers_delivery"
                      checked={settings.offers_delivery}
                      onChange={(e) => setSettings({...settings, offers_delivery: e.target.checked})}
                      className="w-4 h-4"
                    />
                    <label htmlFor="offers_delivery">We offer delivery</label>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="offers_pickup"
                      checked={settings.offers_pickup}
                      onChange={(e) => setSettings({...settings, offers_pickup: e.target.checked})}
                      className="w-4 h-4"
                    />
                    <label htmlFor="offers_pickup">We offer pickup</label>
                  </div>
                  {settings.offers_delivery && (
                    <div>
                      <label className="block text-sm font-medium mb-1">
                        Minimum order amount for delivery (NPR)
                      </label>
                      <input
                        type="number"
                        value={settings.delivery_threshold_amount}
                        onChange={(e) => setSettings({...settings, delivery_threshold_amount: parseFloat(e.target.value) || 0})}
                        className="w-full px-3 py-2 border border-gray-300 rounded"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="border-t pt-6">
                <h3 className="font-semibold mb-3">Price Visibility</h3>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="show_price_to_public"
                      checked={settings.show_price_to_public}
                      onChange={(e) => setSettings({...settings, show_price_to_public: e.target.checked})}
                      className="w-4 h-4"
                    />
                    <label htmlFor="show_price_to_public">Show prices to public visitors</label>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="show_price_to_retailers"
                      checked={settings.show_price_to_retailers}
                      onChange={(e) => setSettings({...settings, show_price_to_retailers: e.target.checked})}
                      className="w-4 h-4"
                    />
                    <label htmlFor="show_price_to_retailers">Show prices to verified retailers</label>
                  </div>
                </div>
              </div>

              <button
                onClick={saveSettings}
                className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700"
              >
                Save Settings
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Import Preview Modal */}
      {showImportModal && importPreview && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-4xl w-full mx-4 max-h-[80vh] overflow-y-auto">
            <h3 className="text-xl font-bold mb-4">Import Preview ({importPreview.length} items)</h3>
            
            <div className="overflow-x-auto mb-4">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left py-2 px-3">Code</th>
                    <th className="text-left py-2 px-3">Name</th>
                    <th className="text-left py-2 px-3">Generic</th>
                    <th className="text-left py-2 px-3">Unit</th>
                    <th className="text-right py-2 px-3">Price</th>
                    <th className="text-center py-2 px-3">Available</th>
                  </tr>
                </thead>
                <tbody>
                  {importPreview.slice(0, 10).map((row, idx) => (
                    <tr key={idx} className="border-t">
                      <td className="py-2 px-3">{row.item_code}</td>
                      <td className="py-2 px-3">{row.item_name}</td>
                      <td className="py-2 px-3">{row.generic_name}</td>
                      <td className="py-2 px-3">{row.unit}</td>
                      <td className="py-2 px-3 text-right">{row.cost_price}</td>
                      <td className="py-2 px-3 text-center">{row.is_available !== 'false' ? '✓' : '✗'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {importPreview.length > 10 && (
                <p className="text-center text-gray-500 mt-2">...and {importPreview.length - 10} more items</p>
              )}
            </div>

            <div className="flex gap-2 justify-end">
              <button
                onClick={() => { setShowImportModal(false); setImportPreview(null); }}
                className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={commitImport}
                className="bg-green-600 text-white px-6 py-2 rounded hover:bg-green-700"
              >
                Confirm Import
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WholesalerDashboard;
