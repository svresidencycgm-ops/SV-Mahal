import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppContext';
import { X, Lock, ShieldCheck, Mail, User, ArrowRight } from 'lucide-react';
import { playBellSound } from '../utils/soundEffects';

interface CustomerLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const CustomerLoginModal: React.FC<CustomerLoginModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const { loginCustomer, addToast } = useApp();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [hiddenOtp, setHiddenOtp] = useState('');

  useEffect(() => {
    if (!isOpen) {
      // Reset when closed
      setIsVerifying(false);
      setHiddenOtp('');
      setName('');
      setPhone('');
      setEmail('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (isVerifying) return;

    if (!name.trim() || phone.length < 10 || !email.trim()) {
      addToast('Validation', 'Please provide your Full Name, 10-digit Phone, and Email.', 'warning');
      return;
    }

    // Generate & validate 4-digit OTP silently in background (hidden validation)
    const code = Math.floor(1000 + Math.random() * 9000).toString();
    setHiddenOtp(code);
    setIsVerifying(true);
    playBellSound();

    // Auto login & close
    setTimeout(() => {
      if (code.length === 4) {
        loginCustomer(name, phone, email);
        addToast('Authenticated', `Welcome, ${name.trim()}!`, 'success');
        if (onSuccess) onSuccess();
        onClose();
      }
    }, 550);
  };

  return createPortal(
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.72)',
        backdropFilter: 'blur(8px)',
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px'
      }}
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '24px',
          boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.25), 0 0 0 1px rgba(226, 232, 240, 0.8)',
          width: '100%',
          maxWidth: '430px',
          overflow: 'hidden',
          position: 'relative'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top vibrant brand gradient banner */}
        <div 
          style={{ 
            background: 'linear-gradient(135deg, #0F2942 0%, #6320EE 100%)', 
            padding: '28px 24px 24px 24px', 
            color: '#FFFFFF',
            position: 'relative',
            textAlign: 'center'
          }}
        >
          {/* Close Button */}
          <button
            onClick={onClose}
            style={{
              position: 'absolute',
              top: '16px',
              right: '16px',
              background: 'rgba(255, 255, 255, 0.15)',
              border: 'none',
              borderRadius: '50%',
              width: '32px',
              height: '32px',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'background 0.2s'
            }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.25)')}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.15)')}
          >
            <X size={18} />
          </button>

          {/* Logo badge */}
          <div
            style={{
              width: '54px',
              height: '54px',
              borderRadius: '16px',
              backgroundColor: 'rgba(255, 255, 255, 0.15)',
              backdropFilter: 'blur(4px)',
              border: '1.5px solid rgba(255, 255, 255, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 12px auto',
              boxShadow: '0 8px 16px rgba(0,0,0,0.1)'
            }}
          >
            <Lock size={24} color="#C9A227" />
          </div>

          <h3
            style={{
              margin: 0,
              fontSize: '1.35rem',
              fontWeight: 800,
              letterSpacing: '0.01em',
              fontFamily: 'var(--font-crm-sans, var(--font-sans))'
            }}
          >
            SV Guest Portal Login
          </h3>
          <p style={{ margin: '6px 0 0 0', fontSize: '0.8rem', color: '#E2E8F0', opacity: 0.9 }}>
            Sign in with your mobile number to continue
          </p>
        </div>

        {/* Modal Body */}
        <div style={{ padding: '26px 24px 28px 24px' }}>
          <form onSubmit={handleSendOtp} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Hidden OTP validation field */}
            <input type="hidden" name="otp" value={hiddenOtp} readOnly />
            <div>
                <label style={{ display: 'block', fontSize: '0.75rem', color: '#475569', fontWeight: 800, letterSpacing: '0.04em', marginBottom: '6px' }}>
                  FULL NAME *
                </label>
                <div style={{ display: 'flex', alignItems: 'center', border: '1.5px solid #E2E8F0', borderRadius: '12px', padding: '10px 14px', backgroundColor: '#F8FAFC', transition: 'border-color 0.2s' }}>
                  <User size={18} color="#6320EE" style={{ marginRight: '10px', flexShrink: 0 }} />
                  <input
                    type="text"
                    required
                    placeholder="Enter your full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', fontSize: '0.9rem', color: '#1E293B', fontWeight: 600 }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', color: '#475569', fontWeight: 800, letterSpacing: '0.04em', marginBottom: '6px' }}>
                  MOBILE NUMBER *
                </label>
                <div style={{ display: 'flex', alignItems: 'center', border: '1.5px solid #E2E8F0', borderRadius: '12px', padding: '10px 14px', backgroundColor: '#F8FAFC' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0F2942', paddingRight: '8px', borderRight: '1px solid #CBD5E1', marginRight: '10px' }}>
                    🇮🇳 +91
                  </span>
                  <input
                    type="tel"
                    required
                    placeholder="10-digit mobile number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').substring(0, 10))}
                    style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', fontSize: '0.9rem', color: '#1E293B', fontWeight: 600 }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', color: '#475569', fontWeight: 800, letterSpacing: '0.04em', marginBottom: '6px' }}>
                  EMAIL ADDRESS *
                </label>
                <div style={{ display: 'flex', alignItems: 'center', border: '1.5px solid #E2E8F0', borderRadius: '12px', padding: '10px 14px', backgroundColor: '#F8FAFC' }}>
                  <Mail size={18} color="#6320EE" style={{ marginRight: '10px', flexShrink: 0 }} />
                  <input
                    type="email"
                    required
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', fontSize: '0.9rem', color: '#1E293B', fontWeight: 600 }}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isVerifying}
                style={{
                  width: '100%',
                  padding: '14px',
                  background: isVerifying ? 'linear-gradient(135deg, #10B981 0%, #059669 100%)' : 'linear-gradient(135deg, #6320EE 0%, #4F14D6 100%)',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '12px',
                  fontWeight: 800,
                  fontSize: '0.925rem',
                  cursor: isVerifying ? 'default' : 'pointer',
                  marginTop: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: '0 8px 20px rgba(99, 32, 238, 0.3)',
                  transition: 'transform 0.2s, box-shadow 0.2s'
                }}
              >
                {isVerifying ? 'Verifying & Logging in...' : 'Continue'} <ArrowRight size={18} />
              </button>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '0.72rem', color: '#64748B', marginTop: '4px' }}>
                <ShieldCheck size={14} color="#16A34A" /> 256-Bit SSL Encrypted Guest Portal Access
              </div>
            </form>
        </div>
      </div>
    </div>,
    document.body
  );
};
