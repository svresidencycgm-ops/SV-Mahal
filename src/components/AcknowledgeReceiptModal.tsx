import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Printer, Download, MessageCircle, RotateCcw, CheckCircle } from 'lucide-react';
import { jsPDF } from 'jspdf';
import type { Booking } from '../types';

interface AcknowledgeReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  booking: Booking | null;
  defaultAmount?: number;
}

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen'
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'EightAvg', 'Ninety'].map(
  (w) => (w === 'EightAvg' ? 'Eighty' : w)
);

const twoDigitsToWords = (n: number): string => {
  if (n < 20) return ONES[n];
  return TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '');
};

const threeDigitsToWords = (n: number): string => {
  if (n === 0) return '';
  if (n < 100) return twoDigitsToWords(n);
  const rem = n % 100;
  return `${ONES[Math.floor(n / 100)]} Hundred${rem ? ' ' + twoDigitsToWords(rem) : ''}`;
};

export const numberToIndianWords = (num: number): string => {
  const n = Math.floor(Math.max(0, Number(num) || 0));
  if (n === 0) return 'Zero';
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;

  const parts: string[] = [];
  if (crore) parts.push(`${twoDigitsToWords(crore)} Crore`);
  if (lakh) parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (rest) parts.push(threeDigitsToWords(rest));
  return parts.join(' ').trim();
};

