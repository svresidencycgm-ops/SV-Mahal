import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { invoiceService } from '../services/invoiceService';
import { bookingService } from '../services/bookingService';
import { UpiPaymentModal } from '../components/UpiPaymentModal';
import { generateInvoicePdf } from '../utils/pdfGenerator';
import { printInvoice } from '../utils/invoicePrinter';
import { 
  Building, Bed, CheckCircle, ChevronRight, ChevronLeft, Sparkles, 
  UtensilsCrossed, ShieldAlert, Download, Printer, Eye, Camera 
} from 'lucide-react';
import type { Booking, Payment } from '../types';
import { CustomerLoginModal } from '../components/CustomerLoginModal';
import { uploadToCloudinary } from '../services/cloudinary';
import { PropertyGalleryModal } from '../components/PropertyGalleryModal';
import { CameraCaptureModal } from '../components/CameraCaptureModal';
import { saveBookingDraft, getBookingDraftById, removeBookingDraft } from '../services/draftBooking';

export const BookingFlow: React.FC = () => {
  const { rooms, bookings, payments, mahalConfig, addBooking, setView, currentUserRole, customerUser } = useApp();
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Draft tracking
  const [draftId, setDraftId] = useState<string>(() => `DRAFT-${Date.now()}`);
  const [draftAlertMsg, setDraftAlertMsg] = useState<string>('');

  // Gallery Modal
  const [galleryModalOpen, setGalleryModalOpen] = useState(false);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | undefined>(undefined);

  // Wizard Step State
  const [step, setStep] = useState(1);

  // STEP 1: Service selection
  const [serviceType, setServiceType] = useState<'room' | 'mahal'>('room');

  // STEP 2: Dates selection
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState(''); // rooms only
  const [eventDate, setEventDate] = useState(''); // mahal only

  // STEP 3: Room/Mahal Setup details
  const [roomType, setRoomType] = useState<'Standard' | 'Deluxe' | 'Luxury Suite'>('Standard');
  const [roomCount, setRoomCount] = useState(1);
  const [guestCount, setGuestCount] = useState(2);
  const [extraBeds, setExtraBeds] = useState(0);
  const [extraBedPrice, setExtraBedPrice] = useState(500);
  
  const [mahalPackage, setMahalPackage] = useState('Standard');
  const [mahalEventType, setMahalEventType] = useState('Wedding');
  const [customMahalEventType, setCustomMahalEventType] = useState('');
  const [mahalDecor, setMahalDecor] = useState(false);
  const [mahalCatering, setMahalCatering] = useState(false);

  // STEP 4: Customer Profile details
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custAddress, setCustAddress] = useState('');
  const [custDocType, setCustDocType] = useState('Aadhaar Card');
  const [custDocNum, setCustDocNum] = useState('');
  const [custSpecial, setCustSpecial] = useState('');
  const [identityPic, setIdentityPic] = useState('');
  const [idReceivedPhysical, setIdReceivedPhysical] = useState(false);
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [companyGst, setCompanyGst] = useState('');

  // STEP 5: Financial Math (derived state computed in step 5 / 6)
  const [discount, setDiscount] = useState(0);
  const [advancePaid, setAdvancePaid] = useState(0);

  // STEP 6: Payment method
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'UPI' | 'Card' | 'Bank Transfer'>('UPI');
  const [isUpiModalOpen, setIsUpiModalOpen] = useState(false);
  const [paymentRefNumber, setPaymentRefNumber] = useState('');

  // STEP 7: Completed State variables
  const [confirmedBookingId, setConfirmedBookingId] = useState('');
  const [finalBookingObj, setFinalBookingObj] = useState<Booking | null>(null);

  // Read URL query parameters to autofill and skip steps
  useEffect(() => {
    const hash = window.location.hash;
    if (hash.includes('?')) {
      const query = hash.substring(hash.indexOf('?') + 1);
      const params = new URLSearchParams(query);
      
      const draftParam = params.get('draftId');
      const changeRoom = params.get('changeRoom');
      if (draftParam) {
        const draft = getBookingDraftById(draftParam);
        if (draft) {
          setDraftId(draft.id);
          setServiceType(draft.serviceType);
          setCheckIn(draft.checkIn);
          setCheckOut(draft.checkOut);
          setEventDate(draft.eventDate);
          setRoomType(draft.roomType);
          setRoomCount(draft.roomCount);
          setGuestCount(draft.guestCount);
          setExtraBeds(draft.extraBeds);
          setExtraBedPrice(draft.extraBedPrice);
          setMahalPackage(draft.mahalPackage);
          setMahalEventType(draft.mahalEventType);
          setMahalDecor(draft.mahalDecor);
          setMahalCatering(draft.mahalCatering);
          if (draft.customerName) setCustName(draft.customerName);
          if (draft.customerPhone) setCustPhone(draft.customerPhone);
          if (draft.customerEmail) setCustEmail(draft.customerEmail);
          setCustAddress(draft.custAddress || '');
          setCustDocType(draft.custDocType || 'Aadhaar Card');
          setCustDocNum(draft.custDocNum || '');
          setCustSpecial(draft.custSpecial || '');
          setCompanyName(draft.companyName || '');
          setCompanyGst(draft.companyGst || '');
          setDiscount(draft.discount || 0);
          setAdvancePaid(draft.advancePaid || 0);

          if (changeRoom === '1') {
            setStep(3);
            setDraftAlertMsg(`Your previously selected ${draft.roomType} room is not available for these dates. Please choose another available room below.`);
          } else if (draft.serviceType === 'room' && draft.checkIn && draft.checkOut) {
            const avail = bookingService.checkRoomAvailability(
              draft.checkIn,
              draft.checkOut,
              draft.roomType,
              draft.roomCount,
              rooms,
              bookings
            );
            if (!avail.available) {
              setStep(3);
              setDraftAlertMsg(`Your previously selected ${draft.roomType} room is no longer available for ${draft.checkIn} to ${draft.checkOut}. Please choose other rooms.`);
            } else {
              setStep(draft.step || 3);
            }
          } else {
            setStep(draft.step || 3);
          }
          return;
        }
      }

      const service = params.get('service');
      if (service === 'room') {
        setServiceType('room');
        const rType = params.get('type') as any;
        const cin = params.get('in');
        const cout = params.get('out');
        const gst = params.get('guests');
        
        if (rType) setRoomType(rType);
        if (cin) setCheckIn(cin);
        if (cout) setCheckOut(cout);
        if (gst) setGuestCount(Number(gst));
        
        if (cin && cout) setStep(3); // Dates are already selected, jump to setup details
      } else if (service === 'mahal') {
        setServiceType('mahal');
        const edate = params.get('date');
        const etype = params.get('type');
        const eguests = params.get('guests');
        
        if (edate) setEventDate(edate);
        if (etype) setMahalEventType(etype);
        if (eguests) setGuestCount(Number(eguests));
        
        if (edate) setStep(3); // Jump to setup
      }
    }
  }, []);

  // Autofill customer details if logged in (for public users)
  useEffect(() => {
    if (customerUser && currentUserRole === 'public') {
      setCustName(customerUser.name);
      setCustPhone(customerUser.phone);
      setCustEmail(customerUser.email);
    }
  }, [customerUser, currentUserRole]);

  // Auto-save incomplete booking as draft whenever user reaches step >= 2
  useEffect(() => {
    if (step >= 2 && step < 7) {
      const phone = (custPhone || customerUser?.phone || '').trim();
      if (phone) {
        saveBookingDraft({
          id: draftId,
          customerPhone: phone,
          customerName: (custName || customerUser?.name || '').trim(),
          customerEmail: (custEmail || customerUser?.email || '').trim(),
          step,
          serviceType,
          checkIn,
          checkOut,
          eventDate,
          roomType,
          roomCount,
          guestCount,
          extraBeds,
          extraBedPrice,
          mahalPackage,
          mahalEventType,
          mahalDecor,
          mahalCatering,
          custAddress,
          custDocType,
          custDocNum,
          custSpecial,
          companyName,
          companyGst,
          discount,
          advancePaid,
          updatedAt: new Date().toISOString()
        });
      }
    }
  }, [
    step, draftId, serviceType, checkIn, checkOut, eventDate, roomType, roomCount,
    guestCount, extraBeds, extraBedPrice, mahalPackage, mahalEventType, mahalDecor,
    mahalCatering, custName, custPhone, custEmail, custAddress, custDocType, custDocNum,
    custSpecial, companyName, companyGst, discount, advancePaid, customerUser
  ]);

  // Helper: add 24 hours (1 day) to YYYY-MM-DD
  const addOneDay = (dateStr: string) => {
    if (!dateStr) return '';
    const d = new Date(dateStr + 'T00:00:00');
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  };

  // Compute Invoice Financials dynamically
  const getInvoiceData = () => {
    if (serviceType === 'room') {
      const selectedRoom = rooms.find(r => r.type === roomType) || rooms[0];
      const rate = selectedRoom ? selectedRoom.price : 1500;
      const effectiveCheckIn = checkIn || new Date().toISOString().split('T')[0];
      const effectiveCheckOut = checkOut || addOneDay(effectiveCheckIn);
      return invoiceService.calculateRoomFinancials(
        effectiveCheckIn,
        effectiveCheckOut,
        rate,
        roomCount,
        discount,
        advancePaid,
        'GST',
        extraBeds * extraBedPrice
      );
    } else {
      const selectedPkg = mahalConfig.packages?.find(p => p.name === mahalPackage) || { price: 150000 };
      return invoiceService.calculateMahalFinancials(
        selectedPkg.price,
        mahalDecor,
        mahalCatering,
        guestCount,
        discount,
        advancePaid
      );
    }
  };

  const invoice = getInvoiceData();

  // Navigation handlers with validations
  const handleNext = () => {
    if (step === 1) {
      setStep(2);
    } else if (step === 2) {
      // Validate dates
      if (serviceType === 'room') {
        if (!checkIn) {
          alert('Please select check-in date.');
          return;
        }
        const effectiveOut = checkOut || addOneDay(checkIn);
        if (!checkOut) {
          setCheckOut(effectiveOut);
        } else if (effectiveOut <= checkIn) {
          alert('Check-out date must be after check-in date.');
          return;
        }
      } else {
        if (!eventDate) {
          alert('Please select event date.');
          return;
        }
      }
      setStep(3);
    } else if (step === 3) {
      // Validate setup, check booking conflicts before proceeding
      if (serviceType === 'room') {
        const effectiveOut = checkOut || addOneDay(checkIn);
        const check = bookingService.checkRoomAvailability(
          checkIn,
          effectiveOut,
          roomType,
          roomCount,
          rooms,
          bookings
        );
        if (!check.available) {
          alert(check.error || 'Rooms are fully booked for the selected dates.');
          return;
        }
      } else {
        const check = bookingService.checkMahalAvailability(eventDate, bookings);
        if (!check.available) {
          alert(check.error || 'Mahal is already booked for this date.');
          return;
        }
      }
      setStep(4);
    } else if (step === 4) {
      // Validate customer inputs
      if (!custName.trim() || !custPhone.trim() || !custEmail.trim() || !custDocNum.trim()) {
        alert('Please fill out all required customer profile fields.');
        return;
      }
      if (!identityPic && !idReceivedPhysical) {
        alert('Mandatory Requirement: Please upload or capture Identity proof picture, or toggle "Received Physical" if submitting hard copy.');
        return;
      }
      // Simple phone/email check
      if (custPhone.trim().length < 10) {
        alert('Please enter a valid 10-digit phone number.');
        return;
      }
      if (!custEmail.includes('@')) {
        alert('Please enter a valid email address.');
        return;
      }
      setStep(5);
    } else if (step === 5) {
      // For Mahal online, submit directly as an Estimation Request (no online booking/payment)
      if (serviceType === 'mahal') {
        submitBooking('ESTIMATION');
        return;
      }
      // Financials step -> Payment
      setStep(6);
    }
  };

  const handleBack = () => {
    if (step > 1 && step < 7) {
      setStep(step - 1);
    }
  };

  const handlePaymentSuccess = (refNumber: string) => {
    setPaymentRefNumber(refNumber);
    // Proceed to submit booking directly
    submitBooking(refNumber);
  };

  const handlePaymentSubmit = () => {
    if (paymentMethod === 'UPI') {
      // Trigger live QR Modal
      setIsUpiModalOpen(true);
    } else {
      const ref = paymentRefNumber.trim() || `${paymentMethod.toUpperCase()}-DESK-${Date.now().toString().slice(-4)}`;
      setPaymentRefNumber(ref);
      submitBooking(ref);
    }
  };

  const submitBooking = (refNum: string) => {
    const selectedServiceId = serviceType === 'room' 
      ? (rooms.find(r => r.type === roomType)?.id || 'room-101')
      : 'mahal-sv';

    const isMahalEst = serviceType === 'mahal';
    const effectiveCheckOut = serviceType === 'room' ? (checkOut || addOneDay(checkIn)) : eventDate;
    const resolvedEventType = mahalEventType === 'Other Functions'
      ? (customMahalEventType.trim() || 'Other Functions')
      : mahalEventType;

    const bData: any = {
      customerName: custName,
      customerPhone: custPhone,
      customerEmail: custEmail,
      customerAddress: custAddress,
      serviceType: serviceType,
      serviceId: selectedServiceId,
      checkInDate: serviceType === 'room' ? checkIn : eventDate,
      checkOutDate: effectiveCheckOut,
      guestCount: Number(guestCount),
      roomCount: serviceType === 'room' ? Number(roomCount) : undefined,
      idType: custDocType,
      idNumber: custDocNum,
      identityPic: idReceivedPhysical ? '' : identityPic,
      idReceivedPhysical: idReceivedPhysical,
      companyName: companyName,
      companyGst: companyGst,
      specialRequirements: custSpecial + (extraBeds > 0 && serviceType === 'room' ? `\n[Extra Beds: ${extraBeds}, Manual Price Per Bed: ₹${extraBedPrice}]` : '') + (refNum && refNum !== 'ESTIMATION' ? `\n[Payment Ref: ${refNum}]` : ''),
      packageName: isMahalEst ? mahalPackage : undefined,
      eventDetails: isMahalEst ? {
        eventType: resolvedEventType,
        decorator: mahalDecor,
        catering: mahalCatering
      } : undefined,
      isEstimation: isMahalEst,
      financials: {
        ...invoice,
        advancePaid: isMahalEst ? 0 : advancePaid
      },
      status: isMahalEst ? 'Inquiry' : (currentUserRole === 'public' ? 'Pending' : 'Confirmed')
    };

    const res = addBooking(bData);
    if (res.success && res.id) {
      removeBookingDraft(draftId);
      setConfirmedBookingId(res.id);
      
      // Compile final booking object for printing reference
      const finalObj: Booking = {
        ...bData,
        id: res.id,
        paymentStatus: advancePaid >= invoice.total ? 'Paid' : (advancePaid > 0 ? 'Partially Paid' : 'Unpaid'),
        createdBy: currentUserRole === 'public' ? 'Public Guest' : 'Staff Desk',
        createdAt: new Date().toISOString()
      };
      setFinalBookingObj(finalObj);
      setStep(7);
    } else {
      alert(res.error || 'Failed to reserve booking. Check availability.');
    }
  };

  if (currentUserRole === 'public' && !customerUser) {
    return (
      <div className="container animate-fade-in" style={{ padding: '60px 0', minHeight: '80vh', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '12px',
            border: '1px solid #D2E3F8',
            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.05)',
            padding: '40px',
            maxWidth: '480px',
            width: '100%',
            textAlign: 'center',
            background: 'linear-gradient(to bottom, #FFFFFF, #F3F8FC)'
          }}
        >
          <div style={{ display: 'inline-flex', padding: '16px', borderRadius: '50%', backgroundColor: '#F0F9FF', color: '#0284C7', marginBottom: '20px', border: '1px solid #BAE6FD' }}>
            <Building size={48} />
          </div>
          <h2 style={{ fontSize: '1.8rem', color: '#0F2942', fontWeight: 800, marginBottom: '12px', fontFamily: 'var(--font-sans)' }}>Authentication Required</h2>
          <p style={{ color: '#4A607A', fontSize: '0.9rem', lineHeight: 1.6, marginBottom: '28px' }}>
            To reserve a room or banquet hall package at SV Residency / SV Mahal, please verify your mobile number with a secure mock OTP.
          </p>
          <button
            onClick={() => setShowAuthModal(true)}
            style={{
              width: '100%',
              padding: '14px',
              backgroundColor: '#0284C7',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: '8px',
              fontWeight: 700,
              fontSize: '1rem',
              cursor: 'pointer',
              boxShadow: '0 4px 6px -1px rgba(2, 132, 199, 0.2)',
              transition: 'var(--transition)'
            }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#0269A1')}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#0284C7')}
          >
            Authenticate with OTP
          </button>

          <CustomerLoginModal
            isOpen={showAuthModal}
            onClose={() => setShowAuthModal(false)}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="booking-wizard-container">
      
      {/* Wizard Header & Stepper */}
      <div className="booking-header">
        <h2 style={{ margin: 0, fontSize: '1.8rem', fontWeight: 800 }}>Reservation Portal</h2>
        <p style={{ margin: '8px 0 0 0', opacity: 0.9, fontSize: '0.9rem' }}>Secure your stay or event with SV Residency & Mahal</p>
      </div>

      <div className="booking-stepper">
        <div className="stepper-line"></div>
        {[
          { num: 1, label: 'Service' },
          { num: 2, label: 'Dates' },
          { num: 3, label: 'Details' },
          { num: 4, label: 'Profile' },
          { num: 5, label: 'Pricing' },
          { num: 6, label: 'Payment' },
          { num: 7, label: 'Confirm' }
        ].map((s) => (
          <div key={s.num} className={`stepper-item ${step === s.num ? 'active' : step > s.num ? 'completed' : ''}`}>
            <div className="stepper-circle">
              {step > s.num ? <CheckCircle size={16} /> : s.num}
            </div>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: step >= s.num ? '#0F172A' : '#94A3B8' }}>
              {s.label}
            </span>
          </div>
        ))}
      </div>

      {/* Main Form container */}
      <div className="booking-body">
        <div>
          
          {/* STEP 1: SERVICE TYPE */}
          {step === 1 && (
            <div>
              <h3 style={{ fontSize: '1.5rem', color: '#0F172A', marginBottom: '8px' }}>
                Select Service
              </h3>
              <p style={{ fontSize: '0.9rem', color: '#64748B', marginBottom: '30px' }}>
                Would you like to book a comfortable residency room stay or reserve the banquet hall for a grand function?
              </p>
              
              <div className="modern-grid">
                <div
                  onClick={() => setServiceType('room')}
                  className={`service-card ${serviceType === 'room' ? 'active-room' : ''}`}
                >
                  <Bed size={42} color={serviceType === 'room' ? '#0284C7' : '#94A3B8'} />
                  <div>
                    <h4 style={{ fontWeight: 700, fontSize: '1.2rem', margin: '0 0 4px 0', color: '#0F172A' }}>Residency Room</h4>
                    <p style={{ fontSize: '0.85rem', color: '#64748B', margin: 0 }}>Stay options starting from ₹1,500/night</p>
                  </div>
                </div>

                <div
                  onClick={() => setServiceType('mahal')}
                  className={`service-card ${serviceType === 'mahal' ? 'active-mahal' : ''}`}
                >
                  <Building size={42} color={serviceType === 'mahal' ? '#C9A227' : '#94A3B8'} />
                  <div>
                    <h4 style={{ fontWeight: 700, fontSize: '1.2rem', margin: '0 0 4px 0', color: '#0F172A' }}>SV Mahal Estimation Request</h4>
                    <p style={{ fontSize: '0.85rem', color: '#64748B', margin: 0 }}>Request an official quotation (Admin drafts & sends via Page/WhatsApp)</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: DATES */}
          {step === 2 && (
            <div>
              <h3 style={{ fontSize: '1.5rem', color: '#0F172A', marginBottom: '8px' }}>Select Dates</h3>
              <p style={{ fontSize: '0.9rem', color: '#64748B', marginBottom: '30px' }}>Provide stay schedules or the event celebration date.</p>

              {serviceType === 'room' ? (
                <div className="modern-grid">
                  <div className="modern-input-group">
                    <label className="modern-label">CHECK-IN DATE *</label>
                    <input
                      type="date"
                      required
                      min={new Date().toISOString().split('T')[0]}
                      value={checkIn}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCheckIn(val);
                        if (val && (!checkOut || checkOut <= val)) {
                          setCheckOut(addOneDay(val));
                        }
                      }}
                      className="modern-input"
                    />
                  </div>
                  <div className="modern-input-group">
                    <label className="modern-label">CHECK-OUT DATE <span style={{ fontSize: '0.72rem', color: '#0284C7', fontWeight: 700 }}>(Optional — Auto +24 hrs)</span></label>
                    <input type="date" min={checkIn || new Date().toISOString().split('T')[0]} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className="modern-input" />
                  </div>
                </div>
              ) : (
                <div className="modern-input-group">
                  <label className="modern-label">EVENT DATE</label>
                  <input type="date" required min={new Date().toISOString().split('T')[0]} value={eventDate} onChange={(e) => setEventDate(e.target.value)} className="modern-input" />
                  <div style={{ marginTop: '12px', padding: '10px', backgroundColor: '#F0F9FF', borderRadius: '6px', borderLeft: '3px solid #2563EB', fontSize: '0.8rem', color: '#1E40AF' }}>
                    Note: SV Mahal allows only one event booking per calendar date to prevent conflicts.
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: SETUP & DETAILS */}
          {step === 3 && (
            <div>
              <h3 style={{ fontSize: '1.5rem', color: '#0F172A', marginBottom: '8px' }}>Customize Setup Details</h3>
              <p style={{ fontSize: '0.9rem', color: '#64748B', marginBottom: '30px' }}>Select room capacities, guests count, or Mahal packages and event services.</p>

              {serviceType === 'room' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                  {draftAlertMsg && (
                    <div style={{
                      backgroundColor: '#FEF2F2',
                      border: '1.5px solid #FCA5A5',
                      color: '#991B1B',
                      padding: '12px 16px',
                      borderRadius: '10px',
                      fontSize: '0.85rem',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}>
                      <ShieldAlert size={18} color="#DC2626" style={{ flexShrink: 0 }} />
                      <span>{draftAlertMsg}</span>
                    </div>
                  )}
                  <div className="modern-grid">
                    <div className="modern-input-group">
                      <label className="modern-label">SUITE TYPE</label>
                      <select value={roomType} onChange={(e) => setRoomType(e.target.value as any)} className="modern-input">
                        <option value="Standard">Standard Room (₹{(rooms.find(r => r.type === 'Standard')?.price ?? 1500).toLocaleString('en-IN')})</option>
                        <option value="Deluxe">Deluxe Room (₹{(rooms.find(r => r.type === 'Deluxe')?.price ?? 1800).toLocaleString('en-IN')})</option>
                        <option value="Luxury Suite">Luxury Suite (₹{(rooms.find(r => r.type === 'Luxury Suite')?.price ?? 2500).toLocaleString('en-IN')})</option>
                      </select>
                    </div>
                    <div className="modern-input-group">
                      <label className="modern-label">ROOMS COUNT</label>
                      <input type="number" min="1" max="5" value={roomCount} onChange={(e) => setRoomCount(Math.max(1, Number(e.target.value)))} className="modern-input" />
                    </div>
                  </div>

                  {/* Real Suite Photo Preview */}
                  {(() => {
                    const previewMap: Record<string, { src: string; id: string; label: string; features: string[] }> = {
                      Standard: {
                        src: '/images/property/room-comfort-2.jpg',
                        id: 'room-comfort-2',
                        label: 'Standard Comfort Room (₹1,500)',
                        features: ['Queen Bed', 'Attached Washroom', 'Free Wi-Fi', '24/7 Hot Water']
                      },
                      Deluxe: {
                        src: '/images/property/room-302-suite.jpg',
                        id: 'room-302-suite',
                        label: 'Deluxe Room (₹1,800)',
                        features: ['King Bed', 'Split AC', 'Smart TV Console', 'Dressing Vanity', 'Wardrobe']
                      },
                      'Luxury Suite': {
                        src: '/images/property/room-deluxe-1.jpg',
                        id: 'room-deluxe-1',
                        label: 'Luxury Suite (₹2,500)',
                        features: ['King + Lounge Bed', 'Split AC', 'Mountain View Corridor', 'Luxury Toiletries']
                      }
                    };
                    const activePreview = previewMap[roomType] || previewMap.Deluxe;
                    return (
                      <div style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '16px',
                        alignItems: 'center',
                        padding: '14px',
                        backgroundColor: '#F8FAFC',
                        borderRadius: '10px',
                        border: '1px solid #E2E8F0'
                      }}>
                        <div style={{
                          width: '140px',
                          height: '95px',
                          borderRadius: '8px',
                          overflow: 'hidden',
                          position: 'relative',
                          flexShrink: 0
                        }}>
                          <img src={activePreview.src} alt={activePreview.label} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(15,23,42,0.6) 0%, transparent 60%)' }} />
                        </div>
                        <div style={{ flex: 1, minWidth: '200px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.72rem', color: '#C9A227', fontWeight: 800 }}>
                            <Camera size={12} /> AUTHENTIC SUITE PREVIEW
                          </div>
                          <h4 style={{ margin: '2px 0 6px 0', fontSize: '1rem', color: '#0F172A', fontWeight: 800 }}>
                            {activePreview.label}
                          </h4>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
                            {activePreview.features.map((f, i) => (
                              <span key={i} style={{ backgroundColor: '#FFFFFF', border: '1px solid #CBD5E1', padding: '2px 6px', borderRadius: '4px', fontSize: '0.7rem', color: '#475569', fontWeight: 600 }}>
                                ✓ {f}
                              </span>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPhotoId(activePreview.id);
                              setGalleryModalOpen(true);
                            }}
                            style={{
                              backgroundColor: '#0F172A',
                              color: '#F1D675',
                              border: '1px solid #C9A227',
                              borderRadius: '6px',
                              padding: '5px 12px',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            <Eye size={12} /> Inspect Suite in HD
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="modern-grid">
                    <div className="modern-input-group">
                      <label className="modern-label">TOTAL GUEST COUNT</label>
                      <input type="number" min="1" value={guestCount} onChange={(e) => setGuestCount(Math.max(1, Number(e.target.value)))} className="modern-input" />
                    </div>
                    <div className="modern-input-group">
                      <label className="modern-label">EXTRA BEDS</label>
                      <input type="number" min="0" value={extraBeds} onChange={(e) => setExtraBeds(Math.max(0, Number(e.target.value)))} className="modern-input" />
                    </div>
                  </div>
                  {(currentUserRole === 'admin' || currentUserRole === 'manager') && extraBeds > 0 && (
                    <div className="modern-input-group">
                      <label className="modern-label" style={{ color: '#B45309' }}>MANUAL EXTRA BED PRICE (PER BED)</label>
                      <input type="number" min="0" value={extraBedPrice} onChange={(e) => setExtraBedPrice(Math.max(0, Number(e.target.value)))} className="modern-input" style={{ borderColor: '#C9A227', backgroundColor: '#FFFBEB' }} />
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                  <div className="modern-grid">
                    <div className="modern-input-group">
                      <label className="modern-label">EVENT TYPE</label>
                      <select value={mahalEventType} onChange={(e) => setMahalEventType(e.target.value)} className="modern-input">
                        <option value="Wedding">Wedding</option>
                        <option value="Reception">Reception</option>
                        <option value="Engagement">Engagement</option>
                        <option value="Birthday">Birthday</option>
                        <option value="Corporate Event">Corporate Event</option>
                        <option value="Conference">Conference</option>
                        <option value="Other Functions">Other Functions</option>
                      </select>
                      {mahalEventType === 'Other Functions' && (
                        <input
                          type="text"
                          value={customMahalEventType}
                          onChange={(e) => setCustomMahalEventType(e.target.value)}
                          placeholder="Specify custom event type..."
                          className="modern-input"
                          style={{ marginTop: '8px' }}
                        />
                      )}
                    </div>
                    <div className="modern-input-group">
                      <label className="modern-label">PACKAGE BASE</label>
                      <select value={mahalPackage} onChange={(e) => setMahalPackage(e.target.value)} className="modern-input">
                        <option value="Basic">Basic Package (Custom Estimation)</option>
                        <option value="Standard">Standard Package (Custom Estimation)</option>
                        <option value="Premium">Premium Package (Custom Estimation)</option>
                      </select>
                    </div>
                  </div>

                  {/* Real Mahal Venue Preview */}
                  <div style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '16px',
                    alignItems: 'center',
                    padding: '14px',
                    backgroundColor: '#FDFBF7',
                    borderRadius: '10px',
                    border: '1px solid #F1E5C9'
                  }}>
                    <div style={{
                      width: '140px',
                      height: '95px',
                      borderRadius: '8px',
                      overflow: 'hidden',
                      position: 'relative',
                      flexShrink: 0
                    }}>
                      <img src="/images/property/aerial-mountain-view.jpg" alt="SV Mahal Venue" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(15,23,42,0.6) 0%, transparent 60%)' }} />
                    </div>
                    <div style={{ flex: 1, minWidth: '200px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.72rem', color: '#C9A227', fontWeight: 800 }}>
                        <Camera size={12} /> SV MAHAL CAMPUS PREVIEW
                      </div>
                      <h4 style={{ margin: '2px 0 4px 0', fontSize: '1rem', color: '#0F172A', fontWeight: 800 }}>
                        1,000+ Guests AC Banquet Hall & Temple
                      </h4>
                      <p style={{ margin: '0 0 8px 0', fontSize: '0.75rem', color: '#64748B' }}>
                        Western Ghats mountain backdrop, covered portico, 200+ car parking, and guest suites right opposite.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPhotoId('aerial-mountain-view');
                          setGalleryModalOpen(true);
                        }}
                        style={{
                          backgroundColor: '#0F172A',
                          color: '#F1D675',
                          border: '1px solid #C9A227',
                          borderRadius: '6px',
                          padding: '5px 12px',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}
                      >
                        <Eye size={12} /> Inspect Venue in HD
                      </button>
                    </div>
                  </div>

                  <div className="modern-grid">
                    <div className="modern-input-group">
                      <label className="modern-label">ESTIMATED GUESTS</label>
                      <input type="number" min="1" value={guestCount} onChange={(e) => setGuestCount(Math.max(1, Number(e.target.value)))} className="modern-input" />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', justifyContent: 'center' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', color: '#334155', cursor: 'pointer' }}>
                        <input type="checkbox" checked={mahalDecor} onChange={(e) => setMahalDecor(e.target.checked)} disabled={mahalPackage === 'Premium'} style={{ width: '18px', height: '18px' }} />
                        <Sparkles size={16} color="#C9A227" /> Add Stage Decoration
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', color: '#334155', cursor: 'pointer' }}>
                        <input type="checkbox" checked={mahalCatering} onChange={(e) => setMahalCatering(e.target.checked)} disabled={mahalPackage === 'Premium'} style={{ width: '18px', height: '18px' }} />
                        <UtensilsCrossed size={16} color="#C9A227" /> Add In-house Catering
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 4: CUSTOMER DETAILS */}
          {step === 4 && (
            <div>
              <h3 style={{ fontSize: '1.5rem', color: '#0F172A', marginBottom: '8px' }}>Customer Information</h3>
              <p style={{ fontSize: '0.9rem', color: '#64748B', marginBottom: '30px' }}>Fill out the reservation check-in profile details.</p>

              <div className="modern-grid" style={{ marginBottom: '24px' }}>
                <div className="modern-input-group">
                  <label className="modern-label">FULL NAME *</label>
                  <input type="text" required value={custName} onChange={(e) => setCustName(e.target.value)} placeholder="Enter full name" disabled={currentUserRole === 'public'} className="modern-input" style={currentUserRole === 'public' ? { backgroundColor: '#F1F5F9', cursor: 'not-allowed' } : {}} />
                </div>
                <div className="modern-input-group">
                  <label className="modern-label">PHONE NUMBER *</label>
                  <input type="tel" required value={custPhone} onChange={(e) => setCustPhone(e.target.value.replace(/\D/g, '').substring(0, 10))} placeholder="10-digit mobile" disabled={currentUserRole === 'public'} className="modern-input" style={currentUserRole === 'public' ? { backgroundColor: '#F1F5F9', cursor: 'not-allowed' } : {}} />
                </div>
              </div>

              <div className="modern-grid" style={{ marginBottom: '24px' }}>
                <div className="modern-input-group">
                  <label className="modern-label">EMAIL ADDRESS *</label>
                  <input type="email" required value={custEmail} onChange={(e) => setCustEmail(e.target.value)} placeholder="customer@domain.com" disabled={currentUserRole === 'public'} className="modern-input" style={currentUserRole === 'public' ? { backgroundColor: '#F1F5F9', cursor: 'not-allowed' } : {}} />
                </div>
                <div className="modern-grid" style={{ gap: '12px' }}>
                  <div className="modern-input-group">
                    <label className="modern-label">ID TYPE *</label>
                    <select value={custDocType} onChange={(e) => setCustDocType(e.target.value)} className="modern-input">
                      <option value="Aadhaar Card">Aadhaar Card</option>
                      <option value="Driver License">Driver License</option>
                      <option value="Passport">Passport</option>
                      <option value="PAN Card">PAN Card</option>
                    </select>
                  </div>
                  <div className="modern-input-group">
                    <label className="modern-label">ID NUMBER *</label>
                    <input type="text" required value={custDocNum} onChange={(e) => setCustDocNum(e.target.value)} placeholder="Doc ID number" className="modern-input" />
                  </div>
                </div>
              </div>

              <div className="modern-input-group" style={{ marginBottom: '24px' }}>
                <label className="modern-label">CONTACT ADDRESS</label>
                <textarea value={custAddress} onChange={(e) => setCustAddress(e.target.value)} rows={2} placeholder="Street name, City, Pincode" className="modern-input" style={{ resize: 'vertical' }} />
              </div>

              <div className="modern-input-group" style={{ marginBottom: '24px' }}>
                <label className="modern-label">SPECIAL REQUESTS / NOTES</label>
                <input type="text" value={custSpecial} onChange={(e) => setCustSpecial(e.target.value)} placeholder="e.g. Vegetarian catering, early check-in, extra beds" className="modern-input" />
              </div>

              <div className="modern-grid" style={{ marginBottom: '24px' }}>
                <div className="modern-input-group">
                  <label className="modern-label">COMPANY NAME</label>
                  <input type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Optional company name" className="modern-input" />
                </div>
                <div className="modern-input-group">
                  <label className="modern-label">COMPANY GSTIN</label>
                  <input type="text" value={companyGst} onChange={(e) => setCompanyGst(e.target.value)} placeholder="Optional GST number" className="modern-input" />
                </div>
              </div>

              <div style={{ padding: '20px', backgroundColor: '#F8FAFC', border: '1px dashed #CBD5E1', borderRadius: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
                  <label className="modern-label" style={{ margin: 0 }}>
                    IDENTITY DOCUMENT PIC {!idReceivedPhysical ? '(MANDATORY) *' : '(PHYSICAL HARD COPY)'}
                  </label>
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
                      fontSize: '0.78rem',
                      cursor: 'pointer'
                    }}
                  >
                    {idReceivedPhysical ? '✓ Received Physical Hard Copy' : '📄 Toggle: Received Physical'}
                  </button>
                </div>

                {idReceivedPhysical ? (
                  <div style={{ padding: '12px 14px', backgroundColor: '#F0FDF4', borderRadius: '8px', border: '1px solid #BBF7D0', color: '#15803D', fontSize: '0.82rem', fontWeight: 600 }}>
                    ✓ Hard copy / physical ID proof selected — digital upload skipped. Please present physical ID at check-in desk.
                  </div>
                ) : (
                  <>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                      <input
                        type="file"
                        accept="image/*"
                        required={!identityPic && !idReceivedPhysical}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            setIsUploadingDoc(true);
                            const reader = new FileReader();
                            reader.onloadend = async () => {
                              const base64 = reader.result as string;
                              setIdentityPic(base64);
                              try {
                                const res = await uploadToCloudinary(base64, 'sv_residency_customer_documents');
                                if (res.isCloudinary && res.url) {
                                  setIdentityPic(res.url);
                                }
                              } catch (err) {
                                console.warn('Customer document Cloudinary upload deferred:', err);
                              } finally {
                                setIsUploadingDoc(false);
                              }
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                        style={{ flex: 1, minWidth: '180px' }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowCameraModal(true)}
                        style={{
                          padding: '8px 14px',
                          borderRadius: '8px',
                          border: '1px solid #2563EB',
                          backgroundColor: '#EFF6FF',
                          color: '#1D4ED8',
                          fontWeight: 700,
                          fontSize: '0.82rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}
                      >
                        <Camera size={15} /> Capture with Camera
                      </button>
                    </div>
                  </>
                )}
                {isUploadingDoc && (
                  <div style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '8px', color: '#6320EE', fontSize: '0.8rem', fontWeight: 600 }}>
                    <span style={{ width: '12px', height: '12px', border: '2px solid #E9D5FF', borderTopColor: '#6320EE', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.8s linear infinite' }} />
                    Uploading document securely...
                  </div>
                )}
                {identityPic && !isUploadingDoc && (
                  <div style={{ marginTop: '16px', display: 'flex', gap: '12px', alignItems: 'center', backgroundColor: '#F0FDF4', padding: '10px 14px', borderRadius: '8px', border: '1px solid #BBF7D0' }}>
                    <img src={identityPic} alt="Identity Pic" style={{ height: '70px', width: '100px', borderRadius: '6px', border: '1.5px solid #16A34A', objectFit: 'cover' }} />
                    <div>
                      <span style={{ fontSize: '0.85rem', color: '#15803D', fontWeight: 700, display: 'block' }}>
                        ✓ Identity Document Stored
                      </span>
                      <span style={{ fontSize: '0.75rem', color: '#64748B' }}>
                        {identityPic.startsWith('http') ? 'Cloud Verified' : 'Local Staged'}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 5: PRICING & INVOICE PREVIEW */}
          {step === 5 && (
            <div>
              <h3 style={{ fontSize: '1.5rem', color: '#0F172A', marginBottom: '8px' }}>Invoice Pricing Details</h3>
              <p style={{ fontSize: '0.9rem', color: '#64748B', marginBottom: '30px' }}>Confirm billing aggregates, adjust discounts, and verify total payable amounts.</p>

              <div className="modern-grid">
                
                {/* Math values */}
                <div style={{ backgroundColor: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0', padding: '24px', fontSize: '0.95rem', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)' }}>
                  <div style={{ fontWeight: 800, color: '#0F172A', marginBottom: '16px', borderBottom: '2px solid #E2E8F0', paddingBottom: '8px' }}>
                    Summary Calculations
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <span style={{ color: '#475569' }}>Subtotal Base:</span>
                    <span style={{ fontWeight: 600 }}>₹{invoice.subtotal.toLocaleString()}</span>
                  </div>
                  {extraBeds > 0 && serviceType === 'room' && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px', fontSize: '0.85rem' }}>
                      <span style={{ color: '#475569' }}>Includes Extra Beds ({extraBeds} × ₹{extraBedPrice}):</span>
                      <span style={{ fontWeight: 600 }}>+₹{(extraBeds * extraBedPrice).toLocaleString()}</span>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <span style={{ color: '#475569' }}>Taxes (GST):</span>
                    <span style={{ fontWeight: 600 }}>₹{invoice.tax.toLocaleString()}</span>
                  </div>
                  {discount > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                      <span style={{ color: '#475569' }}>Discount:</span>
                      <span style={{ color: '#DC2626', fontWeight: 700 }}>- ₹{invoice.discount.toLocaleString()}</span>
                    </div>
                  )}
                  <div style={{ height: '2px', backgroundColor: '#E2E8F0', margin: '12px 0' }} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.2rem', fontWeight: 800, color: '#0F172A' }}>
                    <span>Grand Total:</span>
                    <span>₹{invoice.total.toLocaleString()}</span>
                  </div>
                </div>

                {/* Adjustments (Only visible in CRM, simulated for public) */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  {currentUserRole !== 'public' ? (
                    <div className="modern-input-group">
                      <label className="modern-label">DISCOUNT ADJUSTMENT (₹)</label>
                      <input type="number" min="0" max={invoice.subtotal} value={discount} onChange={(e) => setDiscount(Math.max(0, Number(e.target.value)))} className="modern-input" />
                    </div>
                  ) : (
                    <div style={{ padding: '16px', backgroundColor: '#FFFBEB', borderRadius: '8px', border: '1px solid #FEF3C7', fontSize: '0.85rem', color: '#B45309' }}>
                      <strong>Promo/Discount applied:</strong> Standard online rates have been adjusted. No discount coupons active.
                    </div>
                  )}

                  <div className="modern-input-group">
                    <label className="modern-label">ADVANCE TO PAY (₹)</label>
                    <input type="number" min="0" max={invoice.total} value={advancePaid} onChange={(e) => setAdvancePaid(Math.min(invoice.total, Math.max(0, Number(e.target.value))))} className="modern-input" style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0284C7' }} />
                    <span style={{ fontSize: '0.8rem', color: '#475569', display: 'block', marginTop: '6px', fontWeight: 600 }}>
                      Remaining balance due: ₹{(invoice.total - advancePaid).toLocaleString()}
                    </span>
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* STEP 6: PAYMENT METHOD */}
          {step === 6 && (
            <div>
              <h3 style={{ fontSize: '1.5rem', color: '#0F172A', marginBottom: '8px' }}>Secure Payment</h3>
              <p style={{ fontSize: '0.9rem', color: '#64748B', marginBottom: '30px' }}>Select a payment method to settle the advance amount of ₹{advancePaid.toLocaleString()}.</p>

              {advancePaid === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 20px', backgroundColor: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                  <ShieldAlert size={48} color="#F59E0B" style={{ margin: '0 auto 16px auto' }} />
                  <h4 style={{ fontWeight: 800, fontSize: '1.2rem', color: '#0F172A', marginBottom: '8px' }}>No Advance Selected</h4>
                  <p style={{ fontSize: '0.9rem', color: '#64748B', maxWidth: '300px', margin: '0 auto 24px auto' }}>
                    You have set the advance payment to ₹0. This booking will be logged as Pending Balance.
                  </p>
                  <button
                    onClick={() => {
                      setPaymentRefNumber('N/A');
                      submitBooking('N/A');
                    }}
                    className="btn-primary"
                    style={{ margin: '0 auto', backgroundColor: '#0F172A' }}
                  >
                    Confirm without Advance
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                  <div className="modern-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
                    {['UPI', 'Cash', 'Card', 'Bank Transfer'].map(m => (
                      <div
                        key={m}
                        onClick={() => setPaymentMethod(m as any)}
                        style={{
                          padding: '16px 10px',
                          border: paymentMethod === m ? '2px solid #C9A227' : '1px solid #CBD5E1',
                          backgroundColor: paymentMethod === m ? '#FFFBEB' : '#F8FAFC',
                          borderRadius: '8px',
                          textAlign: 'center',
                          cursor: 'pointer',
                          fontWeight: 700,
                          fontSize: '0.85rem',
                          color: '#0F172A',
                          transition: 'var(--transition)'
                        }}
                      >
                        {m}
                      </div>
                    ))}
                  </div>

                  <div style={{ padding: '20px', backgroundColor: '#F0F9FF', borderRadius: '8px', border: '1px solid #BAE6FD' }}>
                    {paymentMethod === 'UPI' && (
                      <p style={{ fontSize: '0.9rem', color: '#0369A1', margin: 0 }}>
                        📲 Scan UPI QR code using your mobile app (GPay/PhonePe) to pay instantly. Ref number verification logs payment automatically.
                      </p>
                    )}
                    {paymentMethod === 'Cash' && (
                      <p style={{ fontSize: '0.9rem', color: '#0369A1', margin: 0 }}>
                        💵 Settle advance via physical cash. Staff will record transaction and provide physical receipt confirmation.
                      </p>
                    )}
                    {paymentMethod === 'Card' && (
                      <p style={{ fontSize: '0.9rem', color: '#0369A1', margin: 0 }}>
                        💳 Tap or insert credit/debit card on terminal desk. Supports Visa, MasterCard, and RuPay cards.
                      </p>
                    )}
                    {paymentMethod === 'Bank Transfer' && (
                      <p style={{ fontSize: '0.9rem', color: '#0369A1', margin: 0 }}>
                        🏦 Settle invoice via direct IMPS, NEFT, or RTGS bank transfer. Provide bank reference number below.
                      </p>
                    )}
                  </div>

                  {paymentMethod !== 'UPI' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569' }}>
                        TRANSACTION / RECEIPT REFERENCE NUMBER (OPTIONAL)
                      </label>
                      <input
                        type="text"
                        value={paymentRefNumber}
                        onChange={(e) => setPaymentRefNumber(e.target.value)}
                        placeholder={paymentMethod === 'Cash' ? 'Cash Counter Receipt No.' : 'Card Auth Code / Bank UTR'}
                        className="modern-input"
                      />
                    </div>
                  )}

                  <button
                    onClick={handlePaymentSubmit}
                    className="btn-primary"
                    style={{ width: '100%', justifyContent: 'center', padding: '16px', fontSize: '1.05rem', backgroundColor: '#16A34A' }}
                  >
                    Proceed with {paymentMethod} Payment
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STEP 7: CONFIRMED */}
          {step === 7 && finalBookingObj && (
            <div style={{ textAlign: 'center', padding: '20px 0' }}>
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '50%',
                  backgroundColor: '#DCFCE7',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 20px auto',
                  boxShadow: '0 0 20px rgba(22, 163, 74, 0.2)'
                }}
              >
                <CheckCircle size={40} color="#16A34A" />
              </div>
              
              <h3 style={{ fontSize: '1.8rem', color: '#0F172A', marginBottom: '8px' }}>
                {finalBookingObj.isEstimation ? 'Mahal Estimation Request Sent!' : 'Booking Confirmed!'}
              </h3>
              <span style={{ fontSize: '1rem', color: '#C9A227', fontWeight: 800, letterSpacing: '0.05em' }}>ID: {confirmedBookingId}</span>
              
              <p style={{ fontSize: '0.95rem', color: '#475569', maxWidth: '480px', margin: '16px auto 30px auto', lineHeight: 1.6 }}>
                {finalBookingObj.isEstimation
                  ? `Thank you, ${custName}! Your Mahal Estimation Request has been submitted. Our Admin/Manager team will draft your customized quote and send it to your "My Bookings" page & WhatsApp.`
                  : `Thank you, ${custName}! Your reservation has been successfully registered. A confirmation copy and invoice have been logged.`}
              </p>

              {/* Summary Details */}
              <div style={{ backgroundColor: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0', padding: '20px', textAlign: 'left', fontSize: '0.9rem', display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '30px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748B' }}>Service booked:</span>
                  <span style={{ fontWeight: 700, color: '#0F172A' }}>{serviceType === 'room' ? `${roomType} Room Suite` : 'SV Mahal Hall'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748B' }}>Schedule:</span>
                  <span style={{ fontWeight: 700, color: '#0F172A' }}>{serviceType === 'room' ? `${checkIn} to ${checkOut}` : eventDate}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748B' }}>Total Price (with tax):</span>
                  <span style={{ fontWeight: 800, color: '#0F172A' }}>₹{invoice.total.toLocaleString()}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748B' }}>Advance Paid:</span>
                  <span style={{ fontWeight: 800, color: '#16A34A' }}>₹{advancePaid.toLocaleString()}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748B' }}>Payment Reference:</span>
                  <span style={{ fontWeight: 600, color: '#334155' }}>{paymentRefNumber || 'N/A'}</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                <button
                  onClick={() => generateInvoicePdf(finalBookingObj!, payments.filter((p: Payment) => p.bookingId === confirmedBookingId))}
                  style={{
                    padding: '12px 24px',
                    borderRadius: '6px',
                    border: 'none',
                    backgroundColor: '#C9A227',
                    color: '#FFFFFF',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                >
                  <Download size={16} /> Download Invoice
                </button>
                <button
                  onClick={() => {
                    if (finalBookingObj) {
                      printInvoice(finalBookingObj, 'customer');
                    }
                  }}
                  style={{
                    padding: '12px 24px',
                    borderRadius: '6px',
                    border: '1px solid #CBD5E1',
                    backgroundColor: '#FFFFFF',
                    color: '#475569',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                >
                  <Printer size={16} /> Print Invoice
                </button>
              </div>

              <button
                onClick={() => setView(currentUserRole === 'public' ? 'public/home' : 'crm/overview')}
                style={{
                  marginTop: '24px',
                  background: 'none',
                  border: 'none',
                  color: '#64748B',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                Go to {currentUserRole === 'public' ? 'Home Page' : 'CRM Dashboard'}
              </button>
            </div>
          )}

        </div>

        {/* Wizard Footer controls */}
        {step < 7 && (
          <div className="booking-footer">
            {step > 1 ? (
              <button onClick={handleBack} className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <ChevronLeft size={18} /> Back
              </button>
            ) : (
              <div />
            )}

            {step < 6 ? (
              <button onClick={handleNext} className="btn-primary">
                {step === 5 && serviceType === 'mahal' ? 'Submit Estimation Request' : 'Next'} <ChevronRight size={18} />
              </button>
            ) : (
              <div />
            )}
          </div>
        )}
      </div>

      {/* UPI Payment Modal popup link */}
      {isUpiModalOpen && (
        <UpiPaymentModal
          isOpen={isUpiModalOpen}
          onClose={() => setIsUpiModalOpen(false)}
          amount={advancePaid}
          bookingId={confirmedBookingId || 'ROOM-2026-TEMP'}
          customerName={custName}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}

      <CameraCaptureModal
        isOpen={showCameraModal}
        title="Capture Identity Proof Photo"
        onClose={() => setShowCameraModal(false)}
        onCapture={async (base64) => {
          setIdentityPic(base64);
          setIsUploadingDoc(true);
          try {
            const res = await uploadToCloudinary(base64, 'sv_residency_customer_documents');
            if (res.isCloudinary && res.url) {
              setIdentityPic(res.url);
            }
          } catch (err) {
            console.warn('Camera capture upload deferred:', err);
          } finally {
            setIsUploadingDoc(false);
          }
        }}
      />

      {/* Hidden print-only wrapper to print standard browser invoice */}
      {step === 7 && finalBookingObj && (
        <div className="print-only" style={{ display: 'none', position: 'absolute', top: 0, left: 0, width: '100%', padding: '20px', fontFamily: 'sans-serif' }}>
          <div style={{ textAlign: 'center', borderBottom: '2px solid #000', paddingBottom: '10px', marginBottom: '20px' }}>
            <h2>SV.MAHAL & SV.RESIDENCY</h2>
            <p>Main Road, Thukkapet, Chengam, Tamil Nadu - 606701 | Phone: 95008 21550, 90437 80215</p>
          </div>
          <table style={{ width: '100%', marginBottom: '20px' }}>
            <tbody>
              <tr>
                <td>
                  <strong>Billed To:</strong><br />
                  {custName}<br />
                  {custPhone}<br />
                  {custAddress}
                </td>
                <td style={{ textAlign: 'right', verticalAlign: 'top' }}>
                  <strong>Invoice:</strong> INV-{confirmedBookingId.substring(confirmedBookingId.indexOf('-') + 1)}<br />
                  <strong>Booking ID:</strong> {confirmedBookingId}<br />
                  <strong>Date:</strong> {new Date().toLocaleDateString()}
                </td>
              </tr>
            </tbody>
          </table>
          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '20px' }}>
            <thead>
              <tr style={{ backgroundColor: '#f0f0f0', borderBottom: '1px solid #000' }}>
                <th style={{ textAlign: 'left', padding: '8px' }}>Description</th>
                <th style={{ textAlign: 'center', padding: '8px' }}>Quantity</th>
                <th style={{ textAlign: 'right', padding: '8px' }}>Rate</th>
                <th style={{ textAlign: 'right', padding: '8px' }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ padding: '8px' }}>
                  {serviceType === 'room' ? `Residency Room Booking (${roomType})` : `SV Mahal Banquet Booking (${mahalPackage} package)`}<br />
                  Dates: {serviceType === 'room' ? `${checkIn} to ${checkOut}` : eventDate}
                </td>
                <td style={{ textAlign: 'center', padding: '8px' }}>
                  {serviceType === 'room' ? `${roomCount} room(s)` : '1 Event'}
                </td>
                <td style={{ padding: '8px', textAlign: 'right' }}>
                  ₹{invoice.subtotal.toLocaleString()}
                </td>
                <td style={{ padding: '8px', textAlign: 'right' }}>
                  ₹{invoice.subtotal.toLocaleString()}
                </td>
              </tr>
              <tr style={{ borderTop: '1px solid #000' }}>
                <td colSpan={2}></td>
                <td style={{ padding: '8px', textAlign: 'right' }}><strong>Subtotal:</strong></td>
                <td style={{ padding: '8px', textAlign: 'right' }}>₹{invoice.subtotal.toLocaleString()}</td>
              </tr>
              <tr>
                <td colSpan={2}></td>
                <td style={{ padding: '8px', textAlign: 'right' }}><strong>Discount:</strong></td>
                <td style={{ padding: '8px', textAlign: 'right' }}>- ₹invoice.discount.toLocaleString()</td>
              </tr>
              <tr>
                <td colSpan={2}></td>
                <td style={{ padding: '8px', textAlign: 'right' }}><strong>GST:</strong></td>
                <td style={{ padding: '8px', textAlign: 'right' }}>₹{invoice.tax.toLocaleString()}</td>
              </tr>
              <tr style={{ backgroundColor: '#f0f0f0' }}>
                <td colSpan={2}></td>
                <td style={{ padding: '8px', textAlign: 'right' }}><strong>Total:</strong></td>
                <td style={{ padding: '8px', textAlign: 'right' }}>₹{invoice.total.toLocaleString()}</td>
              </tr>
              <tr>
                <td colSpan={2}></td>
                <td style={{ padding: '8px', textAlign: 'right' }}><strong>Paid:</strong></td>
                <td style={{ padding: '8px', textAlign: 'right', color: 'green' }}>₹{advancePaid.toLocaleString()}</td>
              </tr>
              <tr style={{ borderTop: '1px solid #000' }}>
                <td colSpan={2}></td>
                <td style={{ padding: '8px', textAlign: 'right' }}><strong>Balance:</strong></td>
                <td style={{ padding: '8px', textAlign: 'right', color: 'red' }}>₹{(invoice.total - advancePaid).toLocaleString()}</td>
              </tr>
            </tbody>
          </table>
          <div style={{ textAlign: 'center', marginTop: '40px', fontSize: '0.85rem' }}>
            Thank you for choosing SV.MAHAL & SV.RESIDENCY.
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      <PropertyGalleryModal
        isOpen={galleryModalOpen}
        onClose={() => setGalleryModalOpen(false)}
        initialPhotoId={selectedPhotoId}
      />

    </div>
  );
};
