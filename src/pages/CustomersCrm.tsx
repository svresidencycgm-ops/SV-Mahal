import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppContext';
import { Search, User, Plus, Phone, Mail, MapPin, ClipboardList, X, MessageCircle, Check } from 'lucide-react';
import type { Customer } from '../types';

const FESTIVAL_PRESETS = [
  {
    id: 'pongal',
    label: '🌾 Happy Pongal',
    text: 'Happy Pongal, {name}! 🌾✨ Wishing you & your family abundant joy, prosperity, and warmth. Warm regards, SV Residency & SV Thirumana Mahal, Chengam.'
  },
  {
    id: 'diwali',
    label: '🪔 Happy Diwali',
    text: 'Happy Diwali, {name}! 🪔✨ May the Festival of Lights bring peace, happiness & prosperity to your home. Warm wishes from SV Residency & SV Thirumana Mahal!'
  },
  {
    id: 'tamil-new-year',
    label: '🌸 Tamil New Year',
    text: 'இனிய தமிழ் புத்தாண்டு நல்வாழ்த்துக்கள் {name}! 🌸✨ Wishing you a blessed and prosperous year ahead. Warm regards, SV Residency & SV Mahal.'
  },
  {
    id: 'new-year',
    label: '🎉 New Year',
    text: 'Happy New Year, {name}! 🎉✨ Wishing you a joyful & successful year ahead! Warm regards, SV Residency & SV Thirumana Mahal.'
  },
  {
    id: 'custom',
    label: '✍️ Custom Occasion',
    text: 'Warm greetings {name}! 🙏 Thank you for being a valued guest of SV Residency & SV Thirumana Mahal, Chengam.'
  }
];

