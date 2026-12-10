import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppContext';
import { generateInvoicePdf } from '../utils/pdfGenerator';
import { printInvoice } from '../utils/invoicePrinter';
import { invoiceService } from '../services/invoiceService';
import { 
  X, Calendar, User, IndianRupee, CreditCard, Trash2, Printer, 
  Download, Ban, Phone, Mail, MapPin, Edit, Save, Camera,
  Send, Share2, UploadCloud, PenTool, CheckCircle 
} from 'lucide-react';
import type { Booking, AdditionalChargeItem } from '../types';

import { addTimestampWatermark } from '../utils/watermark';
import { uploadToCloudinary } from '../services/cloudinary';
import { broadcastOperationalEvent } from '../utils/operationalEvents';
import { AcknowledgeReceiptModal } from './AcknowledgeReceiptModal';
import { ExtraBedStepper } from './InteractiveControls';

interface BookingDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const BookingDetailsModal: React.FC<BookingDetailsModalProps> = ({ isOpen, onClose }) => {
  const { 
    selectedBooking, setSelectedBooking, updateBooking, cancelBooking, 
    deleteBooking, payments, addPayment, deletePayment, currentUserRole, rooms, addToast 
  } = useApp();

  // Local drawer toggles
  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false);
  const [isPaymentReqOpen, setIsPaymentReqOpen] = useState(false);
  const [reqAmount, setReqAmount] = useState<number>(0);
  const [reqUpi, setReqUpi] = useState<string>('svresidencycgm@upi');
  const [reqNote, setReqNote] = useState('');
  const [isEditMode, setIsEditMode] = useState(false);

  // Checkout auto-capture states
  const [isCheckoutPromptOpen, setIsCheckoutPromptOpen] = useState(false);
  const [checkoutTime, setCheckoutTime] = useState('');
  const [checkoutInTime, setCheckoutInTime] = useState('');
  const [checkoutDiscount, setCheckoutDiscount] = useState(0);
  const [checkoutBillingType, setCheckoutBillingType] = useState<'GST' | 'Normal'>('GST');
  
  // Check-in auto-capture states
  const [isCheckInPromptOpen, setIsCheckInPromptOpen] = useState(false);
  const [checkInInTime, setCheckInInTime] = useState('');
  const [chkInEbPic, setChkInEbPic] = useState('');
  const [chkInEbTime, setChkInEbTime] = useState('');

  // Room Check-in Extra Beds & Additional Requirements Modal
  const [isRoomCheckInOpen, setIsRoomCheckInOpen] = useState(false);
  const [roomCheckInTime, setRoomCheckInTime] = useState('');
  const [ciExtraBeds, setCiExtraBeds] = useState(0);
  const [ciExtraBedPrice, setCiExtraBedPrice] = useState(500);
  const [ciAdditionalCharges, setCiAdditionalCharges] = useState<AdditionalChargeItem[]>([]);
  const [ciNewLabel, setCiNewLabel] = useState('');
  const [ciNewPrice, setCiNewPrice] = useState('');

  // Stay Extension Popup + WhatsApp Notification
  const [isExtendStayOpen, setIsExtendStayOpen] = useState(false);
  const [extendOutDate, setExtendOutDate] = useState('');
  const [extendNotes, setExtendNotes] = useState('');
  const [extendSavedBooking, setExtendSavedBooking] = useState<Booking | null>(null);

  // Acknowledge Receipt Modal
  const [isAckReceiptOpen, setIsAckReceiptOpen] = useState(false);

  // Checkout custom pics
  const [chkOutEbPic, setChkOutEbPic] = useState('');
  const [chkOutEbTime, setChkOutEbTime] = useState('');
  const [chkDamagePic, setChkDamagePic] = useState('');
  const [chkDamagePicTime, setChkDamagePicTime] = useState('');
  const [chkDamageReport, setChkDamageReport] = useState('');

  // Printing Copy Selector
  const [isPrintSelectorOpen, setIsPrintSelectorOpen] = useState(false);

  const handleFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    setterPic: (val: string) => void,
    setterTime: (val: string) => void,
    mediaFolder: string = 'sv_residency_eb_bills'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64 = event.target?.result as string;
      const watermarked = await addTimestampWatermark(base64);
      setterPic(watermarked);
      const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 16);
      setterTime(nowStr);

      // Cloudinary cloud upload
      try {
        const res = await uploadToCloudinary(watermarked, mediaFolder);
        if (res.isCloudinary && res.url) {
          setterPic(res.url);
          addToast('Photo Uploaded', 'EB meter photo stored securely.', 'success');
        }
      } catch (uploadErr) {
        console.warn('Cloudinary upload deferred, retained local secure copy:', uploadErr);
      }
    };
    reader.readAsDataURL(file);
  };
  
  // Custom charges for Checkout prompt
  const [chkEbInitialUnits, setChkEbInitialUnits] = useState(0);
  const [chkEbFinalUnits, setChkEbFinalUnits] = useState(0);
  const [chkEbRate, setChkEbRate] = useState(15);
  const chkElectricity = Math.max(0, (chkEbFinalUnits - chkEbInitialUnits) * chkEbRate);

  const [chkRooms, setChkRooms] = useState(0);
  const [chkGenerator, setChkGenerator] = useState(0);
  const [chkDamages, setChkDamages] = useState(0);
  const [chkOther, setChkOther] = useState(0);

  // Final payment collection states upon checkout
  const [settleFinalPayNow, setSettleFinalPayNow] = useState(true);
  const [finalPayMethod, setFinalPayMethod] = useState<'Cash' | 'UPI' | 'Card' | 'Bank Transfer'>('Cash');
  const [finalPayRef, setFinalPayRef] = useState('');

  // Customer digital signature states & canvas
  const [custSignature, setCustSignature] = useState('');
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const primaryIdInputRef = useRef<HTMLInputElement | null>(null);

  const getCoordinates = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!sigCanvasRef.current) return { x: 0, y: 0 };
    const rect = sigCanvasRef.current.getBoundingClientRect();
    if ('touches' in e && e.touches.length > 0) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top
      };
    } else if ('clientX' in e) {
      return {
        x: (e as React.MouseEvent).clientX - rect.left,
        y: (e as React.MouseEvent).clientY - rect.top
      };
    }
    return { x: 0, y: 0 };
  };

  const startSigDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    setIsDrawing(true);
    const { x, y } = getCoordinates(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const drawSig = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !sigCanvasRef.current) return;
    const ctx = sigCanvasRef.current.getContext('2d');
    if (!ctx) return;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0F2942';
    const { x, y } = getCoordinates(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopSigDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    if (sigCanvasRef.current) {
      setCustSignature(sigCanvasRef.current.toDataURL('image/png'));
    }
  };

  const clearCustSignature = () => {
    if (sigCanvasRef.current) {
      const ctx = sigCanvasRef.current.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, sigCanvasRef.current.width, sigCanvasRef.current.height);
    }
    setCustSignature('');
  };

  const handlePrimaryIdUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!selectedBooking) return;
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64 = event.target?.result as string;
      const watermarked = await addTimestampWatermark(base64);
      let finalUrl = watermarked;
      try {
        const res = await uploadToCloudinary(watermarked, 'sv_residency_guest_ids');
        if (res.isCloudinary && res.url) {
          finalUrl = res.url;
        }
      } catch (err) {
        console.warn('Cloudinary upload deferred, retained local secure copy:', err);
      }
      const updated: Booking = {
        ...selectedBooking,
        identityPic: finalUrl,
        identityPics: [finalUrl]
      };
      const r = updateBooking(updated);
      if (r.success) {
        setSelectedBooking(updated);
        addToast('Identity Updated', 'Primary Identity Proof stored securely.', 'success');
      }
    };
    reader.readAsDataURL(file);
  };



  // New payment form state
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'Cash' | 'UPI' | 'Card' | 'Bank Transfer'>('UPI');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');

  // Editing form states
  const [editCustName, setEditCustName] = useState('');
  const [editCustPhone, setEditCustPhone] = useState('');
  const [editCustEmail, setEditCustEmail] = useState('');
  const [editCustAddress, setEditCustAddress] = useState('');
  const [editGuests, setEditGuests] = useState(1);
  const [editDiscount, setEditDiscount] = useState(0);
  const [editStatus, setEditStatus] = useState<Booking['status']>('Pending');

  // Additional charges states
  const [editElectricity, setEditElectricity] = useState(0);
  const [editMahalRooms, setEditMahalRooms] = useState(0);
  const [editGenerator, setEditGenerator] = useState(0);
  const [editDamages, setEditDamages] = useState(0);
  const [editOther, setEditOther] = useState(0);
  const [editBillingType, setEditBillingType] = useState<'GST' | 'Normal'>('GST');

  // Trigger load when editing mode opens
  const enterEditMode = () => {
    if (!selectedBooking) return;
    setEditCustName(selectedBooking.customerName);
    setEditCustPhone(selectedBooking.customerPhone);
    setEditCustEmail(selectedBooking.customerEmail);
    setEditCustAddress(selectedBooking.customerAddress);
    setEditGuests(selectedBooking.guestCount);
    setEditDiscount(selectedBooking.financials.discount);
    setEditStatus(selectedBooking.status);

    // Load custom charges
    setEditElectricity(selectedBooking.mahalCharges?.electricity || 0);
    setEditMahalRooms(selectedBooking.mahalCharges?.rooms || 0);
    setEditGenerator(selectedBooking.mahalCharges?.generator || 0);
    setEditDamages(selectedBooking.mahalCharges?.damages || 0);
    setEditOther(selectedBooking.mahalCharges?.other || 0);
    setEditBillingType(selectedBooking.billingType || 'GST');

    setIsEditMode(true);
  };

  useEffect(() => {
    if (selectedBooking) {
      const defaultDeposit = selectedBooking.serviceType === 'mahal' ? 30000 : Math.min(2000, selectedBooking.financials.balanceDue);
      setReqAmount(selectedBooking.paymentRequest ? selectedBooking.paymentRequest.amount : (selectedBooking.financials.balanceDue > 0 ? (selectedBooking.financials.advancePaid === 0 ? defaultDeposit : selectedBooking.financials.balanceDue) : 0));
      setReqUpi(selectedBooking.serviceType === 'mahal' ? 'svmahal@upi' : 'svresidencycgm@upi');
      setReqNote(selectedBooking.paymentRequest?.note || (selectedBooking.financials.advancePaid === 0 ? 'Advance deposit for booking confirmation' : 'Balance payment settlement'));
    }
  }, [selectedBooking]);

  if (!isOpen || !selectedBooking) return null;

  const handleInitiatePaymentRequest = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedBooking) return;
    if (reqAmount <= 0) {
      addToast('Invalid Amount', 'Payment request amount must be greater than zero.', 'warning');
      return;
    }
    if (reqAmount > selectedBooking.financials.balanceDue) {
      addToast('Excess Amount', `Request cannot exceed outstanding balance of ₹${selectedBooking.financials.balanceDue.toLocaleString()}.`, 'warning');
      return;
    }

    const roleName = currentUserRole === 'admin' ? 'Welcome Admin' : 'Welcome Manager';
    const updated: Booking = {
      ...selectedBooking,
      paymentStatus: 'Payment Requested',
      paymentRequest: {
        id: `REQ-${Date.now().toString().slice(-6)}`,
        amount: Number(reqAmount),
        requestedAt: new Date().toISOString(),
        requestedBy: roleName,
        status: 'Pending',
        note: reqNote || 'Payment requested by management',
        upiId: reqUpi
      }
    };

    const res = updateBooking(updated);
    if (res.success) {
      setSelectedBooking(updated);
      setIsPaymentReqOpen(false);
      broadcastOperationalEvent({
        type: 'PAYMENT_REQUESTED',
        title: '💳 Payment Request Sent',
        message: `${roleName} requested ₹${Number(reqAmount).toLocaleString()} for ${selectedBooking.customerName} (${selectedBooking.id})`
      });
      addToast('Payment Request Sent', `Payment request of ₹${Number(reqAmount).toLocaleString()} initiated for ${selectedBooking.customerName}.`, 'success');
    } else {
      addToast('Error', res.error || 'Failed to initiate payment request.', 'danger');
    }
  };

  const handleCancelPaymentRequest = () => {
    if (!selectedBooking) return;
    const updated: Booking = {
      ...selectedBooking,
      paymentStatus: selectedBooking.financials.advancePaid > 0 ? 'Partially Paid' : 'Unpaid',
      paymentRequest: undefined
    };
    const res = updateBooking(updated);
    if (res.success) {
      setSelectedBooking(updated);
      addToast('Request Withdrawn', 'Active payment request has been cancelled.', 'info');
    }
  };

  const handleShareWhatsAppRequest = () => {
    if (!selectedBooking) return;
    const cleanPhone = selectedBooking.customerPhone.replace(/\D/g, '');
    const phoneWithCountry = cleanPhone.startsWith('91') ? cleanPhone : `91${cleanPhone}`;
    const amountVal = Number(reqAmount || selectedBooking.paymentRequest?.amount || 0);

    const message = `*SV MAHAL & SV RESIDENCY - PAYMENT REQUEST*
--------------------------------------------------
Dear *${selectedBooking.customerName}*,

A payment request has been initiated for your reservation *${selectedBooking.id}* (${selectedBooking.serviceType === 'mahal' ? 'SV Mahal Banquet Hall' : 'SV Residency Lodging Stay'} on ${selectedBooking.checkInDate}).

*Billing Summary:*
• Total Booking Amount: ₹${selectedBooking.financials.total.toLocaleString()}
• Advance Paid: ₹${selectedBooking.financials.advancePaid.toLocaleString()}
• *Requested Payment: ₹${amountVal.toLocaleString()}*
• Outstanding Balance: ₹${Math.max(0, selectedBooking.financials.balanceDue - amountVal).toLocaleString()}
• Note: ${reqNote || selectedBooking.paymentRequest?.note || 'Booking advance confirmation'}

*UPI Payment ID:* ${reqUpi}
*Customer Portal:* http://localhost:5173/#public/profile

Kindly complete the payment and share the transaction reference / screenshot.

Thank you!
SV Mahal & SV Residency, Chengam
Front Desk: 95008 21550 | 90437 80215`;

    window.open(`https://wa.me/${phoneWithCountry}?text=${encodeURIComponent(message)}`, '_blank');
  };

  const filteredPayments = payments.filter(p => p.bookingId === selectedBooking.id);
  const invoiceNumber = `INV-${selectedBooking.id.substring(selectedBooking.id.indexOf('-') + 1)}`;

  const getWhatsAppEstimateLink = () => {
    if (!selectedBooking) return '';
    const phone = selectedBooking.customerPhone.replace(/[^0-9]/g, '');
    const text = encodeURIComponent(
      `Hello ${selectedBooking.customerName.toUpperCase()},\n\n` +
      `Here is the quotation estimate for your upcoming ${selectedBooking.serviceType === 'room' ? 'Residency Room' : 'SV Mahal'} booking.\n\n` +
      `Estimated Amount: ₹${selectedBooking.financials.total.toLocaleString()}\n` +
      `Check-in: ${selectedBooking.checkInDate}\n` +
      `Check-out: ${selectedBooking.checkOutDate}\n\n` +
      `Thank you,\nSV Residency & Mahal`
    );
    return `https://api.whatsapp.com/send?phone=${phone.startsWith('91') ? phone : '91' + phone}&text=${text}`;
  };

  const getWhatsAppInvoiceLink = () => {
    if (!selectedBooking) return '';
    const phone = selectedBooking.customerPhone.replace(/[^0-9]/g, '');
    const invoiceNum = `INV-${selectedBooking.id.substring(selectedBooking.id.indexOf('-') + 1)}`;
    const text = encodeURIComponent(
      `Hello ${selectedBooking.customerName.toUpperCase()},\n\n` +
      `Thank you for staying with us! Your final invoice ${invoiceNum} for booking ${selectedBooking.id} is attached/settled.\n\n` +
      `Total Amount: ₹${selectedBooking.financials.total.toLocaleString()}\n` +
      `Amount Paid: ₹${selectedBooking.financials.advancePaid.toLocaleString()}\n` +
      `Balance Due: ₹${selectedBooking.financials.balanceDue.toLocaleString()}\n\n` +
      `Best Regards,\nSV Residency & Mahal`
    );
    return `https://api.whatsapp.com/send?phone=${phone.startsWith('91') ? phone : '91' + phone}&text=${text}`;
  };

  const getWhatsAppReminderLink = () => {
    if (!selectedBooking) return '';
    const phone = selectedBooking.customerPhone.replace(/[^0-9]/g, '');
    const text = encodeURIComponent(
      `Hello ${selectedBooking.customerName.toUpperCase()},\n\n` +
      `This is a gentle payment reminder for booking ${selectedBooking.id}.\n\n` +
      `Pending Outstanding Balance: ₹${selectedBooking.financials.balanceDue.toLocaleString()}\n\n` +
      `Please settle the dues at your earliest convenience.\n\n` +
      `Thank you,\nSV Residency & Mahal`
    );
    return `https://api.whatsapp.com/send?phone=${phone.startsWith('91') ? phone : '91' + phone}&text=${text}`;
  };

  const handleProceedCheckIn = () => {
    if (!selectedBooking) return;
  
    if (selectedBooking.serviceType === 'mahal' && !chkInEbPic) {
      alert('Mandatory Requirement: Please upload initial EB Meter picture.');
      return;
    }
  
    const updatedBooking: Booking = {
      ...selectedBooking,
      status: 'Checked-in' as const,
      actualCheckInTime: checkInInTime,
      ebMeterCheckInPic: chkInEbPic,
      ebInitialPic: chkInEbPic,
      ebMeterCheckInTime: chkInEbTime,
      ebInitialUnits: Number(chkEbInitialUnits) || 0
    };
  
    const res = updateBooking(updatedBooking);
    if (res.success) {
      setSelectedBooking(updatedBooking);
      setIsCheckInPromptOpen(false);
      addToast('Check-in Successful', `Guest check-in finalized. Check-in time: ${checkInInTime}`, 'success');
      if (window.confirm('Guest Checked-In! Do you want to send the Acknowledge Receipt now?')) {
        setIsAckReceiptOpen(true);
      }
    } else {
      alert(res.error || 'Failed to check in guest.');
    }
  };

  const handleProceedCheckout = () => {
    if (!selectedBooking) return;

    if (selectedBooking.serviceType === 'mahal' && !chkOutEbPic) {
      alert('Mandatory Requirement: Please upload checkout EB Meter picture.');
      return;
    }
    
    let finalFinancials;
    if (selectedBooking.serviceType === 'mahal') {
      const pkgPrice = selectedBooking.packageName === 'Basic' ? 100000 : (selectedBooking.packageName === 'Standard' ? 150000 : 220000);
      finalFinancials = invoiceService.calculateMahalFinancials(
        pkgPrice,
        selectedBooking.eventDetails?.decorator || false,
        selectedBooking.eventDetails?.catering || false,
        selectedBooking.guestCount,
        Number(checkoutDiscount),
        selectedBooking.financials.advancePaid,
        checkoutBillingType,
        {
          electricity: Number(chkElectricity),
          rooms: Number(chkRooms),
          generator: Number(chkGenerator),
          damages: Number(chkDamages),
          other: Number(chkOther)
        }
      );
    } else {
      const checkInDatePart = checkoutInTime.split(' ')[0];
      const checkOutDatePart = checkoutTime.split(' ')[0];
      
      const originalNights = Math.max(1, Math.ceil((new Date(selectedBooking.checkOutDate).getTime() - new Date(selectedBooking.checkInDate).getTime()) / (1000 * 60 * 60 * 24)));
      const rate = selectedBooking.financials.subtotal / ((selectedBooking.roomCount || 1) * originalNights) || 1500;
      
      finalFinancials = invoiceService.calculateRoomFinancials(
        checkInDatePart,
        checkOutDatePart,
        rate,
        selectedBooking.roomCount || 1,
        Number(checkoutDiscount),
        selectedBooking.financials.advancePaid,
        checkoutBillingType
      );
    }

    // Auto-record final payment settlement if selected
    if (settleFinalPayNow && finalFinancials.balanceDue > 0) {
      const settledAmount = finalFinancials.balanceDue;
      addPayment({
        bookingId: selectedBooking.id,
        customerName: selectedBooking.customerName,
        amount: settledAmount,
        method: finalPayMethod,
        date: checkoutTime.split(' ')[0],
        referenceNumber: finalPayRef || `FIN-${Date.now().toString().slice(-6)}`,
        recordedBy: 'Front Desk Manager',
        notes: `Final settlement upon checkout (EB Units: ${chkEbFinalUnits - chkEbInitialUnits} @ ₹${chkEbRate})`
      });

      finalFinancials = {
        ...finalFinancials,
        advancePaid: finalFinancials.advancePaid + settledAmount,
        balanceDue: 0
      };
    }

    const updatedBooking: Booking = {
      ...selectedBooking,
      status: 'Completed' as const,
      actualCheckInTime: checkoutInTime,
      actualCheckOutTime: checkoutTime,
      checkInDate: checkoutInTime.split(' ')[0],
      checkOutDate: checkoutTime.split(' ')[0],
      billingType: checkoutBillingType,
      ebInitialUnits: chkEbInitialUnits,
      ebFinalUnits: chkEbFinalUnits,
      ebRate: chkEbRate,
      ebTotalAmount: Number(chkElectricity),
      damageAmount: Number(chkDamages),
      mahalCharges: selectedBooking.serviceType === 'mahal' ? {
        electricity: Number(chkElectricity),
        rooms: Number(chkRooms),
        generator: Number(chkGenerator),
        damages: Number(chkDamages),
        other: Number(chkOther)
      } : undefined,
      ebMeterCheckOutPic: chkOutEbPic,
      ebMeterCheckOutTime: chkOutEbTime,
      damagePic: chkDamagePic,
      damagePicTime: chkDamagePicTime,
      damageReportText: chkDamageReport,
      customerSignature: custSignature || selectedBooking.customerSignature,
      customerSignedAt: custSignature ? new Date().toISOString() : selectedBooking.customerSignedAt,
      paymentStatus: (finalFinancials.balanceDue <= 0 ? 'Paid' : 'Partially Paid') as any,
      financials: finalFinancials
    };

    const res = updateBooking(updatedBooking);
    if (res.success) {
      setSelectedBooking(updatedBooking);
      setIsCheckoutPromptOpen(false);
      addToast('Checkout Successful', `Guest checkout finalized. Checkout time: ${checkoutTime}`, 'success');
      
      setTimeout(() => {
        generateInvoicePdf(updatedBooking, filteredPayments);
      }, 500);
    } else {
      alert(res.error || 'Failed to check out guest due to system conflict.');
    }
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(payAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      alert('Please enter a valid amount greater than 0.');
      return;
    }
    if (parsedAmount > selectedBooking.financials.balanceDue) {
      alert('Payment amount cannot exceed outstanding balance.');
      return;
    }

    addPayment({
      bookingId: selectedBooking.id,
      customerName: selectedBooking.customerName,
      amount: parsedAmount,
      method: payMethod,
      date: new Date().toISOString().split('T')[0],
      referenceNumber: payRef || 'N/A',
      recordedBy: currentUserRole === 'admin' ? 'admin@svmahal.com' : 'manager@svmahal.com',
      notes: payNotes
    });

    // Reset forms
    setPayAmount('');
    setPayRef('');
    setPayNotes('');
    setIsRecordPaymentOpen(false);

    // Refresh selected booking reference in context
    setTimeout(() => {
      // Fetch latest booking from state
      const totalPaid = filteredPayments.reduce((sum, p) => sum + p.amount, 0) + parsedAmount;
      const bal = selectedBooking.financials.total - totalPaid;
      const updatedObj: Booking = {
        ...selectedBooking,
        paymentStatus: totalPaid >= selectedBooking.financials.total ? 'Paid' : 'Partially Paid',
        financials: {
          ...selectedBooking.financials,
          advancePaid: totalPaid,
          balanceDue: Math.max(0, bal)
        }
      };
      setSelectedBooking(updatedObj);
    }, 100);
  };

  const handleSaveChanges = () => {
    let newFinancials;
    if (selectedBooking.serviceType === 'mahal') {
      const pkgPrice = selectedBooking.packageName === 'Basic' ? 100000 : (selectedBooking.packageName === 'Standard' ? 150000 : 220000);
      newFinancials = invoiceService.calculateMahalFinancials(
        pkgPrice,
        selectedBooking.eventDetails?.decorator || false,
        selectedBooking.eventDetails?.catering || false,
        Number(editGuests),
        Number(editDiscount),
        selectedBooking.financials.advancePaid,
        editBillingType,
        {
          electricity: Number(editElectricity),
          rooms: Number(editMahalRooms),
          generator: Number(editGenerator),
          damages: Number(editDamages),
          other: Number(editOther)
        }
      );
    } else {
      // Room financials
      const checkIn = new Date(selectedBooking.checkInDate);
      const checkOut = new Date(selectedBooking.checkOutDate);
      const nights = Math.max(1, Math.ceil((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24)));
      const rate = selectedBooking.financials.subtotal / ((selectedBooking.roomCount || 1) * nights);
      
      newFinancials = invoiceService.calculateRoomFinancials(
        selectedBooking.checkInDate,
        selectedBooking.checkOutDate,
        rate,
        selectedBooking.roomCount || 1,
        Number(editDiscount),
        selectedBooking.financials.advancePaid,
        editBillingType
      );
    }

    const updated: Booking = {
      ...selectedBooking,
      customerName: editCustName,
      customerPhone: editCustPhone,
      customerEmail: editCustEmail,
      customerAddress: editCustAddress,
      guestCount: Number(editGuests),
      status: editStatus,
      billingType: editBillingType,
      mahalCharges: {
        electricity: Number(editElectricity),
        rooms: Number(editMahalRooms),
        generator: Number(editGenerator),
        damages: Number(editDamages),
        other: Number(editOther)
      },
      financials: newFinancials
    };

    const res = updateBooking(updated);
    if (res.success) {
      setSelectedBooking(updated);
      setIsEditMode(false);
    } else {
      alert(res.error || 'Could not update booking due to date/room conflicts.');
    }
  };

  // Live recalculation of final checkout financials for Mahal & Residency
  const liveCheckoutFinancials = (() => {
    if (!selectedBooking) return null;
    if (selectedBooking.serviceType === 'mahal') {
      const pkgPrice = selectedBooking.packageName === 'Basic' ? 100000 : (selectedBooking.packageName === 'Standard' ? 150000 : 220000);
      return invoiceService.calculateMahalFinancials(
        pkgPrice,
        selectedBooking.eventDetails?.decorator || false,
        selectedBooking.eventDetails?.catering || false,
        selectedBooking.guestCount,
        Number(checkoutDiscount) || 0,
        selectedBooking.financials?.advancePaid || 0,
        checkoutBillingType,
        {
          electricity: Number(chkElectricity) || 0,
          rooms: Number(chkRooms) || 0,
          generator: Number(chkGenerator) || 0,
          damages: Number(chkDamages) || 0,
          other: Number(chkOther) || 0
        }
      );
    } else {
      const checkInDatePart = checkoutInTime.split(' ')[0] || selectedBooking.checkInDate;
      const checkOutDatePart = checkoutTime.split(' ')[0] || selectedBooking.checkOutDate;
      const originalNights = Math.max(1, Math.ceil((new Date(selectedBooking.checkOutDate).getTime() - new Date(selectedBooking.checkInDate).getTime()) / (1000 * 60 * 60 * 24)));
      const rate = selectedBooking.financials?.subtotal ? (selectedBooking.financials.subtotal / ((selectedBooking.roomCount || 1) * originalNights)) : 1500;
      return invoiceService.calculateRoomFinancials(
        checkInDatePart,
        checkOutDatePart,
        rate,
        selectedBooking.roomCount || 1,
        Number(checkoutDiscount) || 0,
        selectedBooking.financials?.advancePaid || 0,
        checkoutBillingType
      );
    }
  })();

  const handleBrowserPrint = () => {
    setIsPrintSelectorOpen(true);
  };


  return createPortal(
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(4px)',
        zIndex: 99980,
        display: 'flex',
        justifyContent: 'flex-end',
        transition: 'all 0.3s'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="animate-slide-in booking-details-modal-root"
        style={{
          width: '100%',
          maxWidth: '640px',
          height: '100%',
          backgroundColor: '#FFFFFF',
          boxShadow: '-10px 0 25px -5px rgba(0,0,0,0.1)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          fontFamily: "var(--font-crm-sans, 'Aptos', 'Times New Roman', Times, serif)"
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid #E2E8F0',
            backgroundColor: '#0F172A',
            color: '#FFFFFF',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}
        >
          <div>
            <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#DFB943', fontWeight: 700 }}>
              {selectedBooking.serviceType === 'room' ? 'Room Booking' : 'Mahal Booking'} Details
            </span>
            <h2 style={{ margin: 0, fontSize: '1.4rem', fontFamily: "var(--font-crm-serif, 'Times New Roman', Times, serif)", fontWeight: 700 }}>
              {selectedBooking.id}
            </h2>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: '#94A3B8',
              borderRadius: '50%',
              padding: '6px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'background-color 0.2s'
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = '#FFFFFF')}
            onMouseLeave={(e) => (e.currentTarget.style.color = '#94A3B8')}
          >
            <X size={20} />
          </button>
        </div>

        {/* Content Area */}
        <div style={{ flexGrow: 1, overflowY: 'auto', padding: '24px' }}>
          {isEditMode ? (
            /* EDIT FORM VIEW */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <h3 style={{ borderBottom: '1px solid #E2E8F0', paddingBottom: '8px', fontSize: '1rem', color: '#0F172A', fontWeight: 600 }}>
                Edit Booking Information
              </h3>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#64748B', fontWeight: 600, marginBottom: '6px' }}>CUSTOMER NAME</label>
                  <input
                    type="text"
                    value={editCustName}
                    onChange={(e) => setEditCustName(e.target.value)}
                    style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #CBD5E1', outline: 'none' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#64748B', fontWeight: 600, marginBottom: '6px' }}>PHONE NUMBER</label>
                  <input
                    type="text"
                    value={editCustPhone}
                    onChange={(e) => setEditCustPhone(e.target.value)}
                    style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #CBD5E1', outline: 'none' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#64748B', fontWeight: 600, marginBottom: '6px' }}>EMAIL ADDRESS</label>
                  <input
                    type="email"
                    value={editCustEmail}
                    onChange={(e) => setEditCustEmail(e.target.value)}
                    style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #CBD5E1', outline: 'none' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#64748B', fontWeight: 600, marginBottom: '6px' }}>GUEST COUNT</label>
                  <input
                    type="number"
                    value={editGuests}
                    onChange={(e) => setEditGuests(Number(e.target.value))}
                    style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #CBD5E1', outline: 'none' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#64748B', fontWeight: 600, marginBottom: '6px' }}>ADDRESS</label>
                <textarea
                  value={editCustAddress}
                  onChange={(e) => setEditCustAddress(e.target.value)}
                  rows={2}
                  style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #CBD5E1', outline: 'none', resize: 'vertical' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#64748B', fontWeight: 600, marginBottom: '6px' }}>DISCOUNT GIVEN (₹)</label>
                  <input
                    type="number"
                    value={editDiscount}
                    onChange={(e) => setEditDiscount(Number(e.target.value))}
                    style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #CBD5E1', outline: 'none' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#64748B', fontWeight: 600, marginBottom: '6px' }}>BOOKING STATUS</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as Booking['status'])}
                    style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #CBD5E1', outline: 'none', backgroundColor: '#FFFFFF' }}
                  >
                    <option value="Inquiry">Inquiry</option>
                    <option value="Pending">Pending</option>
                    <option value="Confirmed">Confirmed</option>
                    <option value="Checked-in">Checked-in</option>
                    <option value="Checked-out">Checked-out</option>
                    <option value="Completed">Completed</option>
                    <option value="Cancelled">Cancelled</option>
                    <option value="No-show">No-show</option>
                  </select>
                </div>
              </div>

              {/* Additional Mahal charges (if Mahal) */}
              {selectedBooking.serviceType === 'mahal' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', border: '1px dashed #CBD5E1', padding: '16px', borderRadius: '8px', backgroundColor: '#F8FAFC' }}>
                  <span style={{ fontSize: '0.8rem', color: '#0F172A', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Mahal Additional Usage Charges</span>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 600, marginBottom: '4px' }}>Electricity (₹)</label>
                      <input
                        type="number"
                        value={editElectricity}
                        onChange={(e) => setEditElectricity(Number(e.target.value))}
                        style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 600, marginBottom: '4px' }}>Mahal Rooms Stay (₹)</label>
                      <input
                        type="number"
                        value={editMahalRooms}
                        onChange={(e) => setEditMahalRooms(Number(e.target.value))}
                        style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 600, marginBottom: '4px' }}>Generator (₹)</label>
                      <input
                        type="number"
                        value={editGenerator}
                        onChange={(e) => setEditGenerator(Number(e.target.value))}
                        style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 600, marginBottom: '4px' }}>Damages (₹)</label>
                      <input
                        type="number"
                        value={editDamages}
                        onChange={(e) => setEditDamages(Number(e.target.value))}
                        style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 600, marginBottom: '4px' }}>Other Charges (₹)</label>
                      <input
                        type="number"
                        value={editOther}
                        onChange={(e) => setEditOther(Number(e.target.value))}
                        style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Billing Type Selection */}
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#64748B', fontWeight: 600, marginBottom: '6px' }}>BILLING OPTIONS</label>
                <div style={{ display: 'flex', gap: '20px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.875rem', cursor: 'pointer', fontWeight: 500 }}>
                    <input
                      type="radio"
                      name="billingType"
                      value="GST"
                      checked={editBillingType === 'GST'}
                      onChange={() => setEditBillingType('GST')}
                      style={{ cursor: 'pointer' }}
                    />
                    <span>GST Bill (Tax Included)</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.875rem', cursor: 'pointer', fontWeight: 500 }}>
                    <input
                      type="radio"
                      name="billingType"
                      value="Normal"
                      checked={editBillingType === 'Normal'}
                      onChange={() => setEditBillingType('Normal')}
                      style={{ cursor: 'pointer' }}
                    />
                    <span>Normal Bill (0% GST)</span>
                  </label>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
                <button
                  onClick={handleSaveChanges}
                  style={{
                    flexGrow: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    padding: '12px',
                    backgroundColor: '#C9A227',
                    border: 'none',
                    borderRadius: '6px',
                    color: '#FFFFFF',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  <Save size={16} /> Save Changes
                </button>
                <button
                  onClick={() => setIsEditMode(false)}
                  style={{
                    padding: '12px 24px',
                    border: '1px solid #CBD5E1',
                    borderRadius: '6px',
                    color: '#475569',
                    fontWeight: 600,
                    cursor: 'pointer',
                    backgroundColor: '#FFFFFF'
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            /* DETAILS DISPLAY VIEW */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              
              {/* Interactive Status & Payment Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '12px' }}>
                {/* Booking Status Card */}
                <div style={{ backgroundColor: '#F8FAFC', border: '1.5px solid #E2E8F0', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Booking Status
                    </span>
                    <span style={{
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: '9999px',
                      backgroundColor: selectedBooking.status === 'Completed' || selectedBooking.status === 'Checked-out' ? '#DCFCE7' : selectedBooking.status === 'Cancelled' ? '#FEE2E2' : '#DBEAFE',
                      color: selectedBooking.status === 'Completed' || selectedBooking.status === 'Checked-out' ? '#15803D' : selectedBooking.status === 'Cancelled' ? '#B91C1C' : '#1D4ED8'
                    }}>
                      {selectedBooking.status}
                    </span>
                  </div>
                  <select
                    value={selectedBooking.status}
                    onChange={(e) => {
                      const newStatus = e.target.value as Booking['status'];
                      const updated = { ...selectedBooking, status: newStatus };
                      const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 16);
                      if (newStatus === 'Checked-in' && !updated.actualCheckInTime) {
                        updated.actualCheckInTime = nowStr;
                      } else if ((newStatus === 'Checked-out' || newStatus === 'Completed') && !updated.actualCheckOutTime) {
                        updated.actualCheckOutTime = nowStr;
                      }
                      const res = updateBooking(updated);
                      if (res.success) {
                        setSelectedBooking(updated);
                        addToast('Status Updated', `Booking status set to ${newStatus}`, 'success');
                      } else {
                        alert(res.error || 'Failed to update status.');
                      }
                    }}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.82rem', fontWeight: 700, backgroundColor: '#FFFFFF', cursor: 'pointer' }}
                  >
                    <option value="Pending">⏳ Pending</option>
                    <option value="Confirmed">✅ Confirmed</option>
                    <option value="Checked-in">🔑 Checked-in</option>
                    <option value="Checked-out">🧹 Checked-out</option>
                    <option value="Completed">🏁 Completed</option>
                    <option value="Cancelled">❌ Cancelled</option>
                    <option value="Inquiry">💬 Inquiry</option>
                    <option value="No-show">🚫 No-show</option>
                  </select>
                </div>

                {/* Payment Status Card */}
                <div style={{ backgroundColor: '#F8FAFC', border: '1.5px solid #E2E8F0', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Payment Status
                    </span>
                    <span style={{
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: '9999px',
                      backgroundColor: selectedBooking.paymentStatus === 'Paid' ? '#DCFCE7' : selectedBooking.paymentStatus === 'Partially Paid' ? '#FEF3C7' : '#FEE2E2',
                      color: selectedBooking.paymentStatus === 'Paid' ? '#15803D' : selectedBooking.paymentStatus === 'Partially Paid' ? '#92400E' : '#B91C1C'
                    }}>
                      {selectedBooking.paymentStatus}
                    </span>
                  </div>
                  <select
                    value={selectedBooking.paymentStatus}
                    onChange={(e) => {
                      const newPayStatus = e.target.value as Booking['paymentStatus'];
                      const updated = { ...selectedBooking, paymentStatus: newPayStatus };
                      if (newPayStatus === 'Paid') {
                        updated.financials.advancePaid = updated.financials.total;
                        updated.financials.balanceDue = 0;
                      } else if (newPayStatus === 'Unpaid') {
                        updated.financials.advancePaid = 0;
                        updated.financials.balanceDue = updated.financials.total;
                      }
                      const res = updateBooking(updated);
                      if (res.success) {
                        setSelectedBooking(updated);
                        addToast('Payment Status Updated', `Payment status set to ${newPayStatus}`, 'success');
                      } else {
                        alert(res.error || 'Failed to update payment status.');
                      }
                    }}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.82rem', fontWeight: 700, backgroundColor: '#FFFFFF', cursor: 'pointer' }}
                  >
                    <option value="Unpaid">🔴 Unpaid</option>
                    <option value="Partially Paid">🟡 Partially Paid</option>
                    <option value="Paid">🟢 Paid</option>
                    <option value="Refunded">↩️ Refunded</option>
                  </select>
                </div>
              </div>

              {/* Quick Status Action Buttons */}
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                {selectedBooking.status === 'Confirmed' && (
                  <button
                    onClick={() => {
                      const now = new Date();
                      const nowStr = now.toISOString().replace('T', ' ').substring(0, 16);
                      if (selectedBooking.serviceType === 'room') {
                        setRoomCheckInTime(nowStr);
                        setCiExtraBeds(selectedBooking.extraBeds || 0);
                        setCiExtraBedPrice(selectedBooking.extraBedPrice || 500);
                        setCiAdditionalCharges(selectedBooking.additionalCharges || []);
                        setIsRoomCheckInOpen(true);
                      } else {
                        setCheckInInTime(nowStr);
                        setChkInEbTime(nowStr);
                        setIsCheckInPromptOpen(true);
                      }
                    }}
                    style={{
                      flexGrow: 1,
                      padding: '12px',
                      backgroundColor: '#10B981',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: '8px',
                      fontWeight: 700,
                      fontSize: '0.85rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      boxShadow: '0 4px 6px rgba(16, 185, 129, 0.2)'
                    }}
                  >
                    🚀 Check-in Guest & Extras
                  </button>
                )}

                {selectedBooking.serviceType === 'room' && (selectedBooking.status === 'Confirmed' || selectedBooking.status === 'Checked-in') && (
                  <button
                    type="button"
                    onClick={() => {
                      setExtendOutDate(selectedBooking.checkOutDate);
                      setExtendNotes(selectedBooking.stayExtendedNotes || '');
                      setExtendSavedBooking(null);
                      setIsExtendStayOpen(true);
                    }}
                    style={{
                      padding: '12px 14px',
                      backgroundColor: '#FFFBEB',
                      color: '#B45309',
                      border: '1.5px solid #FDE68A',
                      borderRadius: '8px',
                      fontWeight: 800,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    ⏱️ Extend Stay
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsAckReceiptOpen(true)}
                  style={{
                    padding: '12px 14px',
                    backgroundColor: '#FFE8E2',
                    color: '#991B1B',
                    border: '1.5px solid #FCA5A5',
                    borderRadius: '8px',
                    fontWeight: 800,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  🧾 Acknowledge Receipt
                </button>

                {selectedBooking.status === 'Checked-in' && (
                  <button
                    onClick={() => {
                      const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 16);
                      setCheckoutTime(nowStr);
                      setCheckoutInTime(selectedBooking.actualCheckInTime || selectedBooking.checkInDate + ' 12:00');
                      setCheckoutDiscount(selectedBooking.financials.discount);
                      setCheckoutBillingType(selectedBooking.billingType || 'GST');
                      setChkEbInitialUnits(selectedBooking.ebInitialUnits || 0);
                      setChkEbFinalUnits(selectedBooking.ebFinalUnits || selectedBooking.ebInitialUnits || 0);
                      setChkEbRate(selectedBooking.ebRate || 15);
                      setCustSignature(selectedBooking.customerSignature || '');
                      
                      setChkRooms(selectedBooking.mahalCharges?.rooms || 0);
                      setChkGenerator(selectedBooking.mahalCharges?.generator || 0);
                      setChkDamages(selectedBooking.mahalCharges?.damages || selectedBooking.damageAmount || 0);
                      setChkOther(selectedBooking.mahalCharges?.other || 0);
                      
                      setChkOutEbPic(selectedBooking.ebMeterCheckOutPic || '');
                      setChkDamagePic(selectedBooking.damagePic || '');
                      setChkDamageReport(selectedBooking.damageReportText || '');
                      setIsCheckoutPromptOpen(true);
                    }}
                    style={{
                      flexGrow: 1,
                      padding: '12px',
                      backgroundColor: '#6366F1',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: '8px',
                      fontWeight: 700,
                      fontSize: '0.85rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      boxShadow: '0 4px 6px rgba(99, 102, 241, 0.2)'
                    }}
                  >
                    🔑 Check-out Guest & Bill (Capture Time)
                  </button>
                )}
              </div>

              {/* Customer Details Cards */}
              <div style={{ backgroundColor: '#FFFFFF', border: '1.5px solid #E2E8F0', borderRadius: '14px', padding: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '8px', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                  <h3 style={{ fontSize: '0.95rem', color: '#0F172A', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                    <User size={16} color="#2563EB" /> Customer Information
                  </h3>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <a
                      href={`tel:${selectedBooking.customerPhone}`}
                      style={{ padding: '4px 10px', borderRadius: '9999px', backgroundColor: '#EFF6FF', color: '#2563EB', fontSize: '0.72rem', fontWeight: 800, textDecoration: 'none', border: '1px solid #BFDBFE' }}
                    >
                      📞 Call
                    </a>
                    <a
                      href={`https://api.whatsapp.com/send?phone=${selectedBooking.customerPhone.replace(/[^0-9]/g, '').startsWith('91') ? selectedBooking.customerPhone.replace(/[^0-9]/g, '') : '91' + selectedBooking.customerPhone.replace(/[^0-9]/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ padding: '4px 10px', borderRadius: '9999px', backgroundColor: '#DCFCE7', color: '#15803D', fontSize: '0.72rem', fontWeight: 800, textDecoration: 'none', border: '1px solid #86EFAC' }}
                    >
                      💬 WhatsApp
                    </a>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: '10px', fontSize: '0.85rem' }}>
                  <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '10px 12px' }}>
                    <div style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: 700, textTransform: 'uppercase' }}>Guest Name</div>
                    <div style={{ color: '#0F172A', fontWeight: 800, marginTop: '2px' }}>{selectedBooking.customerName}</div>
                  </div>
                  <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '10px 12px' }}>
                    <div style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: 700, textTransform: 'uppercase' }}><Phone size={11} style={{ display: 'inline', marginRight: '4px' }} />Phone</div>
                    <div style={{ color: '#0F172A', fontWeight: 800, marginTop: '2px' }}>{selectedBooking.customerPhone}</div>
                  </div>
                  <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '10px 12px' }}>
                    <div style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: 700, textTransform: 'uppercase' }}><Mail size={11} style={{ display: 'inline', marginRight: '4px' }} />Email</div>
                    <div style={{ color: '#0F172A', fontWeight: 600, marginTop: '2px', wordBreak: 'break-word' }}>{selectedBooking.customerEmail || 'N/A'}</div>
                  </div>
                  <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '10px 12px' }}>
                    <div style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: 700, textTransform: 'uppercase' }}>ID Document</div>
                    <div style={{ color: '#0F172A', fontWeight: 700, marginTop: '2px' }}>
                      {selectedBooking.idReceivedPhysical ? '✓ Physical Hard Copy' : `${selectedBooking.idType} (${selectedBooking.idNumber})`}
                    </div>
                  </div>
                </div>
                {selectedBooking.customerAddress && (
                  <div style={{ marginTop: '10px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '10px 12px', fontSize: '0.84rem' }}>
                    <div style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: 700, textTransform: 'uppercase' }}><MapPin size={11} style={{ display: 'inline', marginRight: '4px' }} />Address</div>
                    <div style={{ color: '#334155', fontWeight: 600, marginTop: '2px' }}>{selectedBooking.customerAddress}</div>
                  </div>
                )}
              </div>

              {/* Service Booking Details Card */}
              <div style={{ backgroundColor: '#FFFFFF', border: '1.5px solid #E2E8F0', borderRadius: '14px', padding: '16px' }}>
                <h3 style={{ borderBottom: '1px solid #F1F5F9', paddingBottom: '8px', fontSize: '0.95rem', color: '#0F172A', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px', margin: '0 0 12px 0' }}>
                  <Calendar size={16} color="#2563EB" /> Room &amp; Booking Details
                </h3>
                
                {selectedBooking.serviceType === 'room' ? (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', gap: '10px', fontSize: '0.85rem' }}>
                    <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '10px 12px' }}>
                      <div style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: 700, textTransform: 'uppercase' }}>Check-in</div>
                      <div style={{ color: '#0F172A', fontWeight: 800, marginTop: '2px' }}>{selectedBooking.actualCheckInTime || selectedBooking.checkInDate}</div>
                    </div>
                    <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '10px 12px' }}>
                      <div style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: 700, textTransform: 'uppercase' }}>Check-out</div>
                      <div style={{ color: '#0F172A', fontWeight: 800, marginTop: '2px' }}>{selectedBooking.actualCheckOutTime || selectedBooking.checkOutDate}</div>
                    </div>
                    <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '10px 12px' }}>
                      <div style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: 700, textTransform: 'uppercase' }}>Rooms &amp; Guests</div>
                      <div style={{ color: '#0F172A', fontWeight: 800, marginTop: '2px' }}>{selectedBooking.roomCount || 1} Room(s) • {selectedBooking.guestCount} Guest(s)</div>
                    </div>
                    <div style={{ backgroundColor: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '10px', padding: '10px 12px' }}>
                      <div style={{ fontSize: '0.68rem', color: '#2563EB', fontWeight: 700, textTransform: 'uppercase' }}>Assigned Room No.</div>
                      <div style={{ color: '#1D4ED8', fontWeight: 850, marginTop: '2px' }}>
                        {selectedBooking.roomIds?.map(id => rooms.find(r => r.id === id)?.number || id.replace('room-', '')).join(', ') || 'Assigned on Arrival'}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', fontSize: '0.9rem' }}>
                    <div>
                      <span style={{ color: '#64748B', fontWeight: 500 }}>Event Date: </span>
                      <span style={{ color: '#0F172A', fontWeight: 600 }}>{selectedBooking.checkInDate}</span>
                    </div>
                    <div>
                      <span style={{ color: '#64748B', fontWeight: 500 }}>Event Type: </span>
                      <span style={{ color: '#0F172A', fontWeight: 600 }}>{selectedBooking.eventDetails?.eventType}</span>
                    </div>
                    <div>
                      <span style={{ color: '#64748B', fontWeight: 500 }}>Package: </span>
                      <span style={{ color: '#0F172A', fontWeight: 600 }}>{selectedBooking.packageName}</span>
                    </div>
                    <div>
                      <span style={{ color: '#64748B', fontWeight: 500 }}>Guests: </span>
                      <span style={{ color: '#0F172A' }}>{selectedBooking.guestCount} Guest(s)</span>
                    </div>
                    <div>
                      <span style={{ color: '#64748B', fontWeight: 500 }}>In-house Decor: </span>
                      <span style={{ color: '#0F172A' }}>{selectedBooking.eventDetails?.decorator ? 'Yes' : 'No'}</span>
                    </div>
                    <div>
                      <span style={{ color: '#64748B', fontWeight: 500 }}>In-house Catering: </span>
                      <span style={{ color: '#0F172A' }}>{selectedBooking.eventDetails?.catering ? 'Yes' : 'No'}</span>
                    </div>
                  </div>
                )}
                
                {selectedBooking.specialRequirements && (
                  <div style={{ marginTop: '10px', fontSize: '0.9rem', padding: '10px', backgroundColor: '#F8FAFC', borderRadius: '6px', borderLeft: '3px solid #C9A227' }}>
                    <div style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: 600, marginBottom: '2px' }}>SPECIAL REQUIREMENTS</div>
                    <div style={{ color: '#334155' }}>{selectedBooking.specialRequirements}</div>
                  </div>
                )}
              </div>

              {/* Timestamped Media Verification Gallery & Primary Identity */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #E2E8F0', paddingBottom: '6px', marginBottom: '12px' }}>
                  <h3 style={{ fontSize: '0.95rem', color: '#0F172A', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                    <Camera size={16} color="#C9A227" /> Media & Primary Identity Verification
                  </h3>
                  <button
                    onClick={() => primaryIdInputRef.current?.click()}
                    style={{
                      padding: '4px 10px',
                      backgroundColor: '#F1F5F9',
                      border: '1px solid #CBD5E1',
                      borderRadius: '6px',
                      fontSize: '0.75rem',
                      color: '#0F2942',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontWeight: 600
                    }}
                  >
                    <UploadCloud size={13} color="#C9A227" /> Upload Primary ID
                  </button>
                  <input
                    type="file"
                    ref={primaryIdInputRef}
                    accept="image/*"
                    onChange={handlePrimaryIdUpload}
                    style={{ display: 'none' }}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '14px' }}>
                  {selectedBooking.identityPic ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#16A34A', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <CheckCircle size={12} color="#16A34A" /> Primary Identity
                      </span>
                      <img src={selectedBooking.identityPic} alt="Identity" style={{ width: '100%', height: '95px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #CBD5E1' }} />
                    </div>
                  ) : (
                    <div
                      onClick={() => primaryIdInputRef.current?.click()}
                      style={{
                        height: '95px',
                        border: '1.5px dashed #CBD5E1',
                        borderRadius: '6px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                        backgroundColor: '#F8FAFC',
                        cursor: 'pointer',
                        padding: '8px',
                        textAlign: 'center'
                      }}
                    >
                      <UploadCloud size={20} color="#94A3B8" />
                      <span style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 600 }}>Attach Primary ID</span>
                    </div>
                  )}

                  {selectedBooking.membersPic && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748B' }}>Group / Members</span>
                      <img src={selectedBooking.membersPic} alt="Members" style={{ width: '100%', height: '95px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #CBD5E1' }} />
                    </div>
                  )}
                  {selectedBooking.ebInitialPic && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748B' }}>Initial EB ({selectedBooking.ebInitialUnits || 0} U)</span>
                      <img src={selectedBooking.ebInitialPic} alt="Initial EB" style={{ width: '100%', height: '95px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #CBD5E1' }} />
                    </div>
                  )}
                  {selectedBooking.ebMeterCheckOutPic && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748B' }}>Final EB ({selectedBooking.ebFinalUnits || 0} U)</span>
                      <img src={selectedBooking.ebMeterCheckOutPic} alt="Final EB" style={{ width: '100%', height: '95px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #CBD5E1' }} />
                    </div>
                  )}
                  {selectedBooking.damagePic && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#DC2626' }}>Damage Report Pic</span>
                      <img src={selectedBooking.damagePic} alt="Damage" style={{ width: '100%', height: '95px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #FCA5A5' }} />
                    </div>
                  )}
                  {selectedBooking.customerSignature && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#0F2942', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <PenTool size={12} color="#C9A227" /> Customer Sign
                      </span>
                      <img src={selectedBooking.customerSignature} alt="Customer Signature" style={{ width: '100%', height: '95px', objectFit: 'contain', borderRadius: '6px', border: '1px solid #CBD5E1', backgroundColor: '#F8FAFC' }} />
                    </div>
                  )}
                </div>
              </div>

              {/* Financial Summary */}
              <div>
                <h3 style={{ borderBottom: '1px solid #E2E8F0', paddingBottom: '6px', fontSize: '0.95rem', color: '#0F172A', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                  <IndianRupee size={16} color="#C9A227" /> Financial Summary & Invoice
                </h3>
                <div style={{ backgroundColor: '#F8FAFC', borderRadius: '8px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.9rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748B' }}>Billing Mode</span>
                    <span style={{ fontWeight: 700, color: selectedBooking.billingType === 'Normal' ? '#475569' : '#C9A227' }}>
                      {selectedBooking.billingType === 'Normal' ? 'Normal Bill (No Tax)' : 'GST Invoice'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748B' }}>Subtotal</span>
                    <span style={{ color: '#0F172A', fontWeight: 500 }}>₹{selectedBooking.financials.subtotal.toLocaleString()}</span>
                  </div>
                  
                  {/* Detailed additional charges for Mahal */}
                  {selectedBooking.serviceType === 'mahal' && selectedBooking.mahalCharges && (
                    <div style={{ fontSize: '0.8rem', color: '#475569', display: 'flex', flexDirection: 'column', gap: '4px', padding: '10px', borderLeft: '2px solid #CBD5E1', backgroundColor: '#FFFFFF', borderRadius: '4px', margin: '4px 0' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Hall Base Rental:</span>
                        <span>₹{(selectedBooking.financials.subtotal - (
                          (selectedBooking.mahalCharges.electricity || 0) +
                          (selectedBooking.mahalCharges.rooms || 0) +
                          (selectedBooking.mahalCharges.generator || 0) +
                          (selectedBooking.mahalCharges.damages || 0) +
                          (selectedBooking.mahalCharges.other || 0)
                        )).toLocaleString()}</span>
                      </div>
                      {(selectedBooking.mahalCharges.electricity || 0) > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>Electricity Bill:</span>
                          <span>+ ₹{(selectedBooking.mahalCharges.electricity || 0).toLocaleString()}</span>
                        </div>
                      )}
                      {(selectedBooking.mahalCharges.rooms || 0) > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>Additional Rooms:</span>
                          <span>+ ₹{(selectedBooking.mahalCharges.rooms || 0).toLocaleString()}</span>
                        </div>
                      )}
                      {(selectedBooking.mahalCharges.generator || 0) > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>Generator Fuel/Usage:</span>
                          <span>+ ₹{(selectedBooking.mahalCharges.generator || 0).toLocaleString()}</span>
                        </div>
                      )}
                      {(selectedBooking.mahalCharges.damages || 0) > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#DC2626' }}>
                          <span>Damages / Penalty:</span>
                          <span>+ ₹{(selectedBooking.mahalCharges.damages || 0).toLocaleString()}</span>
                        </div>
                      )}
                      {(selectedBooking.mahalCharges.other || 0) > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>Other Charges:</span>
                          <span>+ ₹{(selectedBooking.mahalCharges.other || 0).toLocaleString()}</span>
                        </div>
                      )}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748B' }}>Discount</span>
                    <span style={{ color: '#EF4444', fontWeight: 500 }}>- ₹{selectedBooking.financials.discount.toLocaleString()}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748B' }}>GST ({selectedBooking.billingType === 'Normal' ? '0%' : (selectedBooking.serviceType === 'room' ? '12%' : '18%')})</span>
                    <span style={{ color: '#0F172A', fontWeight: 500 }}>₹{selectedBooking.financials.tax.toLocaleString()}</span>
                  </div>
                  <div style={{ height: '1px', backgroundColor: '#E2E8F0', margin: '4px 0' }} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1rem', fontWeight: 700 }}>
                    <span style={{ color: '#0F172A' }}>Grand Total</span>
                    <span style={{ color: '#0F172A' }}>₹{selectedBooking.financials.total.toLocaleString()}</span>
                  </div>
                  {selectedBooking.financials.razorpayPaymentId && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginTop: '4px', padding: '6px', backgroundColor: '#F0FDF4', borderRadius: '4px', border: '1px dashed #22C55E' }}>
                      <span style={{ color: '#16A34A', fontWeight: 600 }}>Razorpay UPI:</span>
                      <span style={{ color: '#16A34A', fontFamily: 'monospace' }}>{selectedBooking.financials.razorpayPaymentId}</span>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.95rem' }}>
                    <span style={{ color: '#16A34A', fontWeight: 600 }}>Total Paid</span>
                    <span style={{ color: '#16A34A', fontWeight: 700 }}>₹{selectedBooking.financials.advancePaid.toLocaleString()}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.95rem', padding: '8px 10px', backgroundColor: '#FFFBEB', borderRadius: '6px', marginTop: '4px' }}>
                    <span style={{ color: '#B45309', fontWeight: 700 }}>Outstanding Balance</span>
                    <span style={{ color: '#B45309', fontWeight: 800 }}>₹{selectedBooking.financials.balanceDue.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              {/* Payments History log */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                  <h3 style={{ fontSize: '0.95rem', color: '#0F172A', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                    <CreditCard size={16} color="#C9A227" /> Transaction Logs
                  </h3>
                  {selectedBooking.financials.balanceDue > 0 && (
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setIsPaymentReqOpen(!isPaymentReqOpen);
                          if (!isPaymentReqOpen) setIsRecordPaymentOpen(false);
                        }}
                        style={{
                          padding: '5px 12px',
                          backgroundColor: '#0284C7',
                          border: 'none',
                          borderRadius: '6px',
                          color: '#FFFFFF',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '5px',
                          boxShadow: '0 2px 4px rgba(2, 132, 199, 0.2)'
                        }}
                      >
                        <Send size={12} /> {isPaymentReqOpen ? 'Close Req' : 'Initiate Payment Req'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsRecordPaymentOpen(!isRecordPaymentOpen);
                          if (!isRecordPaymentOpen) setIsPaymentReqOpen(false);
                        }}
                        style={{
                          padding: '5px 12px',
                          backgroundColor: '#C9A227',
                          border: 'none',
                          borderRadius: '6px',
                          color: '#FFFFFF',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                      >
                        {isRecordPaymentOpen ? 'Close Panel' : 'Record Payment'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Active Payment Request Notice */}
                {selectedBooking.paymentRequest && (
                  <div style={{ backgroundColor: '#F0F9FF', border: '1.5px solid #BAE6FD', borderRadius: '8px', padding: '12px 14px', marginBottom: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <div>
                      <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#0369A1', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        ⚡ ACTIVE PAYMENT REQUEST INITIATED
                      </div>
                      <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0F2942', marginTop: '2px' }}>
                        Requested: <span style={{ color: '#0284C7' }}>₹{selectedBooking.paymentRequest.amount.toLocaleString()}</span>
                        <span style={{ fontSize: '0.75rem', fontWeight: 500, color: '#64748B', marginLeft: '8px' }}>
                          ({selectedBooking.paymentRequest.note})
                        </span>
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '2px' }}>
                        Requested by <strong>{selectedBooking.paymentRequest.requestedBy}</strong> • {new Date(selectedBooking.paymentRequest.requestedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={handleShareWhatsAppRequest}
                        style={{
                          padding: '6px 12px',
                          backgroundColor: '#25D366',
                          color: '#FFFFFF',
                          border: 'none',
                          borderRadius: '6px',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '5px'
                        }}
                      >
                        <Share2 size={13} /> WhatsApp Link
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelPaymentRequest}
                        style={{
                          padding: '6px 10px',
                          backgroundColor: '#F1F5F9',
                          color: '#DC2626',
                          border: '1px solid #E2E8F0',
                          borderRadius: '6px',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                      >
                        Cancel Request
                      </button>
                    </div>
                  </div>
                )}

                {/* Initiate Payment Request Form Drawer */}
                {isPaymentReqOpen && (
                  <form onSubmit={handleInitiatePaymentRequest} style={{ backgroundColor: '#F0F9FF', border: '1.5px solid #0284C7', borderRadius: '8px', padding: '16px', marginBottom: '16px' }} className="animate-fade-in">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '6px' }}>
                      <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0369A1', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Send size={15} color="#0284C7" /> INITIATE PAYMENT REQUEST TO CUSTOMER
                      </div>
                      <span style={{ fontSize: '0.75rem', color: '#64748B' }}>
                        Customer: <strong>{selectedBooking.customerName}</strong> ({selectedBooking.customerPhone})
                      </span>
                    </div>

                    {/* Quick Amount Suggestion Chips */}
                    <div style={{ display: 'flex', gap: '6px', marginBottom: '12px', flexWrap: 'wrap' }}>
                      {selectedBooking.serviceType === 'mahal' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setReqAmount(30000)}
                            style={{ padding: '3px 8px', borderRadius: '4px', border: '1px solid #BAE6FD', backgroundColor: reqAmount === 30000 ? '#0284C7' : '#FFFFFF', color: reqAmount === 30000 ? '#FFFFFF' : '#0369A1', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                          >
                            ₹30,000 (Mahal Advance)
                          </button>
                          <button
                            type="button"
                            onClick={() => setReqAmount(selectedBooking.financials.balanceDue)}
                            style={{ padding: '3px 8px', borderRadius: '4px', border: '1px solid #BAE6FD', backgroundColor: reqAmount === selectedBooking.financials.balanceDue ? '#0284C7' : '#FFFFFF', color: reqAmount === selectedBooking.financials.balanceDue ? '#FFFFFF' : '#0369A1', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                          >
                            Full Balance (₹{selectedBooking.financials.balanceDue.toLocaleString()})
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => setReqAmount(Math.min(2000, selectedBooking.financials.balanceDue))}
                            style={{ padding: '3px 8px', borderRadius: '4px', border: '1px solid #BAE6FD', backgroundColor: reqAmount === Math.min(2000, selectedBooking.financials.balanceDue) ? '#0284C7' : '#FFFFFF', color: reqAmount === Math.min(2000, selectedBooking.financials.balanceDue) ? '#FFFFFF' : '#0369A1', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                          >
                            ₹2,000 (Room Deposit)
                          </button>
                          <button
                            type="button"
                            onClick={() => setReqAmount(selectedBooking.financials.balanceDue)}
                            style={{ padding: '3px 8px', borderRadius: '4px', border: '1px solid #BAE6FD', backgroundColor: reqAmount === selectedBooking.financials.balanceDue ? '#0284C7' : '#FFFFFF', color: reqAmount === selectedBooking.financials.balanceDue ? '#FFFFFF' : '#0369A1', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                          >
                            Full Due (₹{selectedBooking.financials.balanceDue.toLocaleString()})
                          </button>
                        </>
                      )}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 600, marginBottom: '4px' }}>REQUESTED AMOUNT (₹)</label>
                        <input
                          type="number"
                          required
                          min={1}
                          max={selectedBooking.financials.balanceDue}
                          value={reqAmount || ''}
                          onChange={(e) => setReqAmount(Number(e.target.value))}
                          style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }}
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 600, marginBottom: '4px' }}>UPI DESTINATION ACCOUNT</label>
                        <select
                          value={reqUpi}
                          onChange={(e) => setReqUpi(e.target.value)}
                          style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.85rem', backgroundColor: '#FFFFFF' }}
                        >
                          <option value="svresidencycgm@upi">svresidencycgm@upi (Residency Lodging)</option>
                          <option value="svmahal@upi">svmahal@upi (Mahal Banquet)</option>
                        </select>
                      </div>
                    </div>

                    <div style={{ marginBottom: '12px' }}>
                      <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 600, marginBottom: '4px' }}>PURPOSE / NOTE FOR CUSTOMER</label>
                      <input
                        type="text"
                        value={reqNote}
                        onChange={(e) => setReqNote(e.target.value)}
                        placeholder="e.g. Advance deposit for booking confirmation"
                        style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }}
                      />
                    </div>

                    <div style={{ display: 'flex', gap: '10px' }}>
                      <button
                        type="submit"
                        style={{
                          flex: 1,
                          padding: '10px',
                          backgroundColor: '#0284C7',
                          color: '#FFFFFF',
                          border: 'none',
                          borderRadius: '6px',
                          fontWeight: 700,
                          fontSize: '0.85rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px'
                        }}
                      >
                        <Send size={15} /> Save & Send Request
                      </button>
                      <button
                        type="button"
                        onClick={handleShareWhatsAppRequest}
                        style={{
                          padding: '10px 16px',
                          backgroundColor: '#25D366',
                          color: '#FFFFFF',
                          border: 'none',
                          borderRadius: '6px',
                          fontWeight: 700,
                          fontSize: '0.85rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}
                      >
                        <Share2 size={15} /> Send WhatsApp Direct
                      </button>
                    </div>
                  </form>
                )}

                {isRecordPaymentOpen && (
                  <form onSubmit={handleRecordPayment} style={{ backgroundColor: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '8px', padding: '16px', marginBottom: '16px' }} className="animate-fade-in">
                    <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#B45309', marginBottom: '12px' }}>RECORD NEW PAYMENT</div>
                    
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 600, marginBottom: '4px' }}>AMOUNT (₹)</label>
                        <input
                          type="number"
                          required
                          max={selectedBooking.financials.balanceDue}
                          value={payAmount}
                          onChange={(e) => setPayAmount(e.target.value)}
                          placeholder={`Max ${selectedBooking.financials.balanceDue}`}
                          style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }}
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 600, marginBottom: '4px' }}>METHOD</label>
                        <select
                          value={payMethod}
                          onChange={(e) => setPayMethod(e.target.value as any)}
                          style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.85rem', backgroundColor: '#FFFFFF' }}
                        >
                          <option value="UPI">UPI</option>
                          <option value="Cash">Cash</option>
                          <option value="Card">Card</option>
                          <option value="Bank Transfer">Bank Transfer</option>
                        </select>
                      </div>
                    </div>

                    <div style={{ marginBottom: '12px' }}>
                      <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 600, marginBottom: '4px' }}>REFERENCE NUMBER / TXN ID</label>
                      <input
                        type="text"
                        value={payRef}
                        onChange={(e) => setPayRef(e.target.value)}
                        placeholder="UPI Transaction ID or Cheque No."
                        style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }}
                      />
                    </div>

                    <div style={{ marginBottom: '12px' }}>
                      <label style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 600, marginBottom: '4px' }}>NOTES</label>
                      <input
                        type="text"
                        value={payNotes}
                        onChange={(e) => setPayNotes(e.target.value)}
                        style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }}
                      />
                    </div>

                    <button
                      type="submit"
                      style={{
                        width: '100%',
                        padding: '10px',
                        backgroundColor: '#16A34A',
                        color: '#FFFFFF',
                        border: 'none',
                        borderRadius: '4px',
                        fontWeight: 600,
                        fontSize: '0.85rem',
                        cursor: 'pointer'
                      }}
                    >
                      Submit Transaction
                    </button>
                  </form>
                )}

                {filteredPayments.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '16px', color: '#94A3B8', fontSize: '0.85rem', border: '1px dashed #CBD5E1', borderRadius: '6px' }}>
                    No payment logs recorded yet.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {filteredPayments.map(p => (
                      <div
                        key={p.id}
                        style={{
                          padding: '10px 12px',
                          border: '1px solid #E2E8F0',
                          borderRadius: '6px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontSize: '0.85rem'
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, color: '#334155' }}>
                            ₹{p.amount.toLocaleString()} ({p.method})
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
                            Ref: {p.referenceNumber} | Date: {p.date}
                          </div>
                          {p.notes && <div style={{ fontSize: '0.75rem', color: '#64748B', fontStyle: 'italic' }}>Note: {p.notes}</div>}
                        </div>
                        {currentUserRole === 'admin' && (
                          <button
                            onClick={() => deletePayment(p.id)}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#94A3B8',
                              cursor: 'pointer',
                              padding: '4px',
                              borderRadius: '4px'
                            }}
                            onMouseEnter={(e) => (e.currentTarget.style.color = '#DC2626')}
                            onMouseLeave={(e) => (e.currentTarget.style.color = '#94A3B8')}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Administrative Actions */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', borderTop: '1px solid #E2E8F0', paddingTop: '20px', marginTop: '10px' }}>
                <button
                  onClick={enterEditMode}
                  style={{
                    flexGrow: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    padding: '10px 14px',
                    backgroundColor: '#0F172A',
                    color: '#FFFFFF',
                    border: 'none',
                    borderRadius: '6px',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  <Edit size={14} /> Edit Info
                </button>
                <button
                  onClick={() => generateInvoicePdf(selectedBooking, filteredPayments)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    padding: '10px 14px',
                    backgroundColor: '#FFFFFF',
                    color: '#475569',
                    border: '1px solid #CBD5E1',
                    borderRadius: '6px',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  <Download size={14} /> Download PDF
                </button>
                <button
                  onClick={handleBrowserPrint}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    padding: '10px 14px',
                    backgroundColor: '#FFFFFF',
                    color: '#475569',
                    border: '1px solid #CBD5E1',
                    borderRadius: '6px',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  <Printer size={14} /> Print
                </button>
                <button
                  onClick={() => {
                    const link = selectedBooking.status === 'Inquiry'
                      ? getWhatsAppEstimateLink()
                      : (selectedBooking.financials.balanceDue > 0 ? getWhatsAppReminderLink() : getWhatsAppInvoiceLink());
                    window.open(link, '_blank');
                  }}
                  title="Share details via WhatsApp"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    padding: '10px 14px',
                    backgroundColor: '#25D366',
                    color: '#FFFFFF',
                    border: 'none',
                    borderRadius: '6px',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  <Phone size={14} /> WhatsApp
                </button>

                {selectedBooking.status !== 'Cancelled' && (
                  <button
                    onClick={() => {
                      if (window.confirm('Are you sure you want to cancel this booking? This will release availability.')) {
                        cancelBooking(selectedBooking.id);
                        onClose();
                      }
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      padding: '10px 14px',
                      backgroundColor: '#FEF2F2',
                      color: '#DC2626',
                      border: '1px solid #FCA5A5',
                      borderRadius: '6px',
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    <Ban size={14} /> Cancel Booking
                  </button>
                )}

                {currentUserRole === 'admin' && (
                  <button
                    onClick={() => {
                      if (window.confirm('WARNING: Permanently delete this booking and all associated payments? This action is irreversible.')) {
                        deleteBooking(selectedBooking.id);
                        onClose();
                      }
                    }}
                    style={{
                      padding: '10px 14px',
                      backgroundColor: '#DC2626',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: '6px',
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>

            </div>
          )}
        </div>
      </div>
      
      {/* Hidden layout ONLY visible to print stylesheet */}
      <div className="print-only" style={{ display: 'none', position: 'absolute', top: 0, left: 0, width: '100%', padding: '20px', fontFamily: 'sans-serif' }}>
        <div style={{ textAlign: 'center', borderBottom: '2px solid #000', paddingBottom: '10px', marginBottom: '20px' }}>
          <h2>SV MAHAL & SV RESIDENCY</h2>
          <p>No.859/B, SV Thirumana mahal opposite, Bangalore Main Road, Chengam | Ph: 9500821550, 9043780215 | GSTIN: 33GTSPD9038L1Z1</p>
        </div>
        
        <table style={{ width: '100%', marginBottom: '20px' }}>
          <tbody>
            <tr>
              <td>
                <strong>Billed To:</strong><br />
                {selectedBooking.customerName}<br />
                {selectedBooking.customerPhone}<br />
                {selectedBooking.customerAddress}
              </td>
              <td style={{ textAlign: 'right', verticalAlign: 'top' }}>
                <strong>Invoice:</strong> {invoiceNumber}<br />
                <strong>Booking ID:</strong> {selectedBooking.id}<br />
                <strong>Date:</strong> {new Date(selectedBooking.createdAt).toLocaleDateString()}
              </td>
            </tr>
          </tbody>
        </table>
        
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '20px' }}>
          <thead>
            <tr style={{ backgroundColor: '#f0f0f0', borderBottom: '1px solid #000' }}>
              <th style={{ textAlign: 'left', padding: '8px' }}>Description</th>
              <th style={{ textAlign: 'center', padding: '8px' }}>HSN/SAC</th>
              <th style={{ textAlign: 'center', padding: '8px' }}>GST Rate</th>
              <th style={{ textAlign: 'right', padding: '8px' }}>Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ padding: '8px' }}>
                {selectedBooking.serviceType === 'room' ? (
                  <>
                    <strong>{(selectedBooking.roomIds && selectedBooking.roomIds.length > 0) ? selectedBooking.roomIds.map(id => `ROOM ${id.replace('room-', '').toUpperCase()}`).join(', ') : 'ROOM STAY'}</strong>
                    <br />
                    Stay: {selectedBooking.actualCheckInTime || selectedBooking.checkInDate} to {selectedBooking.actualCheckOutTime || selectedBooking.checkOutDate}
                  </>
                ) : (
                  <>
                    <strong>SV MAHAL BANQUET HALL ({selectedBooking.packageName || 'STANDARD'} PACKAGE)</strong>
                    <br />
                    Event Date: {selectedBooking.checkInDate}
                  </>
                )}
              </td>
              <td style={{ textAlign: 'center', padding: '8px' }}>
                {selectedBooking.serviceType === 'room' ? '996311' : '996312'}
              </td>
              <td style={{ textAlign: 'center', padding: '8px' }}>
                {selectedBooking.billingType === 'Normal' ? '0%' : (selectedBooking.serviceType === 'room' ? '5%' : '18%')}
              </td>
              <td style={{ padding: '8px', textAlign: 'right' }}>
                ₹{(selectedBooking.financials.baseAmount ?? selectedBooking.financials.subtotal).toLocaleString()}
              </td>
            </tr>
            <tr style={{ borderTop: '1px solid #000' }}>
              <td colSpan={2}></td>
              <td style={{ padding: '8px', textAlign: 'right' }}><strong>Subtotal:</strong></td>
              <td style={{ padding: '8px', textAlign: 'right' }}>₹{selectedBooking.financials.subtotal.toLocaleString()}</td>
            </tr>
            {selectedBooking.financials.discount > 0 && (
              <tr>
                <td colSpan={2}></td>
                <td style={{ padding: '8px', textAlign: 'right' }}><strong>Discount:</strong></td>
                <td style={{ padding: '8px', textAlign: 'right' }}>- ₹{selectedBooking.financials.discount.toLocaleString()}</td>
              </tr>
            )}
            {selectedBooking.billingType === 'GST' ? (
              <>
                <tr>
                  <td colSpan={2}></td>
                  <td style={{ padding: '8px', textAlign: 'right' }}><strong>CGST ({selectedBooking.serviceType === 'room' ? '2.5%' : '9%'}):</strong></td>
                  <td style={{ padding: '8px', textAlign: 'right' }}>₹{(selectedBooking.financials.cgst ?? 0).toLocaleString()}</td>
                </tr>
                <tr>
                  <td colSpan={2}></td>
                  <td style={{ padding: '8px', textAlign: 'right' }}><strong>SGST ({selectedBooking.serviceType === 'room' ? '2.5%' : '9%'}):</strong></td>
                  <td style={{ padding: '8px', textAlign: 'right' }}>₹{(selectedBooking.financials.sgst ?? 0).toLocaleString()}</td>
                </tr>
                {selectedBooking.financials.roundOff !== 0 && (
                  <tr>
                    <td colSpan={2}></td>
                    <td style={{ padding: '8px', textAlign: 'right' }}><strong>Round Off:</strong></td>
                    <td style={{ padding: '8px', textAlign: 'right' }}>₹{(selectedBooking.financials.roundOff ?? 0).toLocaleString()}</td>
                  </tr>
                )}
              </>
            ) : (
              <tr>
                <td colSpan={2}></td>
                <td style={{ padding: '8px', textAlign: 'right' }}><strong>GST (0%):</strong></td>
                <td style={{ padding: '8px', textAlign: 'right' }}>₹0</td>
              </tr>
            )}
            <tr style={{ backgroundColor: '#f0f0f0', borderTop: '1px solid #000' }}>
              <td colSpan={2}></td>
              <td style={{ padding: '8px', textAlign: 'right' }}><strong>Grand Total:</strong></td>
              <td style={{ padding: '8px', textAlign: 'right', fontSize: '1.2rem' }}><strong>₹{selectedBooking.financials.total.toLocaleString()}</strong></td>
            </tr>
            {selectedBooking.financials.razorpayPaymentId && (
              <tr>
                <td colSpan={2}></td>
                <td style={{ padding: '8px', textAlign: 'right', color: '#16A34A' }}><strong>Razorpay UPI Ref:</strong></td>
                <td style={{ padding: '8px', textAlign: 'right', color: '#16A34A', fontFamily: 'monospace' }}>{selectedBooking.financials.razorpayPaymentId}</td>
              </tr>
            )}
            <tr>
              <td colSpan={2}></td>
              <td style={{ padding: '8px', textAlign: 'right' }}><strong>Paid to Date:</strong></td>
              <td style={{ padding: '8px', textAlign: 'right', color: 'green' }}><strong>₹{selectedBooking.financials.advancePaid.toLocaleString()}</strong></td>
            </tr>
            <tr style={{ borderTop: '2px double #000' }}>
              <td colSpan={2}></td>
              <td style={{ padding: '8px', textAlign: 'right' }}><strong>Balance Due:</strong></td>
              <td style={{ padding: '8px', textAlign: 'right', color: 'red' }}><strong>₹{selectedBooking.financials.balanceDue.toLocaleString()}</strong></td>
            </tr>
          </tbody>
        </table>
        
        <div style={{ marginTop: '50px', textAlign: 'center', fontSize: '0.9rem', fontStyle: 'italic' }}>
          Thank you for choosing SV.MAHAL & SV.RESIDENCY.
        </div>
      </div>

      {/* Check-in finalization prompt for SV Mahal */}
      {isCheckInPromptOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.7)',
            backdropFilter: 'blur(4px)',
            zIndex: 1200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
        >
          <div
            className="animate-scale-in"
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '16px',
              padding: '24px',
              width: '100%',
              maxWidth: '500px',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.15)',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              color: '#0F172A'
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: '1.2rem', color: '#0F172A', fontWeight: 800 }}>
                SV Mahal Event Check-in
              </h3>
              <p style={{ margin: '4px 0 0 0', fontSize: '0.8rem', color: '#64748B' }}>
                Capture official check-in time and upload initial EB Meter photo to start electricity logging.
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.725rem', color: '#475569', fontWeight: 700, marginBottom: '4px' }}>
                  ACTUAL CHECK-IN TIME
                </label>
                <input
                  type="text"
                  value={checkInInTime}
                  onChange={(e) => setCheckInInTime(e.target.value)}
                  style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1', outline: 'none', fontSize: '0.85rem' }}
                />
              </div>

              <div style={{ backgroundColor: '#FFFBEB', border: '1px solid #FDE68A', padding: '12px', borderRadius: '8px' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', color: '#92400E', fontWeight: 700, marginBottom: '6px' }}>
                  MANDATORY: INITIAL EB METER READING PHOTO
                </label>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => handleFileChange(e, setChkInEbPic, setChkInEbTime)}
                  style={{ fontSize: '0.8rem', width: '100%', marginBottom: '8px' }}
                />
                {chkInEbPic && (
                  <div>
                    <img src={chkInEbPic} alt="EB Initial" style={{ width: '100px', height: '75px', objectFit: 'contain', border: '1px solid #CBD5E1', borderRadius: '4px', display: 'block' }} />
                    <span style={{ fontSize: '0.7rem', color: '#64748B', marginTop: '2px', display: 'block' }}>Captured: {chkInEbTime}</span>
                  </div>
                )}
                
                <div style={{ marginTop: '10px' }}>
                  <label style={{ display: 'block', fontSize: '0.725rem', color: '#92400E', fontWeight: 700, marginBottom: '4px' }}>
                    INITIAL EB METER READING (kWh UNITS) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="Enter starting meter units (e.g. 14250)"
                    value={chkEbInitialUnits || ''}
                    onChange={(e) => setChkEbInitialUnits(Number(e.target.value))}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid #FDE68A', fontSize: '0.85rem', fontWeight: 700, outline: 'none' }}
                  />
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
              <button
                onClick={handleProceedCheckIn}
                style={{ flexGrow: 1, padding: '12px', backgroundColor: '#10B981', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer' }}
              >
                Confirm Check-in
              </button>
              <button
                onClick={() => setIsCheckInPromptOpen(false)}
                style={{ padding: '12px 20px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', color: '#475569', borderRadius: '8px', fontWeight: 600, fontSize: '0.9rem', cursor: 'pointer' }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Checkout finalization prompt */}
      {isCheckoutPromptOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.7)',
            backdropFilter: 'blur(4px)',
            zIndex: 1200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
        >
          <div
            className="animate-scale-in"
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '16px',
              padding: '24px',
              width: '100%',
              maxWidth: '500px',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.15)',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              color: '#0F172A'
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: '1.2rem', color: '#0F172A', fontWeight: 800 }}>
                Guest Checkout & Invoice Desk
              </h3>
              <p style={{ margin: '4px 0 0 0', fontSize: '0.8rem', color: '#64748B' }}>
                Auto-captured checkout timestamp. Customize particulars before checking out.
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '55vh', overflowY: 'auto', paddingRight: '4px' }}>
              
              {/* Check-in editable */}
              <div>
                <label style={{ display: 'block', fontSize: '0.725rem', color: '#475569', fontWeight: 700, marginBottom: '4px' }}>ACTUAL CHECK-IN TIME</label>
                <input
                  type="text"
                  value={checkoutInTime}
                  onChange={(e) => setCheckoutInTime(e.target.value)}
                  style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1', outline: 'none', fontSize: '0.85rem' }}
                />
              </div>

              {/* Check-out editable */}
              <div>
                <label style={{ display: 'block', fontSize: '0.725rem', color: '#475569', fontWeight: 700, marginBottom: '4px' }}>ACTUAL CHECK-OUT TIME</label>
                <input
                  type="text"
                  value={checkoutTime}
                  onChange={(e) => setCheckoutTime(e.target.value)}
                  style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1', outline: 'none', fontSize: '0.85rem' }}
                />
              </div>

              {/* Billing type radio */}
              <div>
                <label style={{ display: 'block', fontSize: '0.725rem', color: '#475569', fontWeight: 700, marginBottom: '4px' }}>BILLING METHOD</label>
                <div style={{ display: 'flex', gap: '16px', marginTop: '6px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="chkBillType"
                      value="GST"
                      checked={checkoutBillingType === 'GST'}
                      onChange={() => setCheckoutBillingType('GST')}
                    />
                    <span>GST Bill (Taxed)</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="chkBillType"
                      value="Normal"
                      checked={checkoutBillingType === 'Normal'}
                      onChange={() => setCheckoutBillingType('Normal')}
                    />
                    <span>Normal Bill (0% Tax)</span>
                  </label>
                </div>
              </div>

              {/* Discount */}
              <div>
                <label style={{ display: 'block', fontSize: '0.725rem', color: '#475569', fontWeight: 700, marginBottom: '4px' }}>DISCOUNT GIVEN (₹)</label>
                <input
                  type="number"
                  value={checkoutDiscount}
                  onChange={(e) => setCheckoutDiscount(Number(e.target.value))}
                  style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1', outline: 'none', fontSize: '0.85rem' }}
                />
              </div>

              {/* Mahal Charges if applicable */}
              {selectedBooking.serviceType === 'mahal' && (
                <div style={{ border: '1px dashed #CBD5E1', padding: '12px', borderRadius: '8px', backgroundColor: '#F8FAFC', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <span style={{ fontSize: '0.75rem', color: '#0F172A', fontWeight: 700 }}>MAHAL ADDITIONAL PARTICULARS</span>
                  
                  <div style={{ borderTop: '1px dashed #CBD5E1', paddingTop: '10px', marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <span style={{ fontSize: '0.75rem', color: '#0F172A', fontWeight: 700 }}>EB METER CALCULATION</span>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                      <div>
                        <label style={{ fontSize: '0.7rem', color: '#64748B', display: 'block', marginBottom: '2px' }}>Initial Units</label>
                        <input type="number" value={chkEbInitialUnits} onChange={(e) => setChkEbInitialUnits(Number(e.target.value))} style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }} />
                      </div>
                      <div>
                        <label style={{ fontSize: '0.7rem', color: '#64748B', display: 'block', marginBottom: '2px' }}>Final Units</label>
                        <input type="number" value={chkEbFinalUnits} onChange={(e) => setChkEbFinalUnits(Number(e.target.value))} style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }} />
                      </div>
                      <div>
                        <label style={{ fontSize: '0.7rem', color: '#64748B', display: 'block', marginBottom: '2px' }}>Rate/Unit (₹)</label>
                        <input type="number" value={chkEbRate} onChange={(e) => setChkEbRate(Number(e.target.value))} style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }} />
                      </div>
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#16A34A', fontWeight: 800 }}>
                      Calculated Electricity Charge: ₹{chkElectricity}
                    </div>
                  </div>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '10px' }}>
                    <div>
                      <label style={{ fontSize: '0.7rem', color: '#64748B', display: 'block', marginBottom: '2px' }}>Mahal Rooms (₹)</label>
                      <input type="number" value={chkRooms} onChange={(e) => setChkRooms(Number(e.target.value))} style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }} />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                    <div>
                      <label style={{ fontSize: '0.7rem', color: '#64748B', display: 'block', marginBottom: '2px' }}>Gen (₹)</label>
                      <input type="number" value={chkGenerator} onChange={(e) => setChkGenerator(Number(e.target.value))} style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }} />
                    </div>
                    <div>
                      <label style={{ fontSize: '0.7rem', color: '#64748B', display: 'block', marginBottom: '2px' }}>Damage (₹)</label>
                      <input type="number" value={chkDamages} onChange={(e) => setChkDamages(Number(e.target.value))} style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.8rem', color: '#DC2626' }} />
                    </div>
                    <div>
                      <label style={{ fontSize: '0.7rem', color: '#64748B', display: 'block', marginBottom: '2px' }}>Other (₹)</label>
                      <input type="number" value={chkOther} onChange={(e) => setChkOther(Number(e.target.value))} style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }} />
                    </div>
                  </div>

                  <div style={{ marginTop: '8px', borderTop: '1px dashed #CBD5E1', paddingTop: '10px' }}>
                    <label style={{ display: 'block', fontSize: '0.725rem', color: '#475569', fontWeight: 700, marginBottom: '6px' }}>
                      FINAL EB METER PICTURE (MANDATORY FOR MAHAL)
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => handleFileChange(e, setChkOutEbPic, setChkOutEbTime)}
                      style={{ fontSize: '0.8rem', width: '100%', marginBottom: '8px' }}
                    />
                    {chkOutEbPic && (
                      <img src={chkOutEbPic} alt="EB Final" style={{ width: '80px', height: '60px', objectFit: 'contain', border: '1px solid #CBD5E1', borderRadius: '4px', display: 'block', marginBottom: '8px' }} />
                    )}
                  </div>

                  <div style={{ marginTop: '8px', borderTop: '1px dashed #CBD5E1', paddingTop: '10px' }}>
                    <label style={{ display: 'block', fontSize: '0.725rem', color: '#475569', fontWeight: 700, marginBottom: '6px' }}>
                      OPTIONAL DAMAGE PICTURE & REPORT
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => handleFileChange(e, setChkDamagePic, setChkDamagePicTime)}
                      style={{ fontSize: '0.8rem', width: '100%', marginBottom: '8px' }}
                    />
                    {chkDamagePic && (
                      <img src={chkDamagePic} alt="Damage Picture" style={{ width: '80px', height: '60px', objectFit: 'contain', border: '1px solid #CBD5E1', borderRadius: '4px', display: 'block', marginBottom: '8px' }} />
                    )}
                    <textarea
                      placeholder="Describe damage details if any..."
                      value={chkDamageReport}
                      onChange={(e) => setChkDamageReport(e.target.value)}
                      rows={2}
                      style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.8rem', outline: 'none', resize: 'vertical' }}
                    />
                  </div>
                </div>
              )}

              {/* Live Final Settlement & Payment Decision */}
              <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '14px', marginTop: '6px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#0F2942', letterSpacing: '0.05em' }}>
                    FINAL PAY & SETTLEMENT SUMMARY
                  </span>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, padding: '2px 8px', borderRadius: '12px', backgroundColor: (liveCheckoutFinancials?.balanceDue || 0) > 0 ? '#FEF2F2' : '#F0FDF4', color: (liveCheckoutFinancials?.balanceDue || 0) > 0 ? '#DC2626' : '#16A34A' }}>
                    {(liveCheckoutFinancials?.balanceDue || 0) > 0 ? 'Balance Pending' : 'Fully Cleared'}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '0.8rem', color: '#475569', borderBottom: '1px dashed #CBD5E1', paddingBottom: '8px', marginBottom: '8px' }}>
                  <div>Gross Subtotal: <strong style={{ color: '#0F172A' }}>₹{liveCheckoutFinancials?.subtotal.toLocaleString()}</strong></div>
                  <div>Tax Amount: <strong style={{ color: '#0F172A' }}>₹{liveCheckoutFinancials?.tax.toLocaleString()}</strong></div>
                  <div>Total Payable: <strong style={{ color: '#0F172A' }}>₹{liveCheckoutFinancials?.total.toLocaleString()}</strong></div>
                  <div>Advance Paid: <strong style={{ color: '#16A34A' }}>- ₹{liveCheckoutFinancials?.advancePaid.toLocaleString()}</strong></div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', backgroundColor: '#FEF9C3', borderRadius: '8px', border: '1.5px solid #FDE047' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#854D0E' }}>FINAL PAY TO SETTLE:</span>
                  <span style={{ fontSize: '1.25rem', fontWeight: 900, color: '#854D0E' }}>₹{(liveCheckoutFinancials?.balanceDue || 0).toLocaleString()}</span>
                </div>

                {(liveCheckoutFinancials?.balanceDue || 0) > 0 && (
                  <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px dashed #CBD5E1' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', fontWeight: 700, color: '#0F172A', cursor: 'pointer', marginBottom: '8px' }}>
                      <input
                        type="checkbox"
                        checked={settleFinalPayNow}
                        onChange={(e) => setSettleFinalPayNow(e.target.checked)}
                        style={{ accentColor: '#16A34A' }}
                      />
                      <span>Collect & Settle Final Payment Now (₹{(liveCheckoutFinancials?.balanceDue || 0).toLocaleString()})</span>
                    </label>

                    {settleFinalPayNow && (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', padding: '8px', backgroundColor: '#FFFFFF', borderRadius: '6px', border: '1px solid #CBD5E1' }}>
                        <div>
                          <label style={{ fontSize: '0.7rem', color: '#64748B', display: 'block', marginBottom: '2px', fontWeight: 600 }}>Payment Method</label>
                          <select
                            value={finalPayMethod}
                            onChange={(e) => setFinalPayMethod(e.target.value as any)}
                            style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }}
                          >
                            <option value="Cash">Cash (Counter)</option>
                            <option value="UPI">UPI / QR Code</option>
                            <option value="Card">Credit / Debit Card</option>
                            <option value="Bank Transfer">Bank Transfer / NEFT</option>
                          </select>
                        </div>
                        <div>
                          <label style={{ fontSize: '0.7rem', color: '#64748B', display: 'block', marginBottom: '2px', fontWeight: 600 }}>Ref / Receipt #</label>
                          <input
                            type="text"
                            placeholder="e.g. Cash Memo / UPI Ref"
                            value={finalPayRef}
                            onChange={(e) => setFinalPayRef(e.target.value)}
                            style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Customer Digital Signature Pad */}
              <div style={{ backgroundColor: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '10px', padding: '14px', marginTop: '6px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <PenTool size={15} color="#C9A227" />
                    <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#0F2942' }}>
                      CUSTOMER ACKNOWLEDGMENT & SIGNATURE
                    </span>
                  </div>
                  {custSignature && (
                    <button
                      type="button"
                      onClick={clearCustSignature}
                      style={{ fontSize: '0.7rem', color: '#DC2626', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}
                    >
                      Clear & Redraw
                    </button>
                  )}
                </div>
                <div style={{ fontSize: '0.7rem', color: '#64748B', marginBottom: '8px' }}>
                  Customer signs below acknowledging EB meter readings, facility inspection, and final bill settlement.
                </div>

                <div style={{ border: '1.5px dashed #94A3B8', borderRadius: '6px', backgroundColor: '#F8FAFC', position: 'relative', overflow: 'hidden', touchAction: 'none' }}>
                  <canvas
                    ref={sigCanvasRef}
                    width={480}
                    height={110}
                    onMouseDown={startSigDrawing}
                    onMouseMove={drawSig}
                    onMouseUp={stopSigDrawing}
                    onMouseLeave={stopSigDrawing}
                    onTouchStart={startSigDrawing}
                    onTouchMove={drawSig}
                    onTouchEnd={stopSigDrawing}
                    style={{ width: '100%', height: '110px', display: 'block', cursor: 'crosshair' }}
                  />
                  {!custSignature && (
                    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none', color: '#94A3B8', fontSize: '0.75rem', fontStyle: 'italic' }}>
                      ✍️ Sign here with finger, stylus, or mouse (Sign on Screen)
                    </div>
                  )}
                </div>

                {custSignature && (
                  <div style={{ marginTop: '6px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.72rem', color: '#16A34A', fontWeight: 600 }}>
                    <CheckCircle size={13} color="#16A34A" /> Signature Recorded Digitally (Will appear on Page 2 Annexure A)
                  </div>
                )}
              </div>

            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '8px' }}>
              <button
                type="button"
                onClick={handleProceedCheckout}
                disabled={selectedBooking.serviceType === 'mahal' && !chkOutEbPic}
                style={{
                  flex: 1,
                  minWidth: '150px',
                  padding: '12px',
                  backgroundColor: (selectedBooking.serviceType === 'mahal' && !chkOutEbPic) ? '#94A3B8' : '#2563EB',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '8px',
                  fontWeight: 800,
                  fontSize: '0.88rem',
                  cursor: (selectedBooking.serviceType === 'mahal' && !chkOutEbPic) ? 'not-allowed' : 'pointer'
                }}
              >
                {selectedBooking.serviceType === 'mahal' && !chkOutEbPic ? '⚠️ Capture EB Pic to Save' : '💾 Save Checkout'}
              </button>
              <button
                type="button"
                onClick={handleProceedCheckout}
                disabled={selectedBooking.serviceType === 'mahal' && !chkOutEbPic}
                style={{
                  flex: 1,
                  minWidth: '170px',
                  padding: '12px',
                  backgroundColor: (selectedBooking.serviceType === 'mahal' && !chkOutEbPic) ? '#94A3B8' : '#16A34A',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '8px',
                  fontWeight: 800,
                  fontSize: '0.88rem',
                  cursor: (selectedBooking.serviceType === 'mahal' && !chkOutEbPic) ? 'not-allowed' : 'pointer'
                }}
              >
                🖨️ Save &amp; Print Bill
              </button>
              <button
                type="button"
                onClick={() => setIsCheckoutPromptOpen(false)}
                style={{ padding: '12px 18px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', color: '#475569', borderRadius: '8px', fontWeight: 700, fontSize: '0.88rem', cursor: 'pointer' }}
              >
                Cancel
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Print Copy Selector Modal */}
      {isPrintSelectorOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 99999,
            padding: '20px'
          }}
          onClick={() => setIsPrintSelectorOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '16px',
              maxWidth: '480px',
              width: '100%',
              padding: '24px',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.25)',
              border: '1px solid #E2E8F0',
              animation: 'fadeIn 0.2s ease-out'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '42px', height: '42px', borderRadius: '50%', backgroundColor: '#FEF3C7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Printer size={22} color="#D97706" />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#0F172A' }}>
                    Print Tax Invoice
                  </h3>
                  <span style={{ fontSize: '0.75rem', color: '#64748B' }}>
                    A4 Official Bill with SV Logo, GSTIN & Terms
                  </span>
                </div>
              </div>
              <button
                onClick={() => setIsPrintSelectorOpen(false)}
                style={{ background: 'none', border: 'none', color: '#94A3B8', cursor: 'pointer', padding: '4px' }}
              >
                <X size={20} />
              </button>
            </div>

            <p style={{ fontSize: '0.85rem', color: '#475569', margin: '0 0 16px 0', lineHeight: 1.4 }}>
              Choose invoice format to print for Booking <strong>{selectedBooking.id}</strong> ({selectedBooking.customerName}):
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button
                onClick={() => {
                  printInvoice(selectedBooking, 'customer');
                  setIsPrintSelectorOpen(false);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '14px 16px',
                  backgroundColor: '#F8FAFC',
                  border: '1px solid #CBD5E1',
                  borderRadius: '10px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#EFF6FF';
                  e.currentTarget.style.borderColor = '#3B82F6';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#F8FAFC';
                  e.currentTarget.style.borderColor = '#CBD5E1';
                }}
              >
                <div>
                  <div style={{ fontWeight: 800, color: '#0F2942', fontSize: '0.92rem' }}>
                    👤 Customer Copy
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '2px' }}>
                    Guest tax invoice with stay tariff, payment receipt & GST breakdown
                  </div>
                </div>
                <Printer size={18} color="#0F2942" />
              </button>

              <button
                onClick={() => {
                  printInvoice(selectedBooking, 'admin');
                  setIsPrintSelectorOpen(false);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '14px 16px',
                  backgroundColor: '#F8FAFC',
                  border: '1px solid #CBD5E1',
                  borderRadius: '10px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#EFF6FF';
                  e.currentTarget.style.borderColor = '#3B82F6';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#F8FAFC';
                  e.currentTarget.style.borderColor = '#CBD5E1';
                }}
              >
                <div>
                  <div style={{ fontWeight: 800, color: '#0F2942', fontSize: '0.92rem' }}>
                    🏢 Administration Copy
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '2px' }}>
                    Internal accounts filing copy with official seal & ledger tracking
                  </div>
                </div>
                <Printer size={18} color="#0F2942" />
              </button>

              <button
                onClick={() => {
                  printInvoice(selectedBooking, 'both');
                  setIsPrintSelectorOpen(false);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '14px 16px',
                  backgroundColor: '#0F2942',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '10px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'opacity 0.2s'
                }}
                onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.9')}
                onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
              >
                <div>
                  <div style={{ fontWeight: 800, color: '#FFFFFF', fontSize: '0.92rem' }}>
                    📑 Print Complete Set (Both Copies)
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#CBD5E1', marginTop: '2px' }}>
                    Dual-page set (Page 1: Customer Copy, Page 2: Office Copy)
                  </div>
                </div>
                <Printer size={18} color="#DFB943" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Room Check-in & Extra Beds / Additional Requirements Modal */}
      {isRoomCheckInOpen && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.72)',
          backdropFilter: 'blur(4px)',
          zIndex: 1250,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px'
        }}>
          <div className="animate-scale-in" style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            padding: '24px',
            width: '100%',
            maxWidth: '520px',
            maxHeight: '88vh',
            overflowY: 'auto',
            boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
            color: '#0F172A'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>Room Check-in & Extras</h3>
                <p style={{ margin: '2px 0 0 0', fontSize: '0.78rem', color: '#64748B' }}>
                  Add extra beds or additional requirements to update the bill automatically.
                </p>
              </div>
              <button type="button" onClick={() => setIsRoomCheckInOpen(false)} style={{ border: 'none', background: '#F1F5F9', borderRadius: '8px', padding: '6px 10px', cursor: 'pointer', fontWeight: 800 }}>✕</button>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>ACTUAL CHECK-IN TIME</label>
              <input type="text" value={roomCheckInTime} onChange={e => setRoomCheckInTime(e.target.value)} style={{ width: '100%', padding: '9px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>EXTRA BEDS</label>
                <ExtraBedStepper value={ciExtraBeds} onChange={setCiExtraBeds} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>PRICE PER BED (₹)</label>
                <input type="number" min={0} value={ciExtraBedPrice} onChange={e => setCiExtraBedPrice(Math.max(0, Number(e.target.value)))} style={{ width: '100%', padding: '9px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }} />
              </div>
            </div>

            <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '12px' }}>
              <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, color: '#0F2942', marginBottom: '8px' }}>
                ADDITIONAL REQUIREMENTS (ADDS TO BILL)
              </label>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <input type="text" placeholder="Item (e.g. Heater, Early Check-in)" value={ciNewLabel} onChange={e => setCiNewLabel(e.target.value)} style={{ flex: 2, minWidth: '140px', padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }} />
                <input type="number" min={0} placeholder="₹ Price" value={ciNewPrice} onChange={e => setCiNewPrice(e.target.value)} style={{ flex: 1, minWidth: '80px', padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }} />
                <button
                  type="button"
                  onClick={() => {
                    if (!ciNewLabel.trim()) return;
                    setCiAdditionalCharges(prev => [...prev, { id: `CI-${Date.now()}`, label: ciNewLabel.trim(), price: Math.max(0, Number(ciNewPrice) || 0) }]);
                    setCiNewLabel('');
                    setCiNewPrice('');
                  }}
                  style={{ padding: '7px 12px', borderRadius: '6px', border: 'none', backgroundColor: '#2563EB', color: '#FFFFFF', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer' }}
                >
                  + Add
                </button>
              </div>
              {ciAdditionalCharges.map(item => (
                <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px', padding: '6px 8px', backgroundColor: '#FFFFFF', borderRadius: '6px', border: '1px solid #E2E8F0', fontSize: '0.8rem' }}>
                  <span>{item.label}</span>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <strong style={{ color: '#0284C7' }}>+ ₹{item.price.toLocaleString('en-IN')}</strong>
                    <button type="button" onClick={() => setCiAdditionalCharges(prev => prev.filter(x => x.id !== item.id))} style={{ border: 'none', background: 'none', color: '#DC2626', fontWeight: 700, cursor: 'pointer', fontSize: '0.72rem' }}>Remove</button>
                  </div>
                </div>
              ))}
            </div>

            {(() => {
              const nights = Math.max(1, Math.ceil((new Date(selectedBooking.checkOutDate).getTime() - new Date(selectedBooking.checkInDate).getTime()) / (1000 * 60 * 60 * 24)));
              const prevExtras = (selectedBooking.extraBeds || 0) * (selectedBooking.extraBedPrice || 500) + (selectedBooking.additionalCharges || []).reduce((s, a) => s + (a.price ?? a.amount ?? 0), 0);
              const baseRoomSubtotal = Math.max(0, selectedBooking.financials.subtotal - prevExtras);
              const rate = baseRoomSubtotal / ((selectedBooking.roomCount || 1) * nights) || 1500;
              const newExtras = (ciExtraBeds * ciExtraBedPrice) + ciAdditionalCharges.reduce((s, a) => s + (a.price ?? a.amount ?? 0), 0);
              const updatedFin = invoiceService.calculateRoomFinancials(
                selectedBooking.checkInDate,
                selectedBooking.checkOutDate,
                rate,
                selectedBooking.roomCount || 1,
                selectedBooking.financials.discount,
                selectedBooking.financials.advancePaid,
                selectedBooking.billingType || 'GST',
                newExtras
              );
              return (
                <>
                  <div style={{ padding: '12px', borderRadius: '10px', backgroundColor: '#EFF6FF', border: '1px solid #BFDBFE', fontSize: '0.84rem', display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                    <span>Updated Bill Total: ₹{updatedFin.total.toLocaleString('en-IN')}</span>
                    <span style={{ color: '#DC2626' }}>Balance Due: ₹{updatedFin.balanceDue.toLocaleString('en-IN')}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        const updated: Booking = {
                          ...selectedBooking,
                          status: 'Checked-in',
                          actualCheckInTime: roomCheckInTime,
                          extraBeds: ciExtraBeds,
                          extraBedPrice: ciExtraBedPrice,
                          additionalCharges: ciAdditionalCharges,
                          financials: updatedFin
                        };
                        const res = updateBooking(updated);
                        if (res.success) {
                          setSelectedBooking(updated);
                          setIsRoomCheckInOpen(false);
                          addToast('Guest Checked-in', `Check-in & extras saved. Total: ₹${updatedFin.total.toLocaleString('en-IN')}`, 'success');
                          if (window.confirm('Guest Checked-In! Do you want to send the Acknowledge Receipt now?')) {
                            setIsAckReceiptOpen(true);
                          }
                        } else {
                          alert(res.error || 'Check-in failed.');
                        }
                      }}
                      style={{ flex: 1, padding: '12px', backgroundColor: '#10B981', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontWeight: 800, cursor: 'pointer' }}
                    >
                      ✓ Confirm Check-in & Update Bill
                    </button>
                    <button type="button" onClick={() => setIsRoomCheckInOpen(false)} style={{ padding: '12px 16px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Stay Extension & Interactive WhatsApp Notification Popup */}
      {isExtendStayOpen && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.72)',
          backdropFilter: 'blur(4px)',
          zIndex: 1260,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px'
        }}>
          <div className="animate-scale-in" style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            padding: '24px',
            width: '100%',
            maxWidth: '480px',
            boxShadow: '0 20px 40px rgba(0,0,0,0.22)',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
            color: '#0F172A'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>⏱️ Extend Guest Stay</h3>
                <p style={{ margin: '2px 0 0 0', fontSize: '0.78rem', color: '#64748B' }}>
                  {selectedBooking.customerName} • Current Checkout: {selectedBooking.checkOutDate}
                </p>
              </div>
              <button type="button" onClick={() => setIsExtendStayOpen(false)} style={{ border: 'none', background: '#F1F5F9', borderRadius: '8px', padding: '6px 10px', cursor: 'pointer', fontWeight: 800 }}>✕</button>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>NEW CHECK-OUT DATE *</label>
              <input
                type="date"
                min={selectedBooking.checkInDate}
                value={extendOutDate}
                onChange={e => setExtendOutDate(e.target.value)}
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.88rem', fontWeight: 700 }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>EXTENSION NOTES (SHOWN ON WHATSAPP)</label>
              <textarea
                rows={2}
                value={extendNotes}
                onChange={e => setExtendNotes(e.target.value)}
                placeholder="e.g. Extended by 1 night on guest request. Late checkout approved."
                style={{ width: '100%', padding: '9px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.84rem', resize: 'vertical' }}
              />
            </div>

            {!extendSavedBooking ? (
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => {
                    if (!extendOutDate || extendOutDate <= selectedBooking.checkInDate) {
                      alert('Please pick a new check-out date after check-in.');
                      return;
                    }
                    const oldNights = Math.max(1, Math.ceil((new Date(selectedBooking.checkOutDate).getTime() - new Date(selectedBooking.checkInDate).getTime()) / (1000 * 60 * 60 * 24)));
                    const extras = (selectedBooking.extraBeds || 0) * (selectedBooking.extraBedPrice || 500) + (selectedBooking.additionalCharges || []).reduce((s, a) => s + (a.price ?? a.amount ?? 0), 0);
                    const baseRate = Math.max(1, (selectedBooking.financials.subtotal - extras) / ((selectedBooking.roomCount || 1) * oldNights)) || 1500;
                    const newFin = invoiceService.calculateRoomFinancials(
                      selectedBooking.checkInDate,
                      extendOutDate,
                      baseRate,
                      selectedBooking.roomCount || 1,
                      selectedBooking.financials.discount,
                      selectedBooking.financials.advancePaid,
                      selectedBooking.billingType || 'GST',
                      extras
                    );
                    const updated: Booking = {
                      ...selectedBooking,
                      checkOutDate: extendOutDate,
                      stayExtendedNotes: extendNotes,
                      stayExtendedAt: new Date().toISOString(),
                      financials: newFin
                    };
                    const res = updateBooking(updated);
                    if (res.success) {
                      setSelectedBooking(updated);
                      setExtendSavedBooking(updated);
                      addToast('Stay Extended', `Updated checkout to ${extendOutDate}. Ready to notify guest on WhatsApp.`, 'success');
                    } else {
                      alert(res.error || 'Could not extend stay due to room conflict on extended dates.');
                    }
                  }}
                  style={{ flex: 1, padding: '12px', backgroundColor: '#2563EB', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontWeight: 800, cursor: 'pointer' }}
                >
                  Save Stay Extension
                </button>
                <button type="button" onClick={() => setIsExtendStayOpen(false)} style={{ padding: '12px 16px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
              </div>
            ) : (
              <div style={{ backgroundColor: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '10px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ fontWeight: 800, color: '#15803D', fontSize: '0.9rem' }}>
                  ✓ Stay Extended to {extendSavedBooking.checkOutDate}!
                </div>
                <div style={{ fontSize: '0.8rem', color: '#334155' }}>
                  Updated Total: <strong>₹{extendSavedBooking.financials.total.toLocaleString('en-IN')}</strong> • Balance Due: <strong>₹{extendSavedBooking.financials.balanceDue.toLocaleString('en-IN')}</strong>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <a
                    href={(() => {
                      const phone = extendSavedBooking.customerPhone.replace(/[^0-9]/g, '');
                      const msg = encodeURIComponent(
                        `Hello ${extendSavedBooking.customerName},\n\n` +
                        `Your stay at SV Residency (${extendSavedBooking.id}) has been extended!\n` +
                        `New Check-Out Date: ${extendSavedBooking.checkOutDate}\n` +
                        `Updated Total: ₹${extendSavedBooking.financials.total.toLocaleString('en-IN')}\n` +
                        `Balance Due: ₹${extendSavedBooking.financials.balanceDue.toLocaleString('en-IN')}\n` +
                        (extendNotes ? `Notes: ${extendNotes}\n\n` : '\n') +
                        `Thank you,\nSV Residency`
                      );
                      return `https://api.whatsapp.com/send?phone=${phone.startsWith('91') ? phone : '91' + phone}&text=${msg}`;
                    })()}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      flex: 1,
                      padding: '11px',
                      backgroundColor: '#16A34A',
                      color: '#FFFFFF',
                      borderRadius: '8px',
                      fontWeight: 800,
                      fontSize: '0.85rem',
                      textDecoration: 'none',
                      textAlign: 'center',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px'
                    }}
                  >
                    📲 Send WhatsApp Notification
                  </a>
                  <button type="button" onClick={() => setIsExtendStayOpen(false)} style={{ padding: '11px 16px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', fontWeight: 700, cursor: 'pointer' }}>
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <AcknowledgeReceiptModal
        isOpen={isAckReceiptOpen}
        onClose={() => setIsAckReceiptOpen(false)}
        booking={selectedBooking}
      />

    </div>,
    document.body
  );
};
