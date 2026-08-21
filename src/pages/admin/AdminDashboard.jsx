import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

const AdminDashboard = () => {
  const [pendingWholesalers, setPendingWholesalers] = useState([]);
  const [pendingRetailers, setPendingRetailers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(null);
  const [rejectionNote, setRejectionNote] = useState('');
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [selectedEntity, setSelectedEntity] = useState(null);

  useEffect(() => {
    loadPendingApplications();
  }, []);

  const loadPendingApplications = async () => {
    setLoading(true);
    
    const [wData, rData] = await Promise.all([
      supabase
        .from('wholesalers')
        .select('*')
        .eq('verification_status', 'pending')
        .order('created_at', { ascending: false }),
      supabase
        .from('retailers')
        .select('*')
        .eq('verification_status', 'pending')
        .order('created_at', { ascending: false }),
    ]);

    if (!wData.error) setPendingWholesalers(wData.data || []);
    if (!rData.error) setPendingRetailers(rData.data || []);
    
    setLoading(false);
  };

  const handleVerify = async (id, type) => {
    setProcessing(id);
    const table = type === 'wholesaler' ? 'wholesalers' : 'retailers';
    
    const { error } = await supabase
      .from(table)
      .update({
        verification_status: 'verified',
        verification_notes: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (!error) {
      alert(`${type === 'wholesaler' ? 'Wholesaler' : 'Retailer'} verified successfully!`);
      loadPendingApplications();
    } else {
      alert('Error updating verification status: ' + error.message);
    }
    
    setProcessing(null);
    setShowRejectModal(false);
    setRejectionNote('');
  };

  const handleReject = async () => {
    if (!rejectionNote.trim()) {
      alert('Please provide a reason for rejection.');
      return;
    }

    setProcessing(selectedEntity.id);
    const table = selectedEntity.type === 'wholesaler' ? 'wholesalers' : 'retailers';
    
    const { error } = await supabase
      .from(table)
      .update({
        verification_status: 'rejected',
        verification_notes: rejectionNote,
        updated_at: new Date().toISOString(),
      })
      .eq('id', selectedEntity.id);

    if (!error) {
      alert(`${selectedEntity.type === 'wholesaler' ? 'Wholesaler' : 'Retailer'} rejected.`);
      loadPendingApplications();
    } else {
      alert('Error rejecting application: ' + error.message);
    }
    
    setProcessing(null);
    setShowRejectModal(false);
    setRejectionNote('');
  };

  const openRejectModal = (entity, type) => {
    setSelectedEntity({ id: entity.id, type });
    setRejectionNote('');
    setShowRejectModal(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        Loading...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-blue-600 text-white py-4 px-4 shadow-md">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <h1 className="text-2xl font-bold">Admin Dashboard - Verification Queue</h1>
          <a href="/" className="hover:underline">Back to Home</a>
        </div>
      </header>

      <main className="max-w-7xl mx-auto py-8 px-4">
        {/* Wholesalers Section */}
        <section className="mb-8">
          <h2 className="text-2xl font-bold text-gray-800 mb-4">
            Pending Wholesaler Applications ({pendingWholesalers.length})
          </h2>
          
          {pendingWholesalers.length === 0 ? (
            <div className="bg-white rounded-lg shadow p-6 text-center text-gray-500">
              No pending wholesaler applications.
            </div>
          ) : (
            <div className="space-y-4">
              {pendingWholesalers.map(w => (
                <div key={w.id} className="bg-white rounded-lg shadow p-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <div>
                      <h3 className="font-bold text-lg">{w.business_name}</h3>
                      <p className="text-gray-600">{w.city}</p>
                      <p className="text-sm text-gray-500">Applied: {new Date(w.created_at).toLocaleDateString()}</p>
                    </div>
                    <div className="space-y-1 text-sm">
                      <p><strong>Email:</strong> {w.email}</p>
                      <p><strong>Phone:</strong> {w.contact_phone}</p>
                      {w.contact_whatsapp && <p><strong>WhatsApp:</strong> {w.contact_whatsapp}</p>}
                    </div>
                  </div>
                  
                  <div className="bg-gray-50 p-4 rounded mb-4">
                    <h4 className="font-semibold mb-2">License & Registration Numbers</h4>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-sm">
                      <div><strong>PAN:</strong> {w.pan_number}</div>
                      <div><strong>VAT:</strong> {w.vat_number || 'N/A'}</div>
                      <div><strong>Registration:</strong> {w.registration_number}</div>
                      <div><strong>OCR:</strong> {w.ocr_number}</div>
                      <div><strong>DDA License:</strong> {w.dda_license_number}</div>
                    </div>
                  </div>
                  
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleVerify(w.id, 'wholesaler')}
                      disabled={processing === w.id}
                      className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 disabled:bg-gray-400"
                    >
                      {processing === w.id ? 'Processing...' : '✓ Verify'}
                    </button>
                    <button
                      onClick={() => openRejectModal(w, 'wholesaler')}
                      disabled={processing === w.id}
                      className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 disabled:bg-gray-400"
                    >
                      {processing === w.id ? 'Processing...' : '✗ Reject'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Retailers Section */}
        <section>
          <h2 className="text-2xl font-bold text-gray-800 mb-4">
            Pending Retailer Applications ({pendingRetailers.length})
          </h2>
          
          {pendingRetailers.length === 0 ? (
            <div className="bg-white rounded-lg shadow p-6 text-center text-gray-500">
              No pending retailer applications.
            </div>
          ) : (
            <div className="space-y-4">
              {pendingRetailers.map(r => (
                <div key={r.id} className="bg-white rounded-lg shadow p-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <div>
                      <h3 className="font-bold text-lg">{r.business_name}</h3>
                      <p className="text-gray-600">{r.city}</p>
                      <p className="text-sm text-gray-500">Applied: {new Date(r.created_at).toLocaleDateString()}</p>
                    </div>
                    <div className="space-y-1 text-sm">
                      <p><strong>Email:</strong> {r.email}</p>
                      <p><strong>Phone:</strong> {r.contact_phone}</p>
                    </div>
                  </div>
                  
                  <div className="bg-gray-50 p-4 rounded mb-4">
                    <h4 className="font-semibold mb-2">License & Registration Numbers</h4>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-sm">
                      <div><strong>PAN:</strong> {r.pan_number}</div>
                      <div><strong>VAT:</strong> {r.vat_number || 'N/A'}</div>
                      <div><strong>Registration:</strong> {r.registration_number}</div>
                      <div><strong>OCR:</strong> {r.ocr_number}</div>
                      <div><strong>DDA License:</strong> {r.dda_license_number}</div>
                    </div>
                  </div>
                  
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleVerify(r.id, 'retailer')}
                      disabled={processing === r.id}
                      className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 disabled:bg-gray-400"
                    >
                      {processing === r.id ? 'Processing...' : '✓ Verify'}
                    </button>
                    <button
                      onClick={() => openRejectModal(r, 'retailer')}
                      disabled={processing === r.id}
                      className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 disabled:bg-gray-400"
                    >
                      {processing === r.id ? 'Processing...' : '✗ Reject'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Reject Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-xl font-bold mb-4">Reject Application</h3>
            <p className="text-gray-600 mb-4">
              Please provide a reason for rejecting this application:
            </p>
            <textarea
              value={rejectionNote}
              onChange={(e) => setRejectionNote(e.target.value)}
              placeholder="Enter rejection reason..."
              rows="4"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 mb-4"
            />
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => {
                  setShowRejectModal(false);
                  setRejectionNote('');
                  setSelectedEntity(null);
                }}
                className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleReject}
                disabled={processing === selectedEntity?.id}
                className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 disabled:bg-gray-400"
              >
                {processing === selectedEntity?.id ? 'Processing...' : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