export const CustomersCrm: React.FC = () => {
  const { customers, addCustomer, getCustomerMetrics, setSelectedBooking, addToast } = useApp();

  const [search, setSearch] = useState('');
  const [selectedCust, setSelectedCust] = useState<Customer | null>(null);
  
  // Drawer states
  const [isAddOpen, setIsAddOpen] = useState(false);

  // WhatsApp Festival Wishes states (Single or Bulk)
  const [selectedCustIds, setSelectedCustIds] = useState<string[]>([]);
  const [isWishModalOpen, setIsWishModalOpen] = useState(false);
  const [wishTargets, setWishTargets] = useState<Customer[]>([]);
  const [selectedFestivalId, setSelectedFestivalId] = useState('pongal');
  const [wishMessage, setWishMessage] = useState(FESTIVAL_PRESETS[0].text);
  const [sentCustIds, setSentCustIds] = useState<string[]>([]);

  // Add customer form state
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  // Filter list
  const filteredCustomers = customers.filter(c => {
    const query = search.toLowerCase().trim();
    return (
      c.name.toLowerCase().includes(query) ||
      c.phone.includes(query) ||
      c.email.toLowerCase().includes(query)
    );
  });

  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !email.trim()) {
      alert('Please fill in required fields (Name, Phone, Email).');
      return;
    }

    addCustomer({
      name,
      phone,
      email,
      address,
      notes
    });

    // Reset
    setName('');
    setPhone('');
    setEmail('');
    setAddress('');
    setNotes('');
    setIsAddOpen(false);
  };

  return (
    <div className={`animate-fade-in ${selectedCust ? 'crm-grid-split' : ''}`} style={{ display: 'grid', transition: 'all 0.3s', minWidth: 0 }}>
      
      {/* LEFT COLUMN: CUSTOMERS LIST */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0 }}>
        <div className="crm-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ fontSize: '1.5rem', color: '#0F172A', margin: 0, fontFamily: 'var(--font-sans)', fontWeight: 800 }}>
              Customers Database CRM
            </h2>
            <p style={{ fontSize: '0.85rem', color: '#64748B', margin: '4px 0 0 0' }}>
              Maintain verified customer stay logs, contact listings, and profile history records.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => {
                const targets = selectedCustIds.length > 0
                  ? filteredCustomers.filter(c => selectedCustIds.includes(c.id))
                  : filteredCustomers;
                if (targets.length === 0) {
                  addToast('No Customers', 'No registered customers match the current filter.', 'warning');
                  return;
                }
                setWishTargets(targets);
                setSentCustIds([]);
                setIsWishModalOpen(true);
              }}
              style={{
                padding: '9px 16px',
                backgroundColor: '#16A34A',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '8px',
                fontWeight: 800,
                fontSize: '0.82rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 4px 12px rgba(22, 163, 74, 0.25)'
              }}
            >
              <MessageCircle size={15} /> Festival WhatsApp Wishes {selectedCustIds.length > 0 ? `(${selectedCustIds.length})` : `(All ${filteredCustomers.length})`}
            </button>

            <button
              onClick={() => setIsAddOpen(true)}
              style={{
                padding: '9px 16px',
                backgroundColor: '#0F172A',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '8px',
                fontWeight: 700,
                fontSize: '0.82rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <Plus size={14} /> Add Customer
            </button>
          </div>
        </div>

        {/* Search filter */}
        <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #CBD5E1', borderRadius: '6px', padding: '8px 14px', backgroundColor: '#FFFFFF', boxShadow: 'var(--shadow-sm)' }}>
          <Search size={16} color="#94A3B8" style={{ marginRight: '8px' }} />
          <input
            type="text"
            placeholder="Search database by client name, mobile, email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ border: 'none', background: 'none', outline: 'none', width: '100%', fontSize: '0.85rem' }}
          />
        </div>

        {/* Customer Table */}
        <div className="table-container shadow-sm">
          {filteredCustomers.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 20px', color: '#94A3B8', fontSize: '0.9rem' }}>
              No customer records found.
            </div>
          ) : (
            <table className="crm-table">
              <thead>
                <tr>
                  <th style={{ width: '38px' }}>
                    <input
                      type="checkbox"
                      aria-label="Select all customers"
                      checked={filteredCustomers.length > 0 && filteredCustomers.every(c => selectedCustIds.includes(c.id))}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedCustIds(filteredCustomers.map(c => c.id));
                        } else {
                          setSelectedCustIds([]);
                        }
                      }}
                    />
                  </th>
                  <th>Client</th>
                  <th>Contact Info</th>
                  <th>Location</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.map(c => {
                  const metrics = getCustomerMetrics(c.phone);
                  const isChecked = selectedCustIds.includes(c.id);
                  return (
                    <tr
                      key={c.id}
                      style={{
                        backgroundColor: selectedCust?.id === c.id ? '#EFF6FF' : (isChecked ? '#F0FDF4' : '#FFFFFF'),
                        cursor: 'pointer'
                      }}
                      onClick={() => setSelectedCust(c)}
                    >
                      <td onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedCustIds(prev => [...prev, c.id]);
                            } else {
                              setSelectedCustIds(prev => prev.filter(id => id !== c.id));
                            }
                          }}
                        />
                      </td>
                      <td>
                        <div style={{ fontWeight: 700, color: '#0F172A' }}>{c.name}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748B' }}>ID: {c.id}</div>
                      </td>
                      <td>
                        <div style={{ fontSize: '0.85rem' }}>{c.phone}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748B' }}>{c.email}</div>
                        <div style={{ fontSize: '0.7rem', color: '#C9A227', fontWeight: 600 }}>
                          {metrics.totalBookings} stays • ₹{metrics.totalSpent.toLocaleString()} spent
                        </div>
                      </td>
                      <td style={{ fontSize: '0.8rem', color: '#64748B' }}>
                        {c.address.substring(0, 30)}{c.address.length > 30 ? '...' : ''}
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={() => {
                              setWishTargets([c]);
                              setSentCustIds([]);
                              setIsWishModalOpen(true);
                            }}
                            title="Send WhatsApp Festival Wishes"
                            style={{
                              padding: '5px 9px',
                              borderRadius: '6px',
                              backgroundColor: '#DCFCE7',
                              border: '1px solid #86EFAC',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              color: '#15803D',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            <MessageCircle size={13} /> WhatsApp
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedCust(c)}
                            style={{
                              padding: '5px 9px',
                              borderRadius: '6px',
                              backgroundColor: '#F1F5F9',
                              border: '1px solid #CBD5E1',
                              fontSize: '0.74rem',
                              fontWeight: 600,
                              color: '#475569',
                              cursor: 'pointer'
                            }}
                          >
                            Profile
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* RIGHT COLUMN: ACTIVE PROFILE DRAWER PANEL */}
      {selectedCust && (
        <div
          className="animate-fade-in"
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '8px',
            border: '1px solid #E2E8F0',
            padding: '24px',
            boxShadow: 'var(--shadow-md)',
            alignSelf: 'flex-start',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
            position: 'sticky',
            top: '84px'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '10px' }}>
            <h3 style={{ fontSize: '1.2rem', color: '#0F172A', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <User size={18} color="#C9A227" /> Client Profile
            </h3>
            <button
              onClick={() => setSelectedCust(null)}
              style={{ background: 'none', border: 'none', color: '#94A3B8', cursor: 'pointer' }}
            >
              <X size={18} />
            </button>
          </div>

          {/* Details header */}
          <div>
            <h4 style={{ fontFamily: 'var(--font-sans)', fontSize: '1.25rem', color: '#0F172A', fontWeight: 800 }}>{selectedCust.name}</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '10px', fontSize: '0.85rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#475569' }}>
                <Phone size={14} color="#64748B" /> {selectedCust.phone}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#475569' }}>
                <Mail size={14} color="#64748B" /> {selectedCust.email}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#475569' }}>
                <MapPin size={14} color="#64748B" /> {selectedCust.address}
              </div>
            </div>
            {selectedCust.notes && (
              <div style={{ marginTop: '12px', fontSize: '0.8rem', padding: '8px 10px', backgroundColor: '#F8FAFC', borderLeft: '3px solid #CBD5E1', borderRadius: '4px', fontStyle: 'italic', color: '#64748B' }}>
                Note: {selectedCust.notes}
              </div>
            )}
          </div>

          {/* Calculated Metrics */}
          {(() => {
            const m = getCustomerMetrics(selectedCust.phone);
            return (
              <>
                <div className="crm-grid-2">
                  <div style={{ padding: '12px', borderRadius: '6px', border: '1px solid #E2E8F0', backgroundColor: '#F8FAFC' }}>
                    <div style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 700 }}>TOTAL BOOKINGS</div>
                    <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0F172A' }}>{m.totalBookings}</div>
                  </div>
                  <div style={{ padding: '12px', borderRadius: '6px', border: '1px solid #E2E8F0', backgroundColor: '#F8FAFC' }}>
                    <div style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 700 }}>LAST STAY DATE</div>
                    <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0F172A', marginTop: '4px' }}>{m.lastBookingDate}</div>
                  </div>
                  <div style={{ padding: '12px', borderRadius: '6px', border: '1px solid #E2E8F0', backgroundColor: '#F8FAFC' }}>
                    <div style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 700 }}>TOTAL REVENUE</div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#16A34A' }}>₹{m.totalSpent.toLocaleString()}</div>
                  </div>
                  <div style={{ padding: '12px', borderRadius: '6px', border: '1px solid #E2E8F0', backgroundColor: '#F8FAFC' }}>
                    <div style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 700 }}>OUTSTANDING</div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 800, color: m.outstandingAmount > 0 ? '#DC2626' : '#16A34A' }}>
                      ₹{m.outstandingAmount.toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* History Lists */}
                <div>
                  <h4 style={{ fontFamily: 'var(--font-sans)', fontSize: '0.9rem', fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '10px' }}>
                    <ClipboardList size={14} color="#C9A227" /> Booking History Log
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '180px', overflowY: 'auto' }}>
                    {m.bookings.length === 0 ? (
                      <div style={{ fontSize: '0.8rem', color: '#94A3B8', fontStyle: 'italic' }}>No reservations logged.</div>
                    ) : (
                      m.bookings.map(b => (
                        <div
                          key={b.id}
                          onClick={() => setSelectedBooking(b)}
                          style={{
                            padding: '8px 10px',
                            border: '1px solid #E2E8F0',
                            borderRadius: '4px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: '0.8rem',
                            cursor: 'pointer'
                          }}
                        >
                          <div>
                            <span style={{ fontWeight: 700, color: '#334155' }}>{b.id}</span>
                            <div style={{ fontSize: '0.7rem', color: '#64748B' }}>
                              {b.serviceType === 'room' ? 'Room Suite' : b.eventDetails?.eventType} | {b.checkInDate}
                            </div>
                          </div>
                          <span style={{ fontWeight: 600, color: '#0F172A' }}>₹{b.financials.total.toLocaleString()}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* ADD CUSTOMER MODAL DRAWER OVERLAY */}
      {isAddOpen && createPortal(
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.68)', backdropFilter: 'blur(4px)', zIndex: 99995, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '12px' }}>
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '14px', padding: '24px', maxWidth: '440px', width: '100%', maxHeight: '92dvh', overflowY: 'auto', position: 'relative', boxShadow: '0 24px 48px rgba(15, 23, 42, 0.28)' }}>
            <button onClick={() => setIsAddOpen(false)} style={{ position: 'absolute', top: '16px', right: '16px', background: 'none', border: 'none', color: '#94A3B8', cursor: 'pointer' }}>
              <X size={18} />
            </button>
            <h3 style={{ fontSize: '1.2rem', color: '#0F172A', fontWeight: 700, marginBottom: '16px', fontFamily: 'var(--font-sans)' }}>
              Add New Customer Profile
            </h3>

            <form onSubmit={handleCreateCustomer} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700, marginBottom: '4px' }}>CLIENT NAME *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter full name"
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700, marginBottom: '4px' }}>MOBILE NUMBER *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').substring(0, 10))}
                  placeholder="10-digit number"
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700, marginBottom: '4px' }}>EMAIL ADDRESS *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="client@domain.com"
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700, marginBottom: '4px' }}>CONTACT ADDRESS</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street details, City"
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700, marginBottom: '4px' }}>NOTES</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.85rem', resize: 'vertical' }}
                />
              </div>

              <button
                type="submit"
                style={{
                  padding: '10px',
                  backgroundColor: '#0F172A',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '4px',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  marginTop: '6px'
                }}
              >
                Create Customer Profile
              </button>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* FESTIVAL / OCCASION WHATSAPP WISHES MODAL (SINGLE OR BULK) */}
      {isWishModalOpen && createPortal(
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.72)',
            backdropFilter: 'blur(4px)',
            zIndex: 99995,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
          onClick={(e) => { if (e.target === e.currentTarget) setIsWishModalOpen(false); }}
        >
          <div style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            width: '100%',
            maxWidth: '640px',
            maxHeight: '90vh',
            overflowY: 'auto',
            boxShadow: '0 25px 50px rgba(15, 23, 42, 0.35)',
            border: '1px solid #E2E8F0'
          }}>
            <div style={{
              padding: '18px 22px',
              backgroundColor: '#0F172A',
              color: '#FFFFFF',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: '3px solid #16A34A'
            }}>
              <div>
                <div style={{ fontSize: '0.7rem', color: '#86EFAC', fontWeight: 800, textTransform: 'uppercase' }}>
                  WhatsApp Festival &amp; Occasion Greetings
                </div>
                <h3 style={{ margin: '2px 0 0 0', fontSize: '1.15rem', fontWeight: 800 }}>
                  📲 Send Wishes ({wishTargets.length === 1 ? wishTargets[0].name : `${wishTargets.length} Customers Selected`})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsWishModalOpen(false)}
                style={{ border: 'none', background: 'rgba(255,255,255,0.12)', color: '#FFFFFF', width: '32px', height: '32px', borderRadius: '8px', cursor: 'pointer', fontWeight: 800 }}
              >
                ✕
              </button>
            </div>

            <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Festival Preset Pills */}
              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, color: '#475569', marginBottom: '8px', textTransform: 'uppercase' }}>
                  Select Festival / Occasion Template
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {FESTIVAL_PRESETS.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedFestivalId(p.id);
                        setWishMessage(p.text);
                      }}
                      style={{
                        padding: '7px 12px',
                        borderRadius: '20px',
                        border: selectedFestivalId === p.id ? 'none' : '1px solid #CBD5E1',
                        backgroundColor: selectedFestivalId === p.id ? '#16A34A' : '#F8FAFC',
                        color: selectedFestivalId === p.id ? '#FFFFFF' : '#334155',
                        fontWeight: 700,
                        fontSize: '0.78rem',
                        cursor: 'pointer'
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Editable Message */}
              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, color: '#475569', marginBottom: '6px', textTransform: 'uppercase' }}>
                  Greeting Message (<code style={{ color: '#2563EB' }}>{'{name}'}</code> auto-fills each customer&apos;s name)
                </label>
                <textarea
                  rows={3}
                  value={wishMessage}
                  onChange={(e) => setWishMessage(e.target.value)}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', resize: 'vertical' }}
                />
              </div>

              {/* Dispatch List (Single or Bulk) */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#0F172A' }}>
                    {wishTargets.length === 1 ? 'Recipient' : `Bulk Dispatch Queue (${sentCustIds.length}/${wishTargets.length} Sent)`}
                  </span>
                  {wishTargets.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const bulkList = wishTargets.map(c => `${c.name} (${c.phone}): ${wishMessage.replace(/\{name\}/g, c.name)}`).join('\n\n');
                        navigator.clipboard?.writeText(bulkList);
                        addToast('Copied Bulk List', `Copied ${wishTargets.length} personalized messages to clipboard.`, 'success');
                      }}
                      style={{ padding: '4px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', backgroundColor: '#F8FAFC', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer', color: '#334155' }}
                    >
                      📋 Copy All Messages
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '240px', overflowY: 'auto' }}>
                  {wishTargets.map(c => {
                    const cleanPhone = c.phone.replace(/[^0-9]/g, '');
                    const waPhone = cleanPhone.startsWith('91') ? cleanPhone : `91${cleanPhone}`;
                    const personalized = wishMessage.replace(/\{name\}/g, c.name);
                    const waUrl = `https://api.whatsapp.com/send?phone=${waPhone}&text=${encodeURIComponent(personalized)}`;
                    const isSent = sentCustIds.includes(c.id);

                    return (
                      <div key={c.id} style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        border: isSent ? '1px solid #86EFAC' : '1px solid #E2E8F0',
                        backgroundColor: isSent ? '#F0FDF4' : '#F8FAFC'
                      }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 800, fontSize: '0.84rem', color: '#0F172A' }}>{c.name}</div>
                          <div style={{ fontSize: '0.74rem', color: '#64748B' }}>+{waPhone}</div>
                        </div>
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            setSentCustIds(prev => prev.includes(c.id) ? prev : [...prev, c.id]);
                          }}
                          style={{
                            padding: '7px 14px',
                            borderRadius: '8px',
                            backgroundColor: isSent ? '#15803D' : '#16A34A',
                            color: '#FFFFFF',
                            fontWeight: 800,
                            fontSize: '0.78rem',
                            textDecoration: 'none',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            flexShrink: 0
                          }}
                        >
                          {isSent ? <><Check size={14} /> Sent</> : <><MessageCircle size={14} /> Send Wish</>}
                        </a>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
};
