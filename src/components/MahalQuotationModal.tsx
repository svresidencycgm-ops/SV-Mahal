import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Plus,
  Trash2,
  Printer,
  Download,
  RotateCcw,
  CheckCircle,
  MessageCircle,
  FileText
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { useApp } from '../context/AppContext';
import { numberToIndianWords } from './AcknowledgeReceiptModal';
import type { AdditionalChargeItem, Booking } from '../types';

interface MahalQuotationModalProps {
  isOpen: boolean;
  onClose: () => void;
  booking: Booking | null;
  onSaveQuotation: (updatedBooking: Booking, viaWhatsApp: boolean, whatsappText: string) => void;
}

export const MahalQuotationModal: React.FC<MahalQuotationModalProps> = ({
  isOpen,
  onClose,
  booking,
  onSaveQuotation
}) => {
  const { rooms } = useApp();
  const residencyRooms = rooms.filter(r => r.floor !== 'Mahal');

  const [quotationNo, setQuotationNo] = useState('');
  const [quotationDate, setQuotationDate] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [packageName, setPackageName] = useState('Standard');
  const [baseAmount, setBaseAmount] = useState<number>(0);
  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>([]);
  const [roomsAmount, setRoomsAmount] = useState<number>(0);
  const [decorAmount, setDecorAmount] = useState<number>(0);
  const [cateringAmount, setCateringAmount] = useState<number>(0);
  const [extraItems, setExtraItems] = useState<AdditionalChargeItem[]>([]);
  const [discount, setDiscount] = useState<number>(0);
  const [includeGst, setIncludeGst] = useState<boolean>(true);
  const [notes, setNotes] = useState<string>('');
  const [signatoryName, setSignatoryName] = useState<string>(() => {
    return localStorage.getItem('sv_mahal_signatory_name') || 'Admin / Authorized Signatory';
  });
  const [signatureData, setSignatureData] = useState<string>(() => {
    return localStorage.getItem('sv_mahal_quotation_esign') || '';
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  useEffect(() => {
    if (!isOpen || !booking) return;
    const seqKey = 'sv_mahal_qtn_seq';
    const existingQtn = booking.quotationNo;
    let qNo = existingQtn;
    if (!qNo) {
      const nextSeq = Number(localStorage.getItem(seqKey) || '100') + 1;
      localStorage.setItem(seqKey, String(nextSeq));
      qNo = `QTN-${new Date().getFullYear()}-${nextSeq}`;
    }

    const today = new Date();
    const valid = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);

    setQuotationNo(qNo);
    setQuotationDate(today.toISOString().split('T')[0]);
    setValidUntil(booking.quotationValidUntil || valid.toISOString().split('T')[0]);
    setPackageName(booking.packageName || 'Standard');
    // Mahal Base Price is set strictly by Admin/Manager (starts at 0 for new online inquiries)
    setBaseAmount(booking.estimationSentAt ? (booking.financials?.baseAmount || 0) : 0);
    setSelectedRoomIds(booking.roomIds || []);
    setRoomsAmount(booking.mahalCharges?.rooms || 0);
    setDecorAmount(booking.eventDetails?.decorator ? 25000 : 0);
    setCateringAmount(booking.eventDetails?.catering ? (booking.guestCount || 300) * 350 : 0);
    setExtraItems(booking.quotationItems ? [...booking.quotationItems] : []);
    setDiscount(booking.financials?.discount || 0);
    setIncludeGst((booking.financials?.tax ?? 1) > 0 || !booking.estimationSentAt);
    setNotes(
      booking.estimationNotes ||
        'Electricity (EB) meter charges, generator fuel, and all additional add-ons used during the event will be calculated and billed after the event.'
    );
    if (booking.quotationSignatory) {
      setSignatoryName(booking.quotationSignatory);
    }
  }, [isOpen, booking]);

  // Restore saved signature onto canvas when modal opens
  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (signatureData) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = signatureData;
    }
  }, [isOpen, signatureData]);

  if (!isOpen || !booking) return null;

  const selectedRoomNumbers = residencyRooms
    .filter(r => selectedRoomIds.includes(r.id))
    .map(r => r.number);

  const toggleRoomSelection = (roomId: string) => {
    setSelectedRoomIds(prev => {
      const next = prev.includes(roomId) ? prev.filter(id => id !== roomId) : [...prev, roomId];
      const suggestedCost = residencyRooms
        .filter(r => next.includes(r.id))
        .reduce((sum, r) => sum + Number(r.price || 0), 0);
      setRoomsAmount(suggestedCost);
      return next;
    });
  };

  const extraTotal = extraItems.reduce((sum, it) => sum + Number(it.amount || 0), 0);
  const subtotal = Math.max(
    0,
    Number(baseAmount || 0) +
      Number(roomsAmount || 0) +
      Number(decorAmount || 0) +
      Number(cateringAmount || 0) +
      extraTotal
  );
  const taxable = Math.max(0, subtotal - Number(discount || 0));
  const tax = includeGst ? Math.round(taxable * 0.18) : 0;
  const cgst = Math.round(tax / 2);
  const sgst = tax - cgst;
  const grandTotal = taxable + tax;

  // Canvas E-Sign helpers
  const getCoords = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    if ('touches' in e && e.touches.length > 0) {
      return {
        x: (e.touches[0].clientX - rect.left) * scaleX,
        y: (e.touches[0].clientY - rect.top) * scaleY
      };
    }
    const me = e as React.MouseEvent<HTMLCanvasElement>;
    return {
      x: (me.clientX - rect.left) * scaleX,
      y: (me.clientY - rect.top) * scaleY
    };
  };

  const startDraw = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    setIsDrawing(true);
    const { x, y } = getCoords(e);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    if (!isDrawing) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endDraw = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    if (canvasRef.current) {
      const dataUrl = canvasRef.current.toDataURL('image/png');
      setSignatureData(dataUrl);
      localStorage.setItem('sv_mahal_quotation_esign', dataUrl);
    }
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    setSignatureData('');
    localStorage.removeItem('sv_mahal_quotation_esign');
  };

  const addExtraLine = () => {
    setExtraItems(prev => [
      ...prev,
      { id: `qi-${Date.now()}`, label: '', amount: 0 }
    ]);
  };

  const updateExtraLine = (idx: number, field: 'label' | 'amount', value: string | number) => {
    setExtraItems(prev =>
      prev.map((item, i) =>
        i === idx
          ? { ...item, [field]: field === 'amount' ? Math.max(0, Number(value) || 0) : String(value) }
          : item
      )
    );
  };

  const removeExtraLine = (idx: number) => {
    setExtraItems(prev => prev.filter((_, i) => i !== idx));
  };

  const buildWhatsappSummary = () => {
    const validLines = extraItems.filter(it => it.label.trim() && Number(it.amount || 0) > 0);
    return (
      `Namaste *${booking.customerName}*,\n\n` +
      `Please find your official *SV Thirumana Mahal Quotation Receipt*:\n` +
      `• Quotation No: *${quotationNo}*\n` +
      `• Event Date: *${booking.checkInDate}*\n` +
      `• Event Type: ${booking.eventDetails?.eventType || 'Wedding / Event'} (${booking.guestCount || 0} Guests)\n` +
      `• Package: ${packageName}\n` +
      `--------------------------------\n` +
      `• Hall & Package Base: ₹${Number(baseAmount || 0).toLocaleString('en-IN')}\n` +
      (Number(roomsAmount) > 0 || selectedRoomNumbers.length > 0
        ? `• Residency Rooms${selectedRoomNumbers.length > 0 ? ` (Room No: ${selectedRoomNumbers.join(', ')})` : ''}: ₹${Number(roomsAmount || 0).toLocaleString('en-IN')}\n`
        : '') +
      (Number(decorAmount) > 0 ? `• Stage Floral Decor: ₹${Number(decorAmount).toLocaleString('en-IN')}\n` : '') +
      (Number(cateringAmount) > 0 ? `• Catering & Dining: ₹${Number(cateringAmount).toLocaleString('en-IN')}\n` : '') +
      validLines.map(it => `• ${it.label}: ₹${Number(it.amount || 0).toLocaleString('en-IN')}\n`).join('') +
      (Number(discount) > 0 ? `• Discount: -₹${Number(discount).toLocaleString('en-IN')}\n` : '') +
      (includeGst ? `• GST (18%): ₹${tax.toLocaleString('en-IN')}\n` : '') +
      `--------------------------------\n` +
      `• *Grand Total Quotation: ₹${grandTotal.toLocaleString('en-IN')}*\n` +
      `_(Rupees ${numberToIndianWords(grandTotal)} Only)_\n` +
      `• Valid Until: ${validUntil}\n` +
      (notes ? `\nNote: ${notes}\n` : '') +
      `\nAuthorized by: *${signatoryName}*\n` +
      `SV Thirumana Mahal, Chengam\n` +
      `You can also view this quotation in your SV Residency account under *My Bookings*.`
    );
  };

  const buildUpdatedBooking = (): Booking => {
    localStorage.setItem('sv_mahal_signatory_name', signatoryName);
    const advPaid = booking.financials?.advancePaid || 0;
    return {
      ...booking,
      isEstimation: true,
      packageName,
      roomIds: selectedRoomIds,
      estimationSentAt: new Date().toISOString(),
      estimationNotes: notes,
      quotationNo,
      quotationValidUntil: validUntil,
      quotationItems: extraItems.filter(it => it.label.trim()),
      quotationSignatory: signatoryName,
      mahalCharges: {
        electricity: booking.mahalCharges?.electricity || 0,
        rooms: Number(roomsAmount || 0),
        generator: booking.mahalCharges?.generator || 0,
        damages: booking.mahalCharges?.damages || 0,
        other: booking.mahalCharges?.other || 0
      },
      financials: {
        ...booking.financials,
        baseAmount: Number(baseAmount || 0),
        subtotal,
        discount: Number(discount || 0),
        tax,
        cgst,
        sgst,
        total: grandTotal,
        balanceDue: Math.max(0, grandTotal - advPaid)
      }
    };
  };

  const handleDownloadPdf = () => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();

    // Header bar
    doc.setFillColor(10, 37, 64);
    doc.rect(0, 0, pageW, 34, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('SV THIRUMANA MAHAL A/C', 15, 14);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text('Bangalore Main Road, Chengam - 606 709, Tiruvannamalai Dt.', 15, 21);
    doc.text('Phone: 9500821550, 9442880215  |  GSTIN: 33ACIPV8272H1Z5', 15, 27);

    // Quotation badge
    doc.setFillColor(217, 119, 6);
    doc.roundedRect(pageW - 62, 8, 47, 16, 2, 2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('QUOTATION', pageW - 38.5, 18, { align: 'center' });

    // Meta & Client details
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(10);
    let y = 44;
    doc.setFont('helvetica', 'bold');
    doc.text(`Quotation No: ${quotationNo}`, 15, y);
    doc.text(`Date: ${quotationDate}`, pageW - 15, y, { align: 'right' });
    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.text(`Booking Ref: ${booking.id}`, 15, y);
    doc.text(`Valid Until: ${validUntil}`, pageW - 15, y, { align: 'right' });

    y += 10;
    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(15, y, pageW - 30, 28, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.text('PREPARED FOR:', 20, y + 7);
    doc.setFont('helvetica', 'normal');
    doc.text(`${booking.customerName}  (${booking.customerPhone})`, 20, y + 14);
    doc.text(
      `Event: ${booking.eventDetails?.eventType || 'Banquet Event'}  |  Date: ${booking.checkInDate}  |  Package: ${packageName}  |  Guests: ${booking.guestCount || 0}`,
      20,
      y + 21
    );

    // Table Header
    y += 38;
    doc.setFillColor(241, 245, 249);
    doc.rect(15, y, pageW - 30, 9, 'F');
    doc.setFont('helvetica', 'bold');
    doc.text('S.No', 19, y + 6);
    doc.text('Description', 35, y + 6);
    doc.text('Amount (INR)', pageW - 19, y + 6, { align: 'right' });

    y += 14;
    doc.setFont('helvetica', 'normal');
    const rows: Array<[string, number]> = [
      [`SV Mahal Hall & ${packageName} Package Base`, Number(baseAmount || 0)]
    ];
    if (Number(roomsAmount) > 0 || selectedRoomNumbers.length > 0) {
      rows.push([
        `Residency Rooms${selectedRoomNumbers.length > 0 ? ` (Rooms: ${selectedRoomNumbers.join(', ')})` : ''}`,
        Number(roomsAmount || 0)
      ]);
    }
    if (Number(decorAmount) > 0) rows.push(['Stage Theme Floral Decoration', Number(decorAmount)]);
    if (Number(cateringAmount) > 0) rows.push(['Catering & Dining Setup', Number(cateringAmount)]);
    extraItems.forEach(it => {
      if (it.label.trim()) rows.push([it.label.trim(), Number(it.amount || 0)]);
    });

    rows.forEach(([desc, amt], idx) => {
      doc.text(String(idx + 1), 19, y);
      doc.text(desc, 35, y);
      doc.text(`Rs. ${amt.toLocaleString('en-IN')}`, pageW - 19, y, { align: 'right' });
      y += 8;
    });

    doc.line(15, y, pageW - 15, y);
    y += 7;
    doc.text('Subtotal:', pageW - 75, y);
    doc.text(`Rs. ${subtotal.toLocaleString('en-IN')}`, pageW - 19, y, { align: 'right' });
    if (Number(discount) > 0) {
      y += 7;
      doc.text('Discount:', pageW - 75, y);
      doc.text(`- Rs. ${Number(discount).toLocaleString('en-IN')}`, pageW - 19, y, { align: 'right' });
    }
    if (includeGst) {
      y += 7;
      doc.text('CGST (9%):', pageW - 75, y);
      doc.text(`Rs. ${cgst.toLocaleString('en-IN')}`, pageW - 19, y, { align: 'right' });
      y += 7;
      doc.text('SGST (9%):', pageW - 75, y);
      doc.text(`Rs. ${sgst.toLocaleString('en-IN')}`, pageW - 19, y, { align: 'right' });
    }

    y += 9;
    doc.setFillColor(239, 246, 255);
    doc.rect(15, y - 5, pageW - 30, 11, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.text('GRAND TOTAL QUOTATION:', 20, y + 2);
    doc.text(`Rs. ${grandTotal.toLocaleString('en-IN')}/-`, pageW - 19, y + 2, { align: 'right' });

    y += 14;
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'italic');
    doc.text(`Amount in Words: Rupees ${numberToIndianWords(grandTotal)} Only`, 15, y);

    if (notes.trim()) {
      y += 10;
      doc.setFont('helvetica', 'bold');
      doc.text('Terms & Notes:', 15, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      const splitNotes = doc.splitTextToSize(notes, pageW - 30);
      doc.text(splitNotes, 15, y);
      y += splitNotes.length * 5;
    }

    // Signature Template Footer
    const sigY = Math.max(y + 18, 225);
    doc.setDrawColor(148, 163, 184);
    doc.line(15, sigY + 18, 75, sigY + 18);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text('Client Acceptance Signature', 15, sigY + 24);

    if (signatureData) {
      try {
        doc.addImage(signatureData, 'PNG', pageW - 72, sigY - 2, 52, 18);
      } catch { /* ignore */ }
    }
    doc.line(pageW - 75, sigY + 18, pageW - 15, sigY + 18);
    doc.text(signatoryName || 'Authorized Signatory', pageW - 45, sigY + 24, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text('For SV Thirumana Mahal', pageW - 45, sigY + 29, { align: 'center' });

    doc.save(`${quotationNo}_${booking.customerName.replace(/\s+/g, '_')}.pdf`);
  };

  const handlePrint = () => {
    const printEl = document.getElementById('mahal-quotation-print-sheet');
    if (!printEl) return;
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) return;
    win.document.write(`
      <html>
        <head>
          <title>${quotationNo} - SV Thirumana Mahal Quotation</title>
          <style>
            body { font-family: 'Plus Jakarta Sans', Arial, sans-serif; color: #0F172A; margin: 24px; }
            table { width: 100%; border-collapse: collapse; margin-top: 14px; }
            th, td { border: 1px solid #CBD5E1; padding: 8px 10px; font-size: 13px; text-align: left; }
            th { background: #F1F5F9; font-weight: 700; }
            .right { text-align: right; }
            @media print { body { margin: 12px; } }
          </style>
        </head>
        <body>${printEl.innerHTML}</body>
      </html>
    `);
    win.document.close();
    win.focus();
    setTimeout(() => {
      win.print();
    }, 250);
  };

  return createPortal(
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99996,
        backgroundColor: 'rgba(15, 23, 42, 0.7)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '14px'
      }}
      onClick={onClose}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '980px',
          maxHeight: '92dvh',
          overflowY: 'auto',
          borderRadius: '18px',
          backgroundColor: '#FFFFFF',
          border: '1px solid #E2E8F0',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.28)',
          padding: '22px'
        }}
      >
        {/* Top Modal Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            paddingBottom: '14px',
            borderBottom: '1px solid #E2E8F0',
            marginBottom: '18px'
          }}
        >
          <div>
            <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#2563EB', letterSpacing: '0.08em' }}>
              SV THIRUMANA MAHAL • QUOTATION & COST BUILDER
            </div>
            <h2 style={{ margin: '2px 0 0', fontSize: '1.25rem', fontWeight: 850, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileText size={20} color="#2563EB" />
              Quotation Receipt ({quotationNo})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              border: '1px solid #E2E8F0',
              backgroundColor: '#F8FAFC',
              color: '#475569',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Two-Column Layout: Left Cost Editor | Right Official Quotation Receipt Preview + Sign */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: '20px',
            alignItems: 'start'
          }}
        >
          {/* LEFT: COST EDITOR */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
              padding: '16px',
              borderRadius: '14px',
              backgroundColor: '#F8FAFC',
              border: '1px solid #E2E8F0'
            }}
          >
            <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0F172A' }}>
              1. Edit Quotation Cost & Line Items
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                  PACKAGE
                </label>
                <select
                  value={packageName}
                  onChange={e => setPackageName(e.target.value)}
                  style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF' }}
                >
                  <option value="Basic">Basic Package</option>
                  <option value="Standard">Standard Package</option>
                  <option value="Premium">Premium Package</option>
                  <option value="Custom">Custom Quotation</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                  VALID UNTIL
                </label>
                <input
                  type="date"
                  value={validUntil}
                  onChange={e => setValidUntil(e.target.value)}
                  style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF' }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                  HALL & PACKAGE BASE (₹) <span style={{ color: '#2563EB' }}>(Admin/Manager Only)</span>
                </label>
                <input
                  type="number"
                  min={0}
                  value={baseAmount}
                  onChange={e => setBaseAmount(Math.max(0, Number(e.target.value)))}
                  placeholder="Enter Mahal price"
                  style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1.5px solid #93C5FD', backgroundColor: '#FFFFFF', fontWeight: 800, color: '#0F172A' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                  STAGE FLORAL DECOR (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={decorAmount}
                  onChange={e => setDecorAmount(Math.max(0, Number(e.target.value)))}
                  style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', fontWeight: 700 }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                  CATERING / DINING (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={cateringAmount}
                  onChange={e => setCateringAmount(Math.max(0, Number(e.target.value)))}
                  style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', fontWeight: 700 }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                  DISCOUNT (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={discount}
                  onChange={e => setDiscount(Math.max(0, Number(e.target.value)))}
                  style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', fontWeight: 700 }}
                />
              </div>
            </div>

            {/* Residency Rooms Selector + Customizable Rooms Cost */}
            <div style={{ padding: '10px 12px', borderRadius: '10px', backgroundColor: '#FFFFFF', border: '1px solid #CBD5E1' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#334155' }}>
                  🏨 RESIDENCY ROOMS ({selectedRoomNumbers.length} Selected)
                </span>
                {selectedRoomNumbers.length > 0 && (
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#1D4ED8' }}>
                    Rooms: {selectedRoomNumbers.join(', ')}
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginBottom: '10px', maxHeight: '110px', overflowY: 'auto' }}>
                {residencyRooms.map(room => {
                  const selected = selectedRoomIds.includes(room.id);
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => toggleRoomSelection(room.id)}
                      title={`${room.type} (₹${room.price})`}
                      style={{
                        padding: '4px 8px',
                        borderRadius: '6px',
                        border: selected ? '1.5px solid #2563EB' : '1px solid #CBD5E1',
                        backgroundColor: selected ? '#EFF6FF' : '#F8FAFC',
                        color: selected ? '#1D4ED8' : '#475569',
                        fontSize: '0.72rem',
                        fontWeight: selected ? 800 : 600,
                        cursor: 'pointer'
                      }}
                    >
                      {room.number} (₹{room.price})
                    </button>
                  );
                })}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                  CUSTOMIZABLE ROOMS COST (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={roomsAmount}
                  onChange={e => setRoomsAmount(Math.max(0, Number(e.target.value)))}
                  style={{ width: '100%', padding: '7px 9px', borderRadius: '6px', border: '1px solid #CBD5E1', backgroundColor: '#F8FAFC', fontWeight: 700 }}
                />
              </div>
            </div>

            {/* Dynamic Custom Cost Items */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#334155' }}>
                  ADDITIONAL COST ITEMS (LED, AUDIO, EXTRA ROOMS...)
                </span>
                <button
                  type="button"
                  onClick={addExtraLine}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '4px 10px',
                    borderRadius: '6px',
                    border: '1px solid #BFDBFE',
                    backgroundColor: '#EFF6FF',
                    color: '#1D4ED8',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  <Plus size={13} /> Add Cost Item
                </button>
              </div>

              {extraItems.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {extraItems.map((item, idx) => (
                    <div key={item.id || idx} style={{ display: 'grid', gridTemplateColumns: '1fr 105px 32px', gap: '6px', alignItems: 'center' }}>
                      <input
                        type="text"
                        value={item.label}
                        onChange={e => updateExtraLine(idx, 'label', e.target.value)}
                        placeholder="e.g. LED Backdrop Screen"
                        style={{ padding: '7px 9px', borderRadius: '6px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', fontSize: '0.8rem' }}
                      />
                      <input
                        type="number"
                        min={0}
                        value={item.amount || 0}
                        onChange={e => updateExtraLine(idx, 'amount', e.target.value)}
                        placeholder="₹"
                        style={{ padding: '7px 8px', borderRadius: '6px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', fontSize: '0.8rem', fontWeight: 700 }}
                      />
                      <button
                        type="button"
                        onClick={() => removeExtraLine(idx)}
                        style={{ padding: '7px', borderRadius: '6px', border: '1px solid #FECACA', backgroundColor: '#FEF2F2', color: '#DC2626', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', fontWeight: 700, color: '#334155', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={includeGst}
                onChange={e => setIncludeGst(e.target.checked)}
              />
              Include 18% GST (CGST 9% + SGST 9%)
            </label>

            <div>
              <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                QUOTATION TERMS & NOTES
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={e => setNotes(e.target.value)}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', fontSize: '0.8rem', resize: 'vertical' }}
              />
            </div>

            {/* Digital Signature Pad */}
            <div style={{ padding: '12px', borderRadius: '10px', backgroundColor: '#FFFFFF', border: '1px solid #CBD5E1' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#0F172A' }}>
                  ✍️ Authorized Signatory E-Sign
                </span>
                <button
                  type="button"
                  onClick={clearSignature}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '3px 8px',
                    borderRadius: '6px',
                    border: '1px solid #CBD5E1',
                    backgroundColor: '#F8FAFC',
                    color: '#475569',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  <RotateCcw size={12} /> Clear
                </button>
              </div>
              <input
                type="text"
                value={signatoryName}
                onChange={e => setSignatoryName(e.target.value)}
                placeholder="Signatory Name / Title"
                style={{ width: '100%', padding: '6px 8px', borderRadius: '6px', border: '1px solid #E2E8F0', fontSize: '0.78rem', marginBottom: '8px' }}
              />
              <canvas
                ref={canvasRef}
                width={360}
                height={90}
                onMouseDown={startDraw}
                onMouseMove={draw}
                onMouseUp={endDraw}
                onMouseLeave={endDraw}
                onTouchStart={startDraw}
                onTouchMove={draw}
                onTouchEnd={endDraw}
                style={{
                  width: '100%',
                  height: '90px',
                  border: '1px dashed #94A3B8',
                  borderRadius: '8px',
                  backgroundColor: '#F8FAFC',
                  cursor: 'crosshair',
                  touchAction: 'none'
                }}
              />
            </div>
          </div>

          {/* RIGHT: OFFICIAL QUOTATION RECEIPT TEMPLATE */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div
              id="mahal-quotation-print-sheet"
              style={{
                border: '1.5px solid #0A2540',
                borderRadius: '12px',
                overflow: 'hidden',
                backgroundColor: '#FFFFFF'
              }}
            >
              {/* Letterhead */}
              <div style={{ backgroundColor: '#0A2540', color: '#FFFFFF', padding: '16px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: '1.08rem', fontWeight: 900, letterSpacing: '0.03em' }}>
                    SV THIRUMANA MAHAL A/C
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#CBD5E1', marginTop: '2px' }}>
                    Bangalore Main Road, Chengam - 606 709 · Ph: 9500821550
                  </div>
                  <div style={{ fontSize: '0.68rem', color: '#94A3B8' }}>
                    GSTIN: 33ACIPV8272H1Z5
                  </div>
                </div>
                <span style={{ backgroundColor: '#D97706', color: '#FFFFFF', padding: '5px 12px', borderRadius: '6px', fontSize: '0.76rem', fontWeight: 800, letterSpacing: '0.06em' }}>
                  QUOTATION RECEIPT
                </span>
              </div>

              {/* Meta + Client */}
              <div style={{ padding: '16px 18px', fontSize: '0.8rem', color: '#0F172A' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', marginBottom: '12px', fontSize: '0.76rem' }}>
                  <div><strong>Quotation No:</strong> {quotationNo}</div>
                  <div><strong>Date:</strong> {quotationDate} · <strong>Valid Until:</strong> {validUntil}</div>
                </div>

                <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '10px 12px', marginBottom: '14px' }}>
                  <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>PREPARED FOR</div>
                  <div style={{ fontWeight: 800, fontSize: '0.9rem', marginTop: '2px' }}>
                    {booking.customerName} <span style={{ fontWeight: 500, color: '#475569' }}>({booking.customerPhone})</span>
                  </div>
                  <div style={{ fontSize: '0.74rem', color: '#475569', marginTop: '2px' }}>
                    Event: <strong>{booking.eventDetails?.eventType || 'Banquet Event'}</strong> · Date: <strong>{booking.checkInDate}</strong> · Package: <strong>{packageName}</strong> · Guests: <strong>{booking.guestCount || 0}</strong>
                  </div>
                </div>

                {/* Cost Table */}
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#F1F5F9', color: '#334155' }}>
                      <th style={{ padding: '7px 8px', border: '1px solid #CBD5E1', textAlign: 'left' }}>Description</th>
                      <th style={{ padding: '7px 8px', border: '1px solid #CBD5E1', textAlign: 'right' }}>Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td style={{ padding: '7px 8px', border: '1px solid #E2E8F0' }}>SV Mahal Hall & {packageName} Base</td>
                      <td style={{ padding: '7px 8px', border: '1px solid #E2E8F0', textAlign: 'right', fontWeight: 700 }}>₹{Number(baseAmount || 0).toLocaleString('en-IN')}</td>
                    </tr>
                    {(Number(roomsAmount) > 0 || selectedRoomNumbers.length > 0) && (
                      <tr>
                        <td style={{ padding: '7px 8px', border: '1px solid #E2E8F0' }}>
                          Residency Rooms {selectedRoomNumbers.length > 0 ? `(Room No: ${selectedRoomNumbers.join(', ')})` : ''}
                        </td>
                        <td style={{ padding: '7px 8px', border: '1px solid #E2E8F0', textAlign: 'right', fontWeight: 700 }}>₹{Number(roomsAmount || 0).toLocaleString('en-IN')}</td>
                      </tr>
                    )}
                    {Number(decorAmount) > 0 && (
                      <tr>
                        <td style={{ padding: '7px 8px', border: '1px solid #E2E8F0' }}>Stage Theme Floral Decoration</td>
                        <td style={{ padding: '7px 8px', border: '1px solid #E2E8F0', textAlign: 'right', fontWeight: 700 }}>₹{Number(decorAmount).toLocaleString('en-IN')}</td>
                      </tr>
                    )}
                    {Number(cateringAmount) > 0 && (
                      <tr>
                        <td style={{ padding: '7px 8px', border: '1px solid #E2E8F0' }}>Catering & Dining Setup</td>
                        <td style={{ padding: '7px 8px', border: '1px solid #E2E8F0', textAlign: 'right', fontWeight: 700 }}>₹{Number(cateringAmount).toLocaleString('en-IN')}</td>
                      </tr>
                    )}
                    {extraItems
                      .filter(it => it.label.trim())
                      .map((it, idx) => (
                        <tr key={it.id || idx}>
                          <td style={{ padding: '7px 8px', border: '1px solid #E2E8F0' }}>{it.label}</td>
                          <td style={{ padding: '7px 8px', border: '1px solid #E2E8F0', textAlign: 'right', fontWeight: 700 }}>₹{Number(it.amount || 0).toLocaleString('en-IN')}</td>
                        </tr>
                      ))}
                    {Number(discount) > 0 && (
                      <tr>
                        <td style={{ padding: '7px 8px', border: '1px solid #E2E8F0', color: '#059669' }}>Discount</td>
                        <td style={{ padding: '7px 8px', border: '1px solid #E2E8F0', textAlign: 'right', color: '#059669', fontWeight: 700 }}>- ₹{Number(discount).toLocaleString('en-IN')}</td>
                      </tr>
                    )}
                    {includeGst && (
                      <>
                        <tr>
                          <td style={{ padding: '6px 8px', border: '1px solid #E2E8F0', color: '#475569' }}>CGST (9%) + SGST (9%)</td>
                          <td style={{ padding: '6px 8px', border: '1px solid #E2E8F0', textAlign: 'right', color: '#475569' }}>₹{tax.toLocaleString('en-IN')}</td>
                        </tr>
                      </>
                    )}
                    <tr style={{ backgroundColor: '#EFF6FF' }}>
                      <td style={{ padding: '9px 8px', border: '1px solid #BFDBFE', fontWeight: 850, color: '#1E3A8A' }}>GRAND TOTAL QUOTATION</td>
                      <td style={{ padding: '9px 8px', border: '1px solid #BFDBFE', textAlign: 'right', fontWeight: 900, fontSize: '0.96rem', color: '#1D4ED8' }}>
                        ₹{grandTotal.toLocaleString('en-IN')}/-
                      </td>
                    </tr>
                  </tbody>
                </table>

                <div style={{ marginTop: '8px', fontSize: '0.73rem', fontStyle: 'italic', color: '#334155' }}>
                  <strong>In Words:</strong> Rupees {numberToIndianWords(grandTotal)} Only
                </div>

                {notes.trim() && (
                  <div style={{ marginTop: '8px', fontSize: '0.72rem', color: '#92400E', backgroundColor: '#FFFBEB', border: '1px solid #FDE68A', padding: '8px 10px', borderRadius: '6px' }}>
                    <strong>Note (EB & Post-Event Add-ons):</strong> {notes}
                  </div>
                )}

                {/* Signature Template Footer */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '16px', marginTop: '22px', paddingTop: '10px', borderTop: '1px dashed #CBD5E1' }}>
                  <div style={{ width: '44%', textAlign: 'center' }}>
                    <div style={{ height: '42px' }} />
                    <div style={{ borderTop: '1px solid #64748B', paddingTop: '4px', fontSize: '0.72rem', fontWeight: 700, color: '#334155' }}>
                      Client Acceptance Signature
                    </div>
                  </div>

                  <div style={{ width: '48%', textAlign: 'center' }}>
                    <div style={{ height: '42px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {signatureData ? (
                        <img src={signatureData} alt="Authorized Signature" style={{ maxHeight: '40px', maxWidth: '100%', objectFit: 'contain' }} />
                      ) : (
                        <span style={{ fontSize: '0.68rem', color: '#94A3B8', fontStyle: 'italic' }}>Sign on pad to embed</span>
                      )}
                    </div>
                    <div style={{ borderTop: '1px solid #0F172A', paddingTop: '4px', fontSize: '0.72rem', fontWeight: 800, color: '#0F172A' }}>
                      {signatoryName || 'Authorized Signatory'}
                    </div>
                    <div style={{ fontSize: '0.66rem', color: '#64748B' }}>For SV Thirumana Mahal</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '8px' }}>
              <button
                type="button"
                onClick={handlePrint}
                style={{ padding: '10px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', color: '#1E3A8A', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
              >
                <Printer size={15} /> Print
              </button>

              <button
                type="button"
                onClick={handleDownloadPdf}
                style={{ padding: '10px 12px', borderRadius: '8px', border: '1px solid #BFDBFE', backgroundColor: '#EFF6FF', color: '#1D4ED8', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
              >
                <Download size={15} /> Download PDF
              </button>

              <button
                type="button"
                onClick={() => onSaveQuotation(buildUpdatedBooking(), false, buildWhatsappSummary())}
                style={{ padding: '10px 12px', borderRadius: '8px', border: 'none', backgroundColor: '#2563EB', color: '#FFFFFF', fontWeight: 800, fontSize: '0.8rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
              >
                <CheckCircle size={15} /> Send to User
              </button>

              <button
                type="button"
                onClick={() => onSaveQuotation(buildUpdatedBooking(), true, buildWhatsappSummary())}
                style={{ padding: '10px 12px', borderRadius: '8px', border: 'none', backgroundColor: '#16A34A', color: '#FFFFFF', fontWeight: 800, fontSize: '0.8rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
              >
                <MessageCircle size={15} /> WhatsApp
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
