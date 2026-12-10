import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle, ShieldCheck, X, ArrowRight } from 'lucide-react';

export interface LoginSuccessInfo {
  title: string;
  subtitle: string;
  roleLabel: string;
}

interface LoginSuccessPopupProps {
  info: LoginSuccessInfo | null;
  onClose: () => void;
}

const DURATION_MS = 3200;

export const LoginSuccessPopup: React.FC<LoginSuccessPopupProps> = ({ info, onClose }) => {
  const [progress, setProgress] = useState(100);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (!info) return;
    setProgress(100);
    setIsPaused(false);
  }, [info]);

  useEffect(() => {
    if (!info || isPaused) return;
    const stepMs = 40;
    const decrement = (stepMs / DURATION_MS) * 100;
    const timer = setInterval(() => {
      setProgress(prev => {
        const next = prev - decrement;
        if (next <= 0) {
          clearInterval(timer);
          onClose();
          return 0;
        }
        return next;
      });
    }, stepMs);
    return () => clearInterval(timer);
  }, [info, isPaused, onClose]);

  if (!info) return null;

  const secondsLeft = Math.max(1, Math.ceil((progress / 100) * (DURATION_MS / 1000)));

  return createPortal(
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.55)',
        backdropFilter: 'blur(5px)',
        zIndex: 100005,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
      onClick={onClose}
    >
      <div
        className="animate-scale-bounce"
        onClick={(e) => e.stopPropagation()}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '20px',
          width: '100%',
          maxWidth: '400px',
          overflow: 'hidden',
          boxShadow: '0 25px 60px -12px rgba(15, 23, 42, 0.38)',
          border: '1.5px solid #BBF7D0',
          position: 'relative',
          fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, sans-serif"
        }}
      >
        {/* Top Green Success Gradient Banner */}
        <div style={{
          background: 'linear-gradient(135deg, #0F2942 0%, #15803D 100%)',
          padding: '24px 22px 20px 22px',
          color: '#FFFFFF',
          textAlign: 'center',
          position: 'relative'
        }}>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            style={{
              position: 'absolute',
              top: '12px',
              right: '12px',
              width: '30px',
              height: '30px',
              borderRadius: '50%',
              border: 'none',
              backgroundColor: 'rgba(255,255,255,0.16)',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <X size={15} />
          </button>

          <div style={{
            width: '60px',
            height: '60px',
            borderRadius: '50%',
            backgroundColor: 'rgba(220, 252, 231, 0.2)',
            border: '2px solid #86EFAC',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 12px auto',
            boxShadow: '0 0 24px rgba(134, 239, 172, 0.4)'
          }}>
            <CheckCircle size={34} color="#86EFAC" />
          </div>

          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            padding: '3px 10px',
            borderRadius: '9999px',
            backgroundColor: 'rgba(255,255,255,0.16)',
            fontSize: '0.68rem',
            fontWeight: 800,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            marginBottom: '6px'
          }}>
            <ShieldCheck size={12} color="#86EFAC" /> {info.roleLabel}
          </span>

          <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 850, letterSpacing: '-0.02em' }}>
            {info.title}
          </h3>
        </div>

        {/* Body */}
        <div style={{ padding: '20px 22px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <p style={{ margin: 0, fontSize: '0.9rem', color: '#475569', lineHeight: 1.5, fontWeight: 500 }}>
            {info.subtitle}
          </p>

          <button
            type="button"
            onClick={onClose}
            style={{
              width: '100%',
              padding: '11px 16px',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: '#16A34A',
              color: '#FFFFFF',
              fontWeight: 800,
              fontSize: '0.88rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              boxShadow: '0 4px 12px rgba(22, 163, 74, 0.25)'
            }}
          >
            Continue to Portal <ArrowRight size={16} />
          </button>

          <div style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: 600 }}>
            {isPaused ? 'Paused while hovering' : `Auto-closing in ${secondsLeft}s...`}
          </div>
        </div>

        {/* Auto-Close Progress Bar */}
        <div style={{ height: '4px', width: '100%', backgroundColor: '#E2E8F0' }}>
          <div style={{
            height: '100%',
            width: `${progress}%`,
            backgroundColor: '#16A34A',
            transition: 'width 40ms linear'
          }} />
        </div>
      </div>
    </div>,
    document.body
  );
};