export const AcknowledgeReceiptModal: React.FC<AcknowledgeReceiptModalProps> = ({
  isOpen,
  onClose,
  booking,
  defaultAmount
}) => {
  const [receiptNo, setReceiptNo] = useState('');
  const [receiptDate, setReceiptDate] = useState('');
  const [receivedFrom, setReceivedFrom] = useState('');
  const [amountNum, setAmountNum] = useState<number>(0);
  const [amountWords, setAmountWords] = useState('');
  const [roomNo, setRoomNo] = useState('');
  const [receptionistSign, setReceptionistSign] = useState<string>(() => {
    return localStorage.getItem('sv_receptionist_esign') || '';
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  useEffect(() => {
    if (!isOpen || !booking) return;
    const seqKey = 'sv_ack_receipt_seq';
    const nextSeq = Number(localStorage.getItem(seqKey) || '11') + 1;
    localStorage.setItem(seqKey, String(nextSeq));

    const today = new Date();
    const dStr = `${String(today.getDate()).padStart(2, '0')}.${String(today.getMonth() + 1).padStart(2, '0')}.${String(today.getFullYear()).slice(-2)}`;

    const amt = defaultAmount ?? (booking.financials?.advancePaid > 0 ? booking.financials.advancePaid : booking.financials?.total || 0);
    const rNo = booking.roomIds && booking.roomIds.length > 0
      ? booking.roomIds.map(id => id.replace('room-', '').toUpperCase()).join(', ')
      : (booking.serviceType === 'mahal' ? 'MAHAL' : 'DESK');

    setReceiptNo(String(nextSeq));
    setReceiptDate(dStr);
    setReceivedFrom(
      booking.customerAddress && booking.customerAddress.trim()
        ? `${booking.customerName}, ${booking.customerAddress}`
        : booking.customerName
    );
    setAmountNum(amt);
    setAmountWords(`${numberToIndianWords(amt)} Only`);
    setRoomNo(rNo);
  }, [isOpen, booking, defaultAmount]);

  if (!isOpen || !booking) return null;

  const getCoords = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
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

  const startDraw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    setIsDrawing(true);
    const { x, y } = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1E3A8A';
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDraw = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    if (canvasRef.current) {
      const dataUrl = canvasRef.current.toDataURL('image/png');
      setReceptionistSign(dataUrl);
      localStorage.setItem('sv_receptionist_esign', dataUrl);
    }
  };

  const clearSign = () => {
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
    setReceptionistSign('');
    localStorage.removeItem('sv_receptionist_esign');
  };

  const handleAmountChange = (val: string) => {
    const n = Math.max(0, Number(val) || 0);
    setAmountNum(n);
    setAmountWords(`${numberToIndianWords(n)} Only`);
  };

  const handleDownloadPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a5' });
    // Soft peach/pink tint matching physical receipt book aesthetic
    doc.setFillColor(255, 236, 232);
    doc.rect(0, 0, 210, 148, 'F');
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.7);
    doc.rect(8, 8, 194, 132);
    doc.setLineWidth(0.3);
    doc.rect(10, 10, 190, 128);

    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text('GSTIN : 33ACIPV8272H1Z5', 194, 16, { align: 'right' });

    // Title Banner
    doc.setFillColor(30, 41, 82);
    doc.roundedRect(58, 14, 78, 11, 2, 2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(13);
    doc.text('SV RESIDENCY A/C', 97, 21.5, { align: 'center' });

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(9);
    doc.text('SV.Mahal Opp, Bangalore Main Road,', 15, 32);
    doc.text('Chengam - 606 709.', 15, 37);
    doc.text('Phone : 9500821550, 9442880215', 15, 42);

    doc.setFontSize(10);
    doc.text(`No. ${receiptNo}`, 152, 27);
    doc.text(`Date : ${receiptDate}`, 152, 42);

    // Receipt Header Box
    doc.setLineWidth(0.4);
    doc.line(10, 48, 200, 48);
    doc.setFillColor(255, 236, 232);
    doc.rect(72, 44, 66, 8, 'FD');
    doc.setFontSize(11);
    doc.text('CASH / ACKNOWLEDGE RECEIPT', 105, 49.5, { align: 'center' });

    // Body Fields
    doc.setFontSize(10.5);
    doc.text(`Received With Thanks from Mr / Mrs  ${receivedFrom}`, 15, 65, { maxWidth: 180 });
    doc.line(74, 67, 194, 67);
    doc.line(15, 76, 194, 76);

    doc.text(`a sum of Rupees  ${amountWords}`, 15, 89, { maxWidth: 180 });
    doc.line(47, 91, 194, 91);

    // Rs. Box
    doc.setFillColor(30, 41, 82);
    doc.roundedRect(15, 106, 18, 14, 1.5, 1.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(12);
    doc.text('Rs.', 24, 115, { align: 'center' });
    doc.setDrawColor(15, 23, 42);
    doc.rect(15, 106, 56, 14);
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(13);
    doc.text(`${amountNum.toLocaleString('en-IN')}/-`, 38, 115);

    // Room No Box
    doc.rect(82, 102, 28, 18);
    doc.line(82, 109, 110, 109);
    doc.setFontSize(8.5);
    doc.text('ROOM NO.', 96, 107, { align: 'center' });
    doc.setFontSize(12);
    doc.text(roomNo, 96, 116.5, { align: 'center' });

    // Receptionist E-Sign
    if (receptionistSign) {
      try {
        doc.addImage(receptionistSign, 'PNG', 145, 102, 42, 18);
      } catch { /* ignore */ }
    }
    doc.setFontSize(9.5);
    doc.text('Receptionist', 166, 126, { align: 'center' });

    doc.save(`SV_Acknowledge_Receipt_${receiptNo}_${booking.customerName.replace(/\s+/g, '_')}.pdf`);
  };

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=820,height=600');
    if (!win) return;
    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Acknowledge Receipt No. ${receiptNo}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; background: #fff; }
            .card { background: #ffebe6; border: 2.5px solid #0f172a; padding: 22px 26px; max-width: 720px; margin: 0 auto; }
            .inner { border: 1px solid #0f172a; padding: 18px 22px; }
            .top { display: flex; justify-content: space-between; align-items: flex-start; }
            .badge { background: #1e2952; color: #fff; padding: 6px 18px; border-radius: 6px; font-weight: 800; font-size: 18px; display: inline-block; }
            .divider { border-top: 1.5px solid #0f172a; margin: 16px 0; text-align: center; position: relative; }
            .divider span { background: #ffebe6; border: 1.5px solid #0f172a; padding: 3px 14px; font-weight: 800; font-size: 13px; position: relative; top: -11px; }
            .line-row { margin: 16px 0; font-size: 14px; line-height: 1.8; }
            .fill { border-bottom: 1.5px dotted #0f172a; font-weight: 700; color: #1e3a8a; padding: 0 8px; }
            .footer { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 28px; }
            .rs-box { display: inline-flex; border: 1.5px solid #0f172a; border-radius: 4px; overflow: hidden; }
            .rs-lbl { background: #1e2952; color: #fff; padding: 8px 14px; font-weight: 800; font-size: 16px; }
            .rs-val { padding: 8px 18px; font-weight: 800; font-size: 17px; color: #1e3a8a; min-width: 90px; }
            .room-box { border: 1.5px solid #0f172a; border-radius: 4px; text-align: center; min-width: 82px; }
            .room-lbl { border-bottom: 1px solid #0f172a; font-size: 10px; font-weight: 800; padding: 3px 8px; }
            .room-val { font-size: 16px; font-weight: 800; color: #1e3a8a; padding: 6px 10px; }
          </style>
        </head>
        <body>
          <div class="card"><div class="inner">
            <div class="top">
              <div>
                <div class="badge">SV RESIDENCY A/C</div>
                <div style="font-size:12px;margin-top:8px;line-height:1.4;font-weight:700;">
                  SV.Mahal Opp, Bangalore Main Road,<br/>Chengam - 606 709.<br/>Phone : 9500821550, 9442880215
                </div>
              </div>
              <div style="text-align:right;font-size:12px;font-weight:700;">
                <div>GSTIN : 33ACIPV8272H1Z5</div>
                <div style="margin-top:10px;font-size:14px;">No. ${receiptNo}</div>
                <div style="margin-top:14px;">Date : <span class="fill">${receiptDate}</span></div>
              </div>
            </div>
            <div class="divider"><span>CASH / ACKNOWLEDGE RECEIPT</span></div>
            <div class="line-row">
              <i>Received With Thanks from Mr / Mrs</i> <span class="fill">${receivedFrom}</span>
            </div>
            <div class="line-row">
              <i>a sum of Rupees</i> <span class="fill">${amountWords}</span>
            </div>
            <div class="footer">
              <div class="rs-box"><div class="rs-lbl">Rs.</div><div class="rs-val">${amountNum.toLocaleString('en-IN')}/-</div></div>
              <div class="room-box"><div class="room-lbl">ROOM NO.</div><div class="room-val">${roomNo}</div></div>
              <div style="text-align:center;">
                ${receptionistSign ? `<img src="${receptionistSign}" style="height:48px;display:block;margin:0 auto;"/>` : '<div style="height:40px;"></div>'}
                <div style="font-size:12px;font-weight:800;border-top:1px solid #0f172a;padding-top:3px;min-width:110px;">Receptionist</div>
              </div>
            </div>
          </div></div>
          <script>window.onload = () => { window.print(); }</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  const cleanPhone = booking.customerPhone.replace(/[^0-9]/g, '');
  const waPhone = cleanPhone.startsWith('91') ? cleanPhone : `91${cleanPhone}`;
  const waText = encodeURIComponent(
    `*SV RESIDENCY A/C — ACKNOWLEDGEMENT RECEIPT*\n` +
    `GSTIN: 33ACIPV8272H1Z5\n` +
    `Receipt No: ${receiptNo} | Date: ${receiptDate}\n\n` +
    `Received with thanks from *Mr/Mrs ${receivedFrom}*\n` +
    `Amount: *Rs. ${amountNum.toLocaleString('en-IN')}/-* (${amountWords})\n` +
    `Room No: *${roomNo}*\n` +
    `Booking ID: ${booking.id}\n` +
    `Status: Receptionist E-Signed ✓\n\n` +
    `SV.Mahal Opp, Bangalore Main Road, Chengam - 606709\nPh: 9500821550, 9442880215`
  );
  const waUrl = `https://api.whatsapp.com/send?phone=${waPhone}&text=${waText}`;

  return createPortal(
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.78)',
        backdropFilter: 'blur(6px)',
        zIndex: 100000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '12px'
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{
        backgroundColor: '#FFFFFF',
        borderRadius: '18px',
        width: '100%',
        maxWidth: '760px',
        maxHeight: '92dvh',
        overflowY: 'auto',
        boxShadow: '0 25px 60px rgba(15, 23, 42, 0.35)',
        border: '1.5px solid #CBD5E1'
      }}>
        {/* Modal Header */}
        <div style={{
          padding: '16px 22px',
          background: 'linear-gradient(135deg, #0A2540 0%, #1E3A8A 100%)',
          color: '#FFFFFF',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div>
            <div style={{ fontSize: '0.7rem', color: '#93C5FD', fontWeight: 800, textTransform: 'uppercase' }}>
              SV Residency • Check-In Acknowledgement
            </div>
            <h3 style={{ margin: '2px 0 0 0', fontSize: '1.15rem', fontWeight: 850 }}>
              🧾 Acknowledge / Cash Receipt
            </h3>
          </div>
          <button type="button" onClick={onClose} style={{ border: 'none', background: 'rgba(255,255,255,0.14)', color: '#FFFFFF', width: '32px', height: '32px', borderRadius: '8px', cursor: 'pointer', fontWeight: 800 }}>
            <X size={17} />
          </button>
        </div>

        <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Visual Receipt Card matching physical SV Residency A/C Cash Receipt */}
          <div style={{
            backgroundColor: '#FFE8E2',
            border: '2.5px solid #1E293B',
            borderRadius: '10px',
            padding: '14px',
            color: '#0F172A'
          }}>
            <div style={{ border: '1px solid #1E293B', padding: '16px', borderRadius: '4px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <span style={{
                    backgroundColor: '#1E2952',
                    color: '#FFFFFF',
                    padding: '5px 14px',
                    borderRadius: '6px',
                    fontWeight: 800,
                    fontSize: '1rem',
                    display: 'inline-block'
                  }}>
                    SV RESIDENCY A/C
                  </span>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, marginTop: '6px', lineHeight: 1.4 }}>
                    SV.Mahal Opp, Bangalore Main Road, Chengam - 606 709.<br />
                    Phone : 9500821550, 9442880215
                  </div>
                </div>
                <div style={{ textAlign: 'right', fontSize: '0.75rem', fontWeight: 700 }}>
                  <div>GSTIN : 33ACIPV8272H1Z5</div>
                  <div style={{ marginTop: '6px', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '6px' }}>
                    <span>No.</span>
                    <input
                      type="text"
                      value={receiptNo}
                      onChange={e => setReceiptNo(e.target.value)}
                      style={{ width: '60px', padding: '2px 6px', border: '1px solid #94A3B8', borderRadius: '4px', fontWeight: 800, textAlign: 'center', fontSize: '0.78rem' }}
                    />
                  </div>
                  <div style={{ marginTop: '6px', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '6px' }}>
                    <span>Date :</span>
                    <input
                      type="text"
                      value={receiptDate}
                      onChange={e => setReceiptDate(e.target.value)}
                      style={{ width: '84px', padding: '2px 6px', border: '1px solid #94A3B8', borderRadius: '4px', fontWeight: 700, textAlign: 'center', fontSize: '0.78rem' }}
                    />
                  </div>
                </div>
              </div>

              <div style={{ borderTop: '1.5px solid #1E293B', textAlign: 'center', position: 'relative', margin: '4px 0' }}>
                <span style={{
                  backgroundColor: '#FFE8E2',
                  border: '1.5px solid #1E293B',
                  padding: '2px 12px',
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  position: 'relative',
                  top: '-10px'
                }}>
                  CASH / ACKNOWLEDGE RECEIPT
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', fontWeight: 700, fontStyle: 'italic', display: 'block', marginBottom: '4px' }}>
                    Received With Thanks from Mr / Mrs
                  </label>
                  <input
                    type="text"
                    value={receivedFrom}
                    onChange={e => setReceivedFrom(e.target.value)}
                    style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid #94A3B8', fontWeight: 800, color: '#1E3A8A', backgroundColor: '#FFF7F5', fontSize: '0.88rem' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.75rem', fontWeight: 700, fontStyle: 'italic', display: 'block', marginBottom: '4px' }}>
                    a sum of Rupees (in Words)
                  </label>
                  <input
                    type="text"
                    value={amountWords}
                    onChange={e => setAmountWords(e.target.value)}
                    style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid #94A3B8', fontWeight: 800, color: '#1E3A8A', backgroundColor: '#FFF7F5', fontSize: '0.88rem' }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '14px', marginTop: '6px' }}>
                {/* Rs. Number Box */}
                <div style={{ display: 'inline-flex', border: '1.5px solid #1E293B', borderRadius: '6px', overflow: 'hidden', backgroundColor: '#FFF7F5' }}>
                  <span style={{ backgroundColor: '#1E2952', color: '#FFFFFF', padding: '8px 12px', fontWeight: 800, fontSize: '0.95rem' }}>
                    Rs.
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={amountNum}
                    onChange={e => handleAmountChange(e.target.value)}
                    style={{ width: '110px', padding: '8px 10px', border: 'none', outline: 'none', fontWeight: 800, fontSize: '1rem', color: '#1E3A8A', backgroundColor: 'transparent' }}
                  />
                </div>

                {/* Room No Box */}
                <div style={{ border: '1.5px solid #1E293B', borderRadius: '6px', textAlign: 'center', overflow: 'hidden', backgroundColor: '#FFF7F5' }}>
                  <div style={{ fontSize: '0.64rem', fontWeight: 800, borderBottom: '1px solid #1E293B', padding: '2px 10px' }}>
                    ROOM NO.
                  </div>
                  <input
                    type="text"
                    value={roomNo}
                    onChange={e => setRoomNo(e.target.value)}
                    style={{ width: '88px', padding: '6px 8px', border: 'none', outline: 'none', textAlign: 'center', fontWeight: 800, fontSize: '0.95rem', color: '#1E3A8A', backgroundColor: 'transparent' }}
                  />
                </div>

                {/* Receptionist E-Sign */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#1E2952' }}>Receptionist E-Sign</span>
                    <button
                      type="button"
                      onClick={clearSign}
                      style={{ border: 'none', background: '#FFFFFF', borderRadius: '4px', padding: '2px 6px', fontSize: '0.64rem', fontWeight: 700, cursor: 'pointer', color: '#DC2626', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                    >
                      <RotateCcw size={10} /> Clear
                    </button>
                  </div>
                  {receptionistSign && !isDrawing ? (
                    <div onClick={clearSign} title="Click to re-sign" style={{ cursor: 'pointer', backgroundColor: '#FFF7F5', border: '1px dashed #64748B', borderRadius: '6px', padding: '4px 10px' }}>
                      <img src={receptionistSign} alt="Receptionist E-Sign" style={{ height: '48px', display: 'block' }} />
                    </div>
                  ) : (
                    <canvas
                      ref={canvasRef}
                      width={220}
                      height={64}
                      onMouseDown={startDraw}
                      onMouseMove={draw}
                      onMouseUp={stopDraw}
                      onMouseLeave={stopDraw}
                      onTouchStart={startDraw}
                      onTouchMove={draw}
                      onTouchEnd={stopDraw}
                      style={{
                        width: '180px',
                        height: '54px',
                        backgroundColor: '#FFFFFF',
                        border: '1.5px dashed #1E3A8A',
                        borderRadius: '6px',
                        touchAction: 'none',
                        cursor: 'crosshair'
                      }}
                    />
                  )}
                  <span style={{ fontSize: '0.68rem', fontWeight: 800, borderTop: '1px solid #1E293B', paddingTop: '2px', minWidth: '120px', textAlign: 'center' }}>
                    Receptionist {receptionistSign && <CheckCircle size={10} color="#16A34A" style={{ display: 'inline' }} />}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            <button
              type="button"
              onClick={handlePrint}
              style={{ flex: 1, minWidth: '130px', padding: '11px 14px', borderRadius: '10px', border: '1px solid #CBD5E1', backgroundColor: '#F8FAFC', color: '#0F172A', fontWeight: 800, fontSize: '0.84rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
            >
              <Printer size={16} /> Print Receipt
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              style={{ flex: 1, minWidth: '140px', padding: '11px 14px', borderRadius: '10px', border: 'none', backgroundColor: '#2563EB', color: '#FFFFFF', fontWeight: 800, fontSize: '0.84rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
            >
              <Download size={16} /> Download PDF
            </button>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{ flex: 1.3, minWidth: '170px', padding: '11px 14px', borderRadius: '10px', border: 'none', backgroundColor: '#16A34A', color: '#FFFFFF', fontWeight: 800, fontSize: '0.84rem', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
            >
              <MessageCircle size={16} /> Send via WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
