import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { 
  Building, Check, Search, Upload, Info, FileText, Camera, ShieldAlert,
  X, DoorOpen, DoorClosed
} from 'lucide-react';
import type { Room, AdditionalChargeItem, Booking } from '../types';
import { invoiceService } from '../services/invoiceService';
import { uploadToCloudinary } from '../services/cloudinary';
import { CameraCaptureModal } from '../components/CameraCaptureModal';
import { AcknowledgeReceiptModal } from '../components/AcknowledgeReceiptModal';

interface OnsiteBookingCrmProps {
  initialServiceType?: 'room' | 'mahal';
  onClose?: () => void;
}

export const OnsiteBookingCrm: React.FC<OnsiteBookingCrmProps> = ({ initialServiceType, onClose }) => {
  const { rooms, customers, datePriceOverrides, addBooking, addToast, setView } = useApp();

  // Unified Desk Type
  const [serviceType, setServiceType] = useState<'room' | 'mahal'>(initialServiceType || 'room');
  const [currentStep, setCurrentStep] = useState<number>(1);

  useEffect(() => {
    if (initialServiceType) {
      setServiceType(initialServiceType);
    }
  }, [initialServiceType]);

  // Step 1: Room Number Selection & Custom Rate
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [rateType, setRateType] = useState<'standard' | 'custom'>('standard');
  const [customPrice, setCustomPrice] = useState<string>('');

  // Step 2: Stay Dates & Times
  const [checkInDateTime, setCheckInDateTime] = useState<string>('');
  const [checkOutDateTime, setCheckOutDateTime] = useState<string>('');
  const [guestCount, setGuestCount] = useState<number>(2);
  const [extraBeds, setExtraBeds] = useState<number>(0);
  const [extraBedPrice, setExtraBedPrice] = useState<number>(500);
  // Step 3: Guest Profiles & Search
  const [phoneQuery, setPhoneQuery] = useState('');
  const [matchedCustomer, setMatchedCustomer] = useState<any>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');

  // Step 4: Documents Upload
  const [aadhaarPics, setAadhaarPics] = useState<string[]>([]);
  const [membersPic, setMembersPic] = useState<string>('');
  const [idReceivedPhysical, setIdReceivedPhysical] = useState(false);
  const [cameraTarget, setCameraTarget] = useState<null | { kind: 'aadhaar'; idx: number } | { kind: 'members' }>(null);

  // Additional Check-in Requirements
  const [additionalCharges, setAdditionalCharges] = useState<AdditionalChargeItem[]>([]);
  const [newReqLabel, setNewReqLabel] = useState('');
  const [newReqPrice, setNewReqPrice] = useState('');
  const [ackBooking, setAckBooking] = useState<Booking | null>(null);

  // Step 5: Company Info
  const [isCompanyBooking, setIsCompanyBooking] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [companyGst, setCompanyGst] = useState('');
  const [companyContact, setCompanyContact] = useState('');

  // Step 6: Bill Type & Settlement
  const [billingType, setBillingType] = useState<'GST' | 'Normal'>('GST');
  const [discount, setDiscount] = useState(0);
  const [advancePaid, setAdvancePaid] = useState(0);
  const [payMethod, setPayMethod] = useState<'Cash' | 'UPI' | 'Card' | 'Bank Transfer'>('Cash');
  const [refNum, setRefNum] = useState('');
  const [razorpayPaymentId, setRazorpayPaymentId] = useState('');

  // Search customer handler
  useEffect(() => {
    if (phoneQuery.length >= 4) {
      const match = customers.find(c => c.phone.includes(phoneQuery));
      if (match) {
        setMatchedCustomer(match);
      } else {
        setMatchedCustomer(null);
      }
    } else {
      setMatchedCustomer(null);
    }
  }, [phoneQuery, customers]);

  const selectMatchedCustomer = () => {
    if (matchedCustomer) {
      setName(matchedCustomer.name);
      setPhone(matchedCustomer.phone);
      setEmail(matchedCustomer.email || '');
      setAddress(matchedCustomer.address || '');
      addToast('Profile Loaded', `Selected guest profile for ${matchedCustomer.name}.`, 'success');
      setPhoneQuery('');
      setMatchedCustomer(null);
    }
  };

  // Helper: Format DateTime for display
  const formatDateTimeDisplay = (dtStr: string) => {
    if (!dtStr) return 'N/A';
    try {
      const dt = new Date(dtStr);
      return dt.toLocaleString('en-IN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    } catch {
      return dtStr;
    }
  };

  // Helper: add 24 hours to YYYY-MM-DDTHH:mm
  const add24HoursLocal = (dtStr: string) => {
    if (!dtStr) return '';
    const d = new Date(dtStr);
    if (isNaN(d.getTime())) return '';
    d.setTime(d.getTime() + 24 * 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  // Calculations
  const getCalculatedTotals = () => {
    const checkInDateStr = checkInDateTime ? checkInDateTime.split('T')[0] : new Date().toISOString().split('T')[0];
    const overrideRate = selectedRoom ? datePriceOverrides?.[checkInDateStr]?.[selectedRoom.id] : undefined;
    const baseRoomPrice = selectedRoom ? (overrideRate ?? selectedRoom.price) : 1500;
    const roomRate = selectedRoom
      ? (rateType === 'custom' ? (Number(customPrice) || baseRoomPrice) : baseRoomPrice)
      : 1500;
    const extraReqSum = additionalCharges.reduce((s, item) => s + (Number(item.price) || 0), 0);
    const effectiveOutDt = checkOutDateTime || add24HoursLocal(checkInDateTime);

    if (serviceType === 'room') {
      return invoiceService.calculateRoomFinancials(
        checkInDateStr,
        effectiveOutDt ? effectiveOutDt.split('T')[0] : new Date(Date.now() + 86400000).toISOString().split('T')[0],
        roomRate,
        1, // Room Qty
        discount,
        advancePaid,
        billingType,
        (extraBeds * extraBedPrice) + extraReqSum
      );
    } else {
      // Mahal package total defaults to 150000 if basic standard
      const pkgPrice = 150000;
      return invoiceService.calculateMahalFinancials(
        pkgPrice,
        true, // Decorator
        false, // Catering
        guestCount,
        discount,
        advancePaid,
        billingType
      );
    }
  };

  const financials = getCalculatedTotals();

  // Validate step navigation
  const canGoToNextStep = () => {
    if (currentStep === 1) {
      if (serviceType === 'room' && !selectedRoom) return false;
      if (serviceType === 'room' && rateType === 'custom' && (!customPrice || Number(customPrice) <= 0)) return false;
      return true;
    }
    if (currentStep === 2) {
      if (!checkInDateTime) return false;
      const effectiveOut = checkOutDateTime || add24HoursLocal(checkInDateTime);
      const s = new Date(checkInDateTime).getTime();
      const e = new Date(effectiveOut).getTime();
      if (e <= s) return false;
      return true;
    }
    if (currentStep === 3) {
      if (!name.trim() || phone.length < 10) return false;
      if (isCompanyBooking && (!companyName.trim() || !companyGst.trim())) return false;
      return true;
    }
    if (currentStep === 4) {
      // At least one Aadhaar picture must be uploaded OR physical hard copy toggled ON
      const hasAadhaar = idReceivedPhysical || aadhaarPics.some(p => !!p);
      const hasMembersPic = !!membersPic;
      return hasAadhaar && hasMembersPic;
    }
    return true;
  };

  const handleRegisterOnsiteBooking = (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedRoom && serviceType === 'room') {
      alert('Please select a room number.');
      return;
    }

    if (payMethod === 'UPI' && !razorpayPaymentId) {
      alert('Please complete Razorpay UPI payment before booking.');
      return;
    }

    const checkInDateStr = checkInDateTime.split('T')[0];
    const effectiveOutDt = checkOutDateTime || add24HoursLocal(checkInDateTime);
    const overrideRate = selectedRoom ? datePriceOverrides?.[checkInDateStr]?.[selectedRoom.id] : undefined;
    const baseRoomPrice = selectedRoom ? (overrideRate ?? selectedRoom.price) : 1500;
    const roomRate = selectedRoom
      ? (rateType === 'custom' ? (Number(customPrice) || baseRoomPrice) : baseRoomPrice)
      : 1500;

    const bData = {
      customerName: name.toUpperCase(),
      customerPhone: phone,
      customerEmail: email,
      customerAddress: address.toUpperCase(),
      serviceType: serviceType,
      serviceId: serviceType === 'room' ? selectedRoom!.id : 'mahal-sv',
      roomIds: serviceType === 'room' ? [selectedRoom!.id] : undefined,
      checkInDate: checkInDateStr,
      checkOutDate: serviceType === 'room' ? effectiveOutDt.split('T')[0] : checkInDateStr,
      actualCheckInTime: formatDateTimeDisplay(checkInDateTime),
      actualCheckOutTime: serviceType === 'room' ? formatDateTimeDisplay(effectiveOutDt) : undefined,
      guestCount: Number(guestCount),
      roomCount: serviceType === 'room' ? 1 : undefined,
      extraBeds: serviceType === 'room' ? extraBeds : undefined,
      extraBedPrice: serviceType === 'room' ? extraBedPrice : undefined,
      additionalCharges: additionalCharges.length > 0 ? additionalCharges : undefined,
      idType: 'Aadhaar Card',
      idNumber: idReceivedPhysical ? 'Physical Hard Copy Received' : 'Aadhaar Attached',
      identityPic: idReceivedPhysical ? '' : (aadhaarPics[0] || ''),
      identityPics: idReceivedPhysical ? [] : aadhaarPics.filter(Boolean),
      idReceivedPhysical,
      membersPic: membersPic,
      companyName: isCompanyBooking ? companyName.toUpperCase() : undefined,
      companyGst: isCompanyBooking ? companyGst.toUpperCase() : undefined,
      companyContact: isCompanyBooking ? companyContact.toUpperCase() : undefined,
      specialRequirements: `[ONSITE FRONT DESK] STANDARD/CUSTOM ROOM RATE APPLIED: ₹${roomRate}/NIGHT. PAID VIA ${payMethod.toUpperCase()}. REF NUM: ${refNum.toUpperCase() || 'N/A'}` + (extraBeds > 0 && serviceType === 'room' ? `\n[Extra Beds: ${extraBeds}, Manual Price Per Bed: ₹${extraBedPrice}]` : '') + (additionalCharges.length > 0 ? `\n[Additional Requirements: ${additionalCharges.map(a => `${a.label} (₹${a.price})`).join(', ')}]` : ''),
      billingType: billingType,
      financials: {
        subtotal: financials.subtotal,
        discount: financials.discount,
        tax: financials.tax,
        total: financials.total,
        advancePaid: financials.advancePaid,
        balanceDue: financials.balanceDue,
        cgst: financials.cgst,
        sgst: financials.sgst,
        roundOff: financials.roundOff,
        baseAmount: financials.baseAmount,
        razorpayPaymentId: payMethod === 'UPI' ? razorpayPaymentId : undefined,
        paymentTimestamp: payMethod === 'UPI' && razorpayPaymentId ? new Date().toISOString() : undefined
      },
      source: 'offline' as const, // Walk-in lodging is checked in immediately
      status: 'Checked-in' as const // Walk-in lodging is checked in immediately
    };

    const res = addBooking(bData);
    if (res.success) {
      addToast('Onsite Booking Created', 'The front-desk walk-in stay registration was completed.', 'success');
      if (window.confirm('Walk-In Check-In Complete! Do you want to send the Acknowledge Receipt now?')) {
        setAckBooking({
          ...bData,
          id: res.id || `RES-${Date.now()}`,
          paymentStatus: financials.balanceDue <= 0 ? 'Paid' : (financials.advancePaid > 0 ? 'Partially Paid' : 'Unpaid'),
          createdBy: 'Front Desk',
          createdAt: new Date().toISOString()
        } as Booking);
        return;
      }
      if (onClose) {
        onClose();
      } else {
        setView('crm/bookings');
      }
    } else {
      alert(res.error || 'Stay availability conflict detected. Please verify dates.');
    }
  };

  // Group Residency rooms by floor
  const residencyRooms = rooms.filter(r => r.floor !== 'Mahal');
  const mahalRooms = rooms.filter(r => r.floor === 'Mahal');

  const freeCount = residencyRooms.filter(r => r.status === 'Available').length;
  const cleaningCount = residencyRooms.filter(r => r.status === 'Cleaning').length;

  return (
    <div style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, sans-serif", backgroundColor: '#F8FAFC', minHeight: '100%' }}>
      
      {/* EXECUTIVE HERO MODAL HEADER */}
      <div className="onsite-hero-header" style={{
        background: 'linear-gradient(135deg, #0A2540 0%, #1E3A8A 100%)',
        color: '#FFFFFF',
        padding: onClose ? '22px 26px' : '24px 26px',
        borderRadius: onClose ? '0' : '16px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '14px',
        borderBottom: '3px solid #2563EB'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '3px 10px', borderRadius: '20px', backgroundColor: 'rgba(59, 130, 246, 0.25)', border: '1px solid rgba(147, 197, 253, 0.35)', color: '#93C5FD', fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.06em' }}>
              SV RESIDENCY • WALK-IN FRONT DESK
            </span>
            {serviceType === 'room' && (
              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#86EFAC' }}>
                🟢 {freeCount} Free {cleaningCount > 0 ? `• 🧹 ${cleaningCount} Cleaning` : ''}
              </span>
            )}
          </div>
          <h2 style={{ fontSize: '1.5rem', color: '#FFFFFF', fontWeight: 850, margin: 0, letterSpacing: '-0.02em' }}>
            Front-Desk Walk-In Check-In
          </h2>
          <p style={{ fontSize: '0.82rem', color: '#CBD5E1', margin: '4px 0 0 0' }}>
            Instant room key assignment, guest identification, and tax receipt settlement.
          </p>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              border: '1px solid rgba(255,255,255,0.2)',
              backgroundColor: 'rgba(255,255,255,0.1)',
              cursor: 'pointer',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.15s ease'
            }}
          >
            <X size={18} />
          </button>
        )}
      </div>

      <div className="onsite-body-pad" style={{ padding: '22px 24px', maxWidth: '1150px', margin: '0 auto' }}>

      {/* STEP TRACKER WIDGET */}
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '10px',
        justifyContent: 'space-between',
        marginBottom: '22px',
        backgroundColor: '#FFFFFF',
        padding: '14px 18px',
        borderRadius: '14px',
        border: '1px solid #E2E8F0',
        boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)'
      }}>
        {[
          { num: 1, label: serviceType === 'room' ? 'Choose Room' : 'Service' },
          { num: 2, label: 'Stay Dates' },
          { num: 3, label: 'Guest Details' },
          { num: 4, label: 'ID Verification' },
          { num: 5, label: 'Settlement' }
        ].map(step => {
          const isActive = currentStep === step.num;
          const isDone = currentStep > step.num;
          return (
          <div
            key={step.num}
            onClick={() => { if (isDone) setCurrentStep(step.num); }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 12px',
              borderRadius: '10px',
              backgroundColor: isActive ? '#EFF6FF' : (isDone ? '#F0FDF4' : 'transparent'),
              border: isActive ? '1px solid #BFDBFE' : '1px solid transparent',
              cursor: isDone ? 'pointer' : 'default',
              transition: 'all 0.15s ease'
            }}
          >
            <span style={{
              width: '26px',
              height: '26px',
              borderRadius: '50%',
              backgroundColor: isActive ? '#2563EB' : (isDone ? '#16A34A' : '#CBD5E1'),
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: '0.78rem',
              boxShadow: isActive ? '0 3px 8px rgba(37, 99, 235, 0.35)' : 'none'
            }}>
              {isDone ? <Check size={14} strokeWidth={2.5} /> : step.num}
            </span>
            <span style={{ fontSize: '0.8rem', fontWeight: isActive ? 800 : 600, color: isActive ? '#1D4ED8' : (isDone ? '#15803D' : '#64748B') }}>
              {step.label}
            </span>
          </div>
          );
        })}
      </div>

      {/* 2-COLUMN LAYOUT FOR DESKTOP, 1-COLUMN STACKED FOR MOBILE/TABLET */}
      <div className="responsive-wizard" style={{ gap: '20px', alignItems: 'start' }}>
        
        {/* Left Form View */}
        <div className="onsite-form-card" style={{ minWidth: 0, backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', padding: '24px', borderRadius: '16px', boxShadow: '0 6px 20px rgba(15, 23, 42, 0.04)' }}>
          
          {/* STEP 1: ROOM SELECTION */}
          {currentStep === 1 && (
            <div>
              <h3 style={{ margin: '0 0 8px 0', color: '#0F172A', fontWeight: 850, fontSize: '1.15rem' }}>
                {serviceType === 'room' ? 'Select Vacant Room' : 'Confirm SV Mahal Hall'}
              </h3>

              {serviceType === 'room' ? (
                <div>
                  <p style={{ fontSize: '0.8rem', color: '#64748B', marginBottom: '16px' }}>
                    Click an unlocked door below to assign the key. Red doors indicate occupied rooms and amber doors are cleaning.
                  </p>

                  <h4 style={{ fontSize: '0.82rem', color: '#0F172A', fontWeight: 800, textTransform: 'uppercase', marginBottom: '10px', borderBottom: '1px solid #F1F5F9', paddingBottom: '4px', letterSpacing: '0.04em' }}>
                    Residency Rooms (Floors 2 & 3 • {residencyRooms.length} Keys)
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(98px, 1fr))', gap: '10px', marginBottom: '20px' }}>
                    {residencyRooms.map(room => {
                      const isSel = selectedRoom?.id === room.id;
                      const isCleaning = room.status === 'Cleaning';
                      const isOccupied = room.status === 'Occupied' || room.status === 'Blocked' || room.status === 'Maintenance' || isCleaning;
                      return (
                        <button
                          key={room.id}
                          type="button"
                          onClick={() => { if (!isOccupied) setSelectedRoom(room); }}
                          style={{
                            padding: '11px 6px',
                            borderRadius: '12px',
                            border: isSel ? '2px solid #2563EB' : (isCleaning ? '1.5px solid #FDE68A' : (isOccupied ? '1.5px solid #FECACA' : '1.5px solid #E2E8F0')),
                            backgroundColor: isSel ? '#EFF6FF' : (isCleaning ? '#FFFBEB' : (isOccupied ? '#FEF2F2' : '#FFFFFF')),
                            color: isSel ? '#1D4ED8' : (isCleaning ? '#B45309' : (isOccupied ? '#DC2626' : '#0F172A')),
                            cursor: isOccupied ? 'not-allowed' : 'pointer',
                            fontWeight: 800,
                            textAlign: 'center',
                            transition: 'all 0.15s ease',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '3px',
                            boxShadow: isSel ? '0 4px 12px rgba(37, 99, 235, 0.2)' : '0 1px 3px rgba(15,23,42,0.03)'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            {isOccupied ? <DoorClosed size={15} color={isCleaning ? '#D97706' : '#DC2626'} /> : <DoorOpen size={15} color="#2563EB" />}
                            <span style={{ fontSize: '0.95rem', fontWeight: 850 }}>{room.number}</span>
                          </div>
                          <span style={{ fontSize: '0.62rem', fontWeight: 700, color: isCleaning ? '#B45309' : (isOccupied ? '#DC2626' : '#64748B'), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
                            {isCleaning ? '🧹 Cleaning' : (isOccupied ? 'Occupied' : room.type)}
                          </span>
                          {!isOccupied && (
                            <span style={{ fontSize: '0.64rem', fontWeight: 800, color: '#0284C7' }}>
                              ₹{room.price}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {mahalRooms.length > 0 && (
                    <>
                      <h4 style={{ fontSize: '0.82rem', color: '#0F172A', fontWeight: 800, textTransform: 'uppercase', marginBottom: '10px', borderBottom: '1px solid #F1F5F9', paddingBottom: '4px', letterSpacing: '0.04em' }}>
                        Mahal Guest Suites (Mahal Wing • {mahalRooms.length} Keys)
                      </h4>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(88px, 1fr))', gap: '8px', marginBottom: '20px' }}>
                        {mahalRooms.map(room => {
                          const isSel = selectedRoom?.id === room.id;
                          const isOccupied = room.status === 'Occupied' || room.status === 'Blocked' || room.status === 'Maintenance';
                          return (
                            <button
                              key={room.id}
                              type="button"
                              onClick={() => { if (!isOccupied) setSelectedRoom(room); }}
                              style={{
                                padding: '10px 6px',
                                borderRadius: '10px',
                                border: isSel ? '2px solid #2563EB' : (isOccupied ? '1.5px solid #FECACA' : '1.5px solid #E2E8F0'),
                                backgroundColor: isSel ? '#EFF6FF' : (isOccupied ? '#FEF2F2' : '#FFFFFF'),
                                color: isSel ? '#2563EB' : (isOccupied ? '#DC2626' : '#0F172A'),
                                cursor: isOccupied ? 'not-allowed' : 'pointer',
                                fontWeight: 800,
                                textAlign: 'center',
                                transition: 'all 0.15s ease',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: '4px'
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                {isOccupied ? <DoorClosed size={15} color="#DC2626" /> : <DoorOpen size={15} color="#2563EB" />}
                                <span style={{ fontSize: '0.92rem', fontWeight: 850 }}>{room.number}</span>
                              </div>
                              <span style={{ fontSize: '0.62rem', fontWeight: 600, color: isOccupied ? '#DC2626' : '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
                                {isOccupied ? 'Occupied' : room.type}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}

                  {selectedRoom && (
                    <div style={{ backgroundColor: '#F8FAFC', border: '1.5px solid #DBEAFE', padding: '16px', borderRadius: '12px', marginTop: '16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
                        <div>
                          <strong style={{ fontSize: '0.94rem', color: '#0F172A', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <Check size={16} color="#2563EB" strokeWidth={3} /> Selected: Door {selectedRoom.number}
                          </strong>
                          <span style={{ fontSize: '0.76rem', color: '#475569', display: 'block', marginTop: '2px' }}>
                            {selectedRoom.type} • {selectedRoom.floor} • Standard Rate: ₹{selectedRoom.price}/night
                          </span>
                        </div>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button
                            type="button"
                            onClick={() => setRateType('standard')}
                            style={{
                              padding: '6px 12px',
                              borderRadius: '8px',
                              border: 'none',
                              backgroundColor: rateType === 'standard' ? '#2563EB' : '#E2E8F0',
                              color: rateType === 'standard' ? '#FFFFFF' : '#475569',
                              fontWeight: 800,
                              fontSize: '0.74rem',
                              cursor: 'pointer'
                            }}
                          >
                            Standard Rate
                          </button>
                          <button
                            type="button"
                            onClick={() => setRateType('custom')}
                            style={{
                              padding: '6px 12px',
                              borderRadius: '8px',
                              border: 'none',
                              backgroundColor: rateType === 'custom' ? '#2563EB' : '#E2E8F0',
                              color: rateType === 'custom' ? '#FFFFFF' : '#475569',
                              fontWeight: 800,
                              fontSize: '0.74rem',
                              cursor: 'pointer'
                            }}
                          >
                            Custom Rate
                          </button>
                        </div>
                      </div>

                      {rateType === 'custom' && (
                        <div>
                          <label style={{ display: 'block', fontSize: '0.72rem', color: '#64748B', fontWeight: 800, marginBottom: '6px' }}>
                            ENTER CUSTOM RATE (INR PER NIGHT) *
                          </label>
                          <input
                            type="number"
                            placeholder="e.g. 1800"
                            value={customPrice}
                            onChange={(e) => setCustomPrice(e.target.value)}
                            style={{ width: '100%', padding: '10px', border: '1.5px solid #2563EB', borderRadius: '8px', outline: 'none', fontWeight: 700, backgroundColor: '#FFFFFF' }}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '30px 10px', border: '1.5px dashed #CBD5E1', borderRadius: '12px' }}>
                  <Building size={36} color="#2563EB" style={{ marginBottom: '12px' }} />
                  <h4 style={{ margin: '0 0 6px 0', color: '#0F172A', fontWeight: 850 }}>SV Mahal Wedding & Banquet Hall</h4>
                  <p style={{ fontSize: '0.8rem', color: '#64748B', maxWidth: '380px', margin: '0 auto' }}>
                    Banquet hall reservation with standard wedding/reception schedules. Price scales are configured at check-out billing step.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* STEP 2: STAY DATES & TIMES */}
          {currentStep === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <h3 style={{ margin: 0, color: '#0F2942', fontWeight: 800, fontSize: '1.15rem' }}>Stay Duration & Occupancy Details</h3>
              <p style={{ fontSize: '0.8rem', color: '#64748B', margin: 0 }}>
                Set the check-in and check-out dates and times. A local check-out time is printed directly on the generated invoice.
              </p>

              <div className="crm-grid-2" style={{ gap: '16px', marginTop: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700, marginBottom: '6px' }}>
                    CHECK-IN DATE & TIME *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={checkInDateTime}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCheckInDateTime(val);
                      if (val && (!checkOutDateTime || checkOutDateTime <= val)) {
                        setCheckOutDateTime(add24HoursLocal(val));
                      }
                    }}
                    style={{ width: '100%', padding: '10px', border: '1px solid #CBD5E1', borderRadius: '6px', outline: 'none', backgroundColor: '#FFFFFF' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700, marginBottom: '6px' }}>
                    CHECK-OUT DATE & TIME <span style={{ color: '#2563EB' }}>(Optional — Auto +24h)</span>
                  </label>
                  <input
                    type="datetime-local"
                    value={checkOutDateTime}
                    onChange={(e) => setCheckOutDateTime(e.target.value)}
                    style={{ width: '100%', padding: '10px', border: '1px solid #CBD5E1', borderRadius: '6px', outline: 'none', backgroundColor: '#FFFFFF' }}
                  />
                </div>
              </div>

              <div className="crm-grid-2" style={{ gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700, marginBottom: '6px' }}>
                    HEADCOUNT (GUEST COUNT) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={serviceType === 'room' ? 6 : 1000}
                    value={guestCount}
                    onChange={(e) => setGuestCount(Math.max(1, Number(e.target.value)))}
                    style={{ width: '100%', padding: '10px', border: '1px solid #CBD5E1', borderRadius: '6px', outline: 'none' }}
                  />
                </div>
                {serviceType === 'room' && (
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700, marginBottom: '6px' }}>
                      EXTRA BEDS
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={extraBeds}
                      onChange={(e) => setExtraBeds(Math.max(0, Number(e.target.value)))}
                      style={{ width: '100%', padding: '10px', border: '1px solid #CBD5E1', borderRadius: '6px', outline: 'none' }}
                    />
                  </div>
                )}
              </div>
              {serviceType === 'room' && extraBeds > 0 && (
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700, marginBottom: '6px' }}>
                    MANUAL EXTRA BED PRICE (PER BED)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={extraBedPrice}
                    onChange={(e) => setExtraBedPrice(Math.max(0, Number(e.target.value)))}
                    style={{ width: '100%', padding: '10px', border: '1px solid #C9A227', borderRadius: '6px', outline: 'none', backgroundColor: '#FFFBEB' }}
                  />
                </div>
              )}

              {/* Additional Check-in Requirements */}
              <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '14px' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', color: '#0F2942', fontWeight: 800, marginBottom: '8px' }}>
                  ADDITIONAL CHECK-IN REQUIREMENTS (OPTIONAL — ADDS TO BILL)
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: additionalCharges.length > 0 ? '10px' : 0 }}>
                  <input
                    type="text"
                    placeholder="e.g. Early Check-in, Room Heater, Water Bottles"
                    value={newReqLabel}
                    onChange={(e) => setNewReqLabel(e.target.value)}
                    style={{ flex: 2, minWidth: '180px', padding: '8px 10px', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '0.82rem' }}
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Price (₹)"
                    value={newReqPrice}
                    onChange={(e) => setNewReqPrice(e.target.value)}
                    style={{ flex: 1, minWidth: '100px', padding: '8px 10px', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '0.82rem' }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newReqLabel.trim()) return;
                      setAdditionalCharges(prev => [...prev, { id: `REQ-${Date.now()}`, label: newReqLabel.trim(), price: Math.max(0, Number(newReqPrice) || 0) }]);
                      setNewReqLabel('');
                      setNewReqPrice('');
                    }}
                    style={{ padding: '8px 14px', borderRadius: '6px', border: 'none', backgroundColor: '#2563EB', color: '#FFFFFF', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}
                  >
                    + Add Item
                  </button>
                </div>
                {additionalCharges.map(item => (
                  <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 10px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '6px', marginTop: '6px', fontSize: '0.8rem' }}>
                    <span style={{ fontWeight: 600, color: '#0F172A' }}>{item.label}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <strong style={{ color: '#0284C7' }}>+ ₹{item.price.toLocaleString('en-IN')}</strong>
                      <button
                        type="button"
                        onClick={() => setAdditionalCharges(prev => prev.filter(x => x.id !== item.id))}
                        style={{ border: 'none', background: 'none', color: '#DC2626', fontWeight: 700, cursor: 'pointer', fontSize: '0.75rem' }}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 3: GUEST PROFILE & COMPANY DETAILS */}
          {currentStep === 3 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              
              {/* Existing Search */}
              <div style={{ backgroundColor: '#F0F9FF', padding: '16px', borderRadius: '8px', border: '1px dashed #0284C7' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', color: '#0F2942', fontWeight: 800, marginBottom: '6px' }}>
                  SEARCH EXISTING GUEST BY PHONE NUMBER
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <div style={{ flexGrow: 1, display: 'flex', alignItems: 'center', backgroundColor: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '6px', padding: '6px 12px' }}>
                    <Search size={16} color="#94A3B8" style={{ marginRight: '8px' }} />
                    <input
                      type="text"
                      placeholder="Type phone number..."
                      value={phoneQuery}
                      onChange={(e) => setPhoneQuery(e.target.value)}
                      style={{ border: 'none', width: '100%', outline: 'none', fontSize: '0.85rem' }}
                    />
                  </div>
                  {matchedCustomer && (
                    <button
                      type="button"
                      onClick={selectMatchedCustomer}
                      style={{ padding: '8px 16px', backgroundColor: '#16A34A', color: '#FFFFFF', border: 'none', borderRadius: '6px', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}
                    >
                      Fill Info
                    </button>
                  )}
                </div>
                {matchedCustomer && (
                  <span style={{ display: 'block', fontSize: '0.75rem', color: '#16A34A', fontWeight: 700, marginTop: '6px' }}>
                    🟢 Customer profile found: {matchedCustomer.name}
                  </span>
                )}
              </div>

              {/* Input Fields */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <h4 style={{ margin: 0, fontSize: '1rem', color: '#0F2942', fontWeight: 800 }}>Primary Guest Details</h4>
                
                <div className="crm-grid-2">
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700, marginBottom: '4px' }}>FULL NAME *</label>
                    <input type="text" required value={name} onChange={(e) => setName(e.target.value.toUpperCase())} style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #CBD5E1', outline: 'none' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700, marginBottom: '4px' }}>PHONE NUMBER *</label>
                    <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').substring(0, 10))} style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #CBD5E1', outline: 'none' }} />
                  </div>
                </div>

                <div className="crm-grid-2">
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700, marginBottom: '4px' }}>EMAIL ADDRESS</label>
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value.toUpperCase())} style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #CBD5E1', outline: 'none' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700, marginBottom: '4px' }}>GUEST RESIDENCE ADDRESS</label>
                    <input type="text" value={address} onChange={(e) => setAddress(e.target.value.toUpperCase())} style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #CBD5E1', outline: 'none' }} />
                  </div>
                </div>

                {/* Company Details toggle */}
                <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '16px', marginTop: '8px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, color: '#0F2942', cursor: 'pointer', fontSize: '0.9rem' }}>
                    <input type="checkbox" checked={isCompanyBooking} onChange={(e) => setIsCompanyBooking(e.target.checked)} />
                    This is a Corporate / Company Stay (GST invoice)
                  </label>

                  {isCompanyBooking && (
                    <div className="crm-grid-2" style={{ marginTop: '12px', backgroundColor: '#F8FAFC', padding: '14px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700, marginBottom: '4px' }}>COMPANY REGISTERED NAME *</label>
                        <input type="text" required value={companyName} onChange={(e) => setCompanyName(e.target.value.toUpperCase())} style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #CBD5E1', outline: 'none', backgroundColor: '#FFFFFF' }} />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700, marginBottom: '4px' }}>COMPANY GSTIN NUMBER *</label>
                        <input type="text" required value={companyGst} onChange={(e) => setCompanyGst(e.target.value.toUpperCase())} style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #CBD5E1', outline: 'none', backgroundColor: '#FFFFFF' }} />
                      </div>
                      <div style={{ gridColumn: 'span 2', marginTop: '6px' }}>
                        <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700, marginBottom: '4px' }}>COMPANY CONTACT DETAILS (PHONE / EMAIL)</label>
                        <input type="text" value={companyContact} onChange={(e) => setCompanyContact(e.target.value.toUpperCase())} placeholder="e.g. FINANCE DESK: 9876543211, ACCOUNTS@COMPANY.COM" style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #CBD5E1', outline: 'none', backgroundColor: '#FFFFFF' }} />
                      </div>
                    </div>
                  )}
                </div>

              </div>
            </div>
          )}

          {/* STEP 4: MANDATORY UPLOADS */}
          {currentStep === 4 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <h3 style={{ margin: 0, color: '#0F2942', fontWeight: 800, fontSize: '1.15rem' }}>Upload Required Documents & Pictures</h3>
              <p style={{ fontSize: '0.8rem', color: '#64748B', margin: 0 }}>
                Upload Aadhaar cards for each stay occupant. At least one guest Aadhaar is mandatory. A separate group members photo is also required.
              </p>

              {/* Aadhaar Cards */}
              <div style={{ border: '1px solid #E2E8F0', padding: '16px', borderRadius: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
                  <h4 style={{ margin: 0, fontSize: '0.9rem', color: '#0F2942', fontWeight: 800 }}>
                    Aadhaar Card Uploads {!idReceivedPhysical ? '(At least one required)' : '(Physical Hard Copy)'}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setIdReceivedPhysical(prev => !prev)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '20px',
                      border: `1.5px solid ${idReceivedPhysical ? '#16A34A' : '#CBD5E1'}`,
                      backgroundColor: idReceivedPhysical ? '#DCFCE7' : '#FFFFFF',
                      color: idReceivedPhysical ? '#15803D' : '#475569',
                      fontWeight: 700,
                      fontSize: '0.76rem',
                      cursor: 'pointer'
                    }}
                  >
                    {idReceivedPhysical ? '✓ Received Physical Hard Copy' : '📄 Toggle: Received Physical'}
                  </button>
                </div>

                {idReceivedPhysical ? (
                  <div style={{ padding: '12px', backgroundColor: '#F0FDF4', borderRadius: '6px', border: '1px solid #BBF7D0', color: '#15803D', fontSize: '0.82rem', fontWeight: 600 }}>
                    ✓ Physical Aadhaar hard copy received at front desk — photo upload skipped.
                  </div>
                ) : (
                  <>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      {Array.from({ length: Math.min(6, guestCount) }).map((_, idx) => (
                        <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', backgroundColor: '#F8FAFC', padding: '10px', borderRadius: '6px', border: '1px solid #CBD5E1' }}>
                          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569' }}>Occupant #{idx + 1} Aadhaar Card</span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            {aadhaarPics[idx] ? (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <img src={aadhaarPics[idx]} alt="Aadhaar Preview" style={{ height: '40px', width: '60px', objectFit: 'cover', borderRadius: '4px', border: '1px solid #94A3B8' }} />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const copy = [...aadhaarPics];
                                    copy[idx] = '';
                                    setAadhaarPics(copy);
                                  }}
                                  style={{ border: 'none', backgroundColor: '#EF4444', color: '#FFFFFF', padding: '4px 8px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 700, cursor: 'pointer' }}
                                >
                                  Remove
                                </button>
                              </div>
                            ) : (
                              <>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#0284C7', color: '#FFFFFF', padding: '6px 12px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}>
                                  <Upload size={12} /> Upload Photo
                                  <input
                                    type="file"
                                    accept="image/*"
                                    capture="environment"
                                    style={{ display: 'none' }}
                                    onChange={async (e) => {
                                      const file = e.target.files?.[0];
                                      if (file) {
                                        const r = new FileReader();
                                        r.onloadend = async () => {
                                          const base64 = r.result as string;
                                          const copy = [...aadhaarPics];
                                          copy[idx] = base64;
                                          setAadhaarPics(copy);
                                          try {
                                            const cloudRes = await uploadToCloudinary(base64, 'sv_residency_guest_ids');
                                            if (cloudRes.isCloudinary && cloudRes.url) {
                                              const c2 = [...copy];
                                              c2[idx] = cloudRes.url;
                                              setAadhaarPics(c2);
                                            }
                                          } catch (err) {
                                            console.warn('Cloudinary upload deferred:', err);
                                          }
                                        };
                                        r.readAsDataURL(file);
                                      }
                                    }}
                                  />
                                </label>
                                <button
                                  type="button"
                                  onClick={() => setCameraTarget({ kind: 'aadhaar', idx })}
                                  style={{ display: 'flex', alignItems: 'center', gap: '5px', backgroundColor: '#2563EB', color: '#FFFFFF', border: 'none', padding: '6px 10px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}
                                >
                                  <Camera size={12} /> Camera
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                    {!aadhaarPics.some(p => !!p) && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', color: '#DC2626', fontWeight: 700, marginTop: '8px' }}>
                        <ShieldAlert size={14} /> At least one guest Aadhaar card picture is required (or toggle Received Physical).
                      </span>
                    )}
                  </>
                )}
              </div>

              {/* Members/Group Photo */}
              <div style={{ border: '1px solid #E2E8F0', padding: '16px', borderRadius: '8px' }}>
                <h4 style={{ margin: '0 0 12px 0', fontSize: '0.9rem', color: '#0F2942', fontWeight: 800 }}>Group / Member Stay Photo (Required)</h4>
                
                <div style={{ display: 'flex', alignItems: 'center', gap: '20px', backgroundColor: '#F8FAFC', padding: '12px', borderRadius: '6px', border: '1px solid #CBD5E1' }}>
                  {membersPic ? (
                    <div style={{ position: 'relative' }}>
                      <img src={membersPic} alt="Group Preview" style={{ height: '80px', width: '120px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #94A3B8' }} />
                      <button
                        type="button"
                        onClick={() => setMembersPic('')}
                        style={{ position: 'absolute', top: '4px', right: '4px', border: 'none', backgroundColor: '#EF4444', color: '#FFFFFF', padding: '4px', borderRadius: '50%', cursor: 'pointer' }}
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#0F2942', color: '#FFFFFF', padding: '8px 16px', borderRadius: '4px', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}>
                          <Upload size={14} /> Upload Stay Members Picture
                          <input
                            type="file"
                            accept="image/*"
                            capture="user"
                            style={{ display: 'none' }}
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                const r = new FileReader();
                                r.onloadend = async () => {
                                  const base64 = r.result as string;
                                  setMembersPic(base64);
                                  try {
                                    const cloudRes = await uploadToCloudinary(base64, 'sv_residency_guests');
                                    if (cloudRes.isCloudinary && cloudRes.url) {
                                      setMembersPic(cloudRes.url);
                                    }
                                  } catch (err) {
                                    console.warn('Cloudinary upload deferred:', err);
                                  }
                                };
                                r.readAsDataURL(file);
                              }
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => setCameraTarget({ kind: 'members' })}
                          style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#2563EB', color: '#FFFFFF', border: 'none', padding: '8px 14px', borderRadius: '4px', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
                        >
                          <Camera size={14} /> Take Photo with Camera
                        </button>
                      </div>
                      <span style={{ fontSize: '0.7rem', color: '#64748B' }}>Click to capture live via camera or choose a photo of the guests checking in.</span>
                    </div>
                  )}
                </div>
                {!membersPic && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', color: '#DC2626', fontWeight: 700, marginTop: '8px' }}>
                    <ShieldAlert size={14} /> Group photo upload is required.
                  </span>
                )}
              </div>

            </div>
          )}

          {/* STEP 5: BILL TYPE & FINANCIALS */}
          {currentStep === 5 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <h3 style={{ margin: 0, color: '#0F2942', fontWeight: 800, fontSize: '1.15rem' }}>Settlement & Billing Calculations</h3>
              
              {/* Bill Type Selector */}
              <div style={{ display: 'flex', gap: '16px', backgroundColor: '#F8FAFC', padding: '16px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                <div style={{ flexGrow: 1 }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700, marginBottom: '6px' }}>
                    CHOOSE BILL TYPE *
                  </label>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                      type="button"
                      onClick={() => setBillingType('Normal')}
                      style={{
                        flexGrow: 1,
                        padding: '10px',
                        borderRadius: '6px',
                        border: billingType === 'Normal' ? '2px solid #0F2942' : '1px solid #CBD5E1',
                        backgroundColor: billingType === 'Normal' ? '#F0FDF4' : '#FFFFFF',
                        color: '#0F2942',
                        fontWeight: 700,
                        fontSize: '0.85rem',
                        cursor: 'pointer'
                      }}
                    >
                      Normal Bill (Standard Rate, 0% GST)
                    </button>
                    <button
                      type="button"
                      onClick={() => setBillingType('GST')}
                      style={{
                        flexGrow: 1,
                        padding: '10px',
                        borderRadius: '6px',
                        border: billingType === 'GST' ? '2px solid #0F2942' : '1px solid #CBD5E1',
                        backgroundColor: billingType === 'GST' ? '#F0F9FF' : '#FFFFFF',
                        color: '#0F2942',
                        fontWeight: 700,
                        fontSize: '0.85rem',
                        cursor: 'pointer'
                      }}
                    >
                      GST Bill (CGST + SGST Calculation)
                    </button>
                  </div>
                </div>
              </div>

              {/* Financial inputs */}
              <div className="crm-grid-2">
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700, marginBottom: '4px' }}>DISCOUNT APPLIED (INR)</label>
                  <input
                    type="number"
                    min={0}
                    value={discount}
                    onChange={(e) => setDiscount(Math.max(0, Number(e.target.value)))}
                    style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #CBD5E1', outline: 'none' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700, marginBottom: '4px' }}>ADVANCE DEPOSIT PAID (INR)</label>
                  <input
                    type="number"
                    min={0}
                    value={advancePaid}
                    onChange={(e) => setAdvancePaid(Math.max(0, Number(e.target.value)))}
                    style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #CBD5E1', outline: 'none', color: '#0284C7', fontWeight: 700 }}
                  />
                </div>
              </div>

              {/* Payment Methods */}
              <div className="crm-grid-2" style={{ borderTop: '1px solid #F1F5F9', paddingTop: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700, marginBottom: '4px' }}>PAYMENT METHOD</label>
                  <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as any)} style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #CBD5E1', outline: 'none', backgroundColor: '#FFFFFF' }}>
                    <option value="Cash">Cash Ledger</option>
                    <option value="UPI">UPI Transaction</option>
                    <option value="Card">Credit/Debit Card</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700, marginBottom: '4px' }}>TRANSACTION / REF ID</label>
                  <input
                    type="text"
                    placeholder="Enter reference number"
                    value={refNum}
                    onChange={(e) => setRefNum(e.target.value)}
                    style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #CBD5E1', outline: 'none' }}
                  />
                </div>
              </div>

              {payMethod === 'UPI' && (
                <div style={{ backgroundColor: '#F8FAFC', border: '1px dashed #3B82F6', borderRadius: '8px', padding: '16px' }}>
                  <h4 style={{ margin: '0 0 12px 0', fontSize: '0.9rem', color: '#1D4ED8', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    UPI / Razorpay Settlement
                  </h4>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700, marginBottom: '4px' }}>RAZORPAY PAYMENT ID / UPI UTR REF</label>
                    <input
                      type="text"
                      placeholder="Enter verified Razorpay ID or UTR number"
                      value={razorpayPaymentId}
                      onChange={(e) => {
                        setRazorpayPaymentId(e.target.value);
                        if (!refNum) setRefNum(e.target.value);
                      }}
                      style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #CBD5E1', outline: 'none' }}
                    />
                  </div>
                </div>
              )}

              <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '16px', marginTop: '10px' }}>
                <button
                  type="button"
                  onClick={handleRegisterOnsiteBooking}
                  style={{
                    width: '100%',
                    padding: '14px',
                    backgroundColor: '#2563EB',
                    color: '#FFFFFF',
                    border: 'none',
                    borderRadius: '10px',
                    fontWeight: 800,
                    fontSize: '1rem',
                    cursor: 'pointer',
                    boxShadow: '0 4px 12px rgba(37, 99, 235, 0.3)',
                    transition: 'background-color 0.2s'
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#1D4ED8')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#2563EB')}
                >
                  Complete Check-In & Issue Key
                </button>
              </div>

            </div>
          )}

          {/* NAV BUTTONS */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'space-between', borderTop: '1px solid #E2E8F0', marginTop: '24px', paddingTop: '16px' }}>
            <button
              type="button"
              disabled={currentStep === 1}
              onClick={() => setCurrentStep(prev => prev - 1)}
              style={{
                padding: '10px 18px',
                borderRadius: '8px',
                border: '1px solid #CBD5E1',
                backgroundColor: '#FFFFFF',
                color: '#475569',
                fontWeight: 700,
                fontSize: '0.82rem',
                cursor: currentStep === 1 ? 'not-allowed' : 'pointer',
                opacity: currentStep === 1 ? 0.5 : 1
              }}
            >
              Back
            </button>

            {currentStep < 5 && (
              <button
                type="button"
                disabled={!canGoToNextStep()}
                onClick={() => setCurrentStep(prev => prev + 1)}
                style={{
                  padding: '10px 24px',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: !canGoToNextStep() ? '#94A3B8' : '#2563EB',
                  color: '#FFFFFF',
                  fontWeight: 800,
                  fontSize: '0.82rem',
                  cursor: !canGoToNextStep() ? 'not-allowed' : 'pointer',
                  boxShadow: canGoToNextStep() ? '0 2px 8px rgba(37, 99, 235, 0.25)' : 'none'
                }}
              >
                Proceed to Step {currentStep + 1} →
              </button>
            )}
          </div>

        </div>

        {/* Right Live Invoice Summary Panel */}
        <div className="onsite-summary-sticky" style={{ position: 'sticky', top: '24px', minWidth: 0 }}>
          
          <div style={{ backgroundColor: '#0F172A', color: '#FFFFFF', padding: '20px', borderRadius: '16px', boxShadow: '0 8px 24px rgba(15, 23, 42, 0.15)', border: '1px solid #1E293B' }}>
            <h3 style={{ margin: '0 0 16px 0', fontSize: '1.05rem', fontWeight: 850, borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '10px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileText size={18} color="#2563EB" /> Booking Summary
            </h3>

            {/* Selected stay summary */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.85rem', marginBottom: '20px' }}>
              
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#94A3B8' }}>Stay Type:</span>
                <span style={{ fontWeight: 700 }}>{serviceType === 'room' ? 'Hotel Room' : 'Banquet Hall'}</span>
              </div>

              {serviceType === 'room' && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#94A3B8' }}>Room Number:</span>
                  <span style={{ fontWeight: 700, color: '#C9A227' }}>{selectedRoom ? `Room ${selectedRoom.number}` : 'Not Selected'}</span>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#94A3B8' }}>Rate applied:</span>
                <span>
                  {rateType === 'custom' ? (
                    <strong style={{ color: '#F43F5E' }}>Custom: ₹{(Number(customPrice) || 0).toLocaleString()}/nt</strong>
                  ) : (
                    <span>Standard: ₹{selectedRoom ? selectedRoom.price.toLocaleString() : '1,500'}/nt</span>
                  )}
                </span>
              </div>

              <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span style={{ color: '#94A3B8' }}>Check-in:</span>
                  <span>{checkInDateTime ? formatDateTimeDisplay(checkInDateTime) : 'Not set'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#94A3B8' }}>Check-out:</span>
                  <span>{checkOutDateTime ? formatDateTimeDisplay(checkOutDateTime) : 'Not set'}</span>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#94A3B8' }}>Headcount:</span>
                <span style={{ fontWeight: 700 }}>{guestCount} Guest(s)</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#94A3B8' }}>Primary Guest:</span>
                <span style={{ fontWeight: 700 }}>{name || 'Not Entered'}</span>
              </div>

              {isCompanyBooking && companyName && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', backgroundColor: 'rgba(2,132,199,0.15)', padding: '6px', borderRadius: '4px' }}>
                  <span style={{ fontSize: '0.7rem', color: '#38BDF8', fontWeight: 800 }}>Corporate Details</span>
                  <span style={{ fontWeight: 600 }}>{companyName}</span>
                  <span style={{ fontSize: '0.75rem', color: '#94A3B8' }}>GSTIN: {companyGst}</span>
                </div>
              )}
            </div>

            {/* Financial Ledger */}
            <div style={{ backgroundColor: 'rgba(0,0,0,0.2)', padding: '16px', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.85rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#94A3B8' }}>Base Subtotal:</span>
                <span>₹{financials.subtotal.toLocaleString()}</span>
              </div>

              {financials.discount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#EF4444' }}>
                  <span>Discount:</span>
                  <span>- ₹{financials.discount.toLocaleString()}</span>
                </div>
              )}

              {billingType === 'GST' ? (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94A3B8', borderTop: '1px dashed rgba(255,255,255,0.1)', paddingTop: '6px' }}>
                    <span>Taxable Base Value:</span>
                    <span>₹{(financials.baseAmount || 0).toLocaleString()}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94A3B8' }}>
                    <span>CGST ({serviceType === 'room' ? '2.5%' : '9%'}):</span>
                    <span>₹{(financials.cgst || 0).toLocaleString()}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94A3B8' }}>
                    <span>SGST ({serviceType === 'room' ? '2.5%' : '9%'}):</span>
                    <span>₹{(financials.sgst || 0).toLocaleString()}</span>
                  </div>
                  {financials.roundOff !== 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94A3B8' }}>
                      <span>Round Off Offset:</span>
                      <span>₹{(financials.roundOff || 0).toLocaleString()}</span>
                    </div>
                  )}
                </>
              ) : (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94A3B8' }}>
                  <span>GST Tax (0%):</span>
                  <span>₹0</span>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid rgba(255,255,255,0.15)', paddingTop: '8px', fontSize: '1rem', fontWeight: 800 }}>
                <span style={{ color: '#C9A227' }}>Total Chargeable:</span>
                <span style={{ color: '#C9A227' }}>₹{financials.total.toLocaleString()}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#34D399', fontSize: '0.85rem' }}>
                <span>Advance Paid:</span>
                <span>₹{financials.advancePaid.toLocaleString()}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px dashed rgba(255,255,255,0.1)', paddingTop: '6px', fontSize: '0.9rem', fontWeight: 800, color: financials.balanceDue > 0 ? '#F87171' : '#34D399' }}>
                <span>Balance Due:</span>
                <span>₹{financials.balanceDue.toLocaleString()}</span>
              </div>
            </div>

            {/* Tip section */}
            <div style={{ display: 'flex', gap: '8px', marginTop: '16px', backgroundColor: 'rgba(2,132,199,0.1)', padding: '10px', borderRadius: '6px', border: '1px solid rgba(2,132,199,0.2)', fontSize: '0.75rem', color: '#93C5FD' }}>
              <Info size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                Stay invoices will be logged in reports. You can download or print the PDF invoice immediately after saving.
              </div>
            </div>

          </div>
        </div>

      </div>

      <CameraCaptureModal
        isOpen={cameraTarget !== null}
        title={cameraTarget?.kind === 'members' ? 'Capture Guest Group Photo' : `Capture Occupant #${(cameraTarget?.kind === 'aadhaar' ? cameraTarget.idx : 0) + 1} Aadhaar`}
        onClose={() => setCameraTarget(null)}
        onCapture={async (base64) => {
          if (!cameraTarget) return;
          if (cameraTarget.kind === 'members') {
            setMembersPic(base64);
            try {
              const cloudRes = await uploadToCloudinary(base64, 'sv_residency_guests');
              if (cloudRes.isCloudinary && cloudRes.url) setMembersPic(cloudRes.url);
            } catch (err) { console.warn('Camera upload deferred:', err); }
          } else {
            const idx = cameraTarget.idx;
            setAadhaarPics(prev => { const c = [...prev]; c[idx] = base64; return c; });
            try {
              const cloudRes = await uploadToCloudinary(base64, 'sv_residency_guest_ids');
              if (cloudRes.isCloudinary && cloudRes.url) {
                setAadhaarPics(prev => { const c = [...prev]; c[idx] = cloudRes.url!; return c; });
              }
            } catch (err) { console.warn('Camera upload deferred:', err); }
          }
        }}
      />

      <AcknowledgeReceiptModal
        isOpen={ackBooking !== null}
        onClose={() => {
          setAckBooking(null);
          if (onClose) onClose();
          else setView('crm/bookings');
        }}
        booking={ackBooking}
      />

      </div>
    </div>
  );
};
