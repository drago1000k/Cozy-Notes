import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { playGlassClink } from '../utils/audio';

export default function BottleCompanion({ onSend }) {
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState('');

  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const handleSend = () => {
    if (message.trim()) {
      onSend(message.trim());
      setMessage('');
      setIsOpen(false);
    }
  };

  const popupContent = (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.9 }}
      className={isMobile ? "relative" : "absolute bottom-full mb-3"}
      style={{
        width: 200,
        background: 'rgba(255,255,255,0.85)',
        backdropFilter: 'blur(8px)',
        padding: 12,
        borderRadius: 12,
        border: '1px solid rgba(20,184,166,0.3)',
        boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
        zIndex: 50,
      }}
      onClick={(e) => e.stopPropagation()} // Ngăn click xuyên xuống lớp nền mờ
    >
      <textarea
        autoFocus
        placeholder="Send a message..."
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
          }
        }}
        style={{
          width: '100%',
          height: 60,
          resize: 'none',
          background: 'transparent',
          border: 'none',
          outline: 'none',
          fontFamily: "'Nunito', sans-serif",
          fontSize: 13,
          color: '#115e59',
        }}
      />
      <div className="flex justify-end mt-2">
        <button
          onClick={handleSend}
          disabled={!message.trim()}
          style={{
            background: message.trim() ? '#14b8a6' : '#99f6e4',
            color: 'white',
            border: 'none',
            padding: '4px 10px',
            borderRadius: 6,
            fontSize: 12,
            fontWeight: 'bold',
            cursor: message.trim() ? 'pointer' : 'default',
            transition: 'background 0.2s',
          }}
        >
          Send
        </button>
      </div>
      {/* Mũi tên chỉ hiển thị trên Desktop */}
      {!isMobile && (
        <div
          style={{
            position: 'absolute',
            bottom: -6,
            left: '50%',
            transform: 'translateX(-50%) rotate(45deg)',
            width: 12,
            height: 12,
            background: 'rgba(255,255,255,0.85)',
            borderRight: '1px solid rgba(20,184,166,0.3)',
            borderBottom: '1px solid rgba(20,184,166,0.3)',
          }}
        />
      )}
    </motion.div>
  );

  return (
    <div className="relative flex flex-col items-center">
      {/* Bottle Icon */}
      <motion.div
        whileHover={{ scale: 1.08, rotate: 4 }}
        whileTap={{ scale: 0.92 }}
        onClick={() => {
          if (!isOpen) playGlassClink();
          setIsOpen(!isOpen);
        }}
        title="Send a message in a bottle..."
        style={{
          width: 30,
          height: 52,
          cursor: 'pointer',
          position: 'relative',
        }}
      >
        {/* Cork */}
        <div style={{
          position: 'absolute', top: 0, left: 10, width: 10, height: 7,
          background: 'linear-gradient(180deg, #D2A679 0%, #9E6E43 100%)',
          borderRadius: '3px 3px 1px 1px',
          border: '1px solid #754E2A',
        }} />
        {/* Neck lip */}
        <div style={{
          position: 'absolute', top: 6, left: 8, width: 14, height: 4,
          background: 'rgba(218, 240, 248, 0.72)',
          borderRadius: 999,
          border: '1px solid rgba(255,255,255,0.75)',
        }} />
        {/* Neck */}
        <div style={{
          position: 'absolute', top: 9, left: 10, width: 10, height: 9,
          background: 'rgba(205, 232, 244, 0.5)',
          borderLeft: '1.5px solid rgba(255,255,255,0.75)',
          borderRight: '1.5px solid rgba(255,255,255,0.45)',
        }} />
        {/* Rounded glass body (inset bottom shadow replaces asymmetric border-bottom) */}
        <div style={{
          position: 'absolute', top: 16, left: 2, width: 26, height: 35,
          background: 'linear-gradient(140deg, rgba(225, 245, 255, 0.58) 0%, rgba(155, 198, 224, 0.42) 65%, rgba(120, 168, 198, 0.55) 100%)',
          borderRadius: '13px 13px 6px 6px',
          border: '1.5px solid rgba(255,255,255,0.68)',
          boxShadow: 'inset 2px 2px 6px rgba(255,255,255,0.45), inset 0 -3px 0 rgba(220, 240, 250, 0.78)',
        }} />
        {/* Glass sheen highlight */}
        <div style={{
          position: 'absolute', top: 22, left: 6, width: 3.5, height: 18,
          background: 'rgba(255,255,255,0.55)',
          borderRadius: 999,
          pointerEvents: 'none',
        }} />
        {/* Rolled parchment scroll inside */}
        <div style={{
          position: 'absolute', top: 24, left: 9, width: 12, height: 22,
          background: 'linear-gradient(180deg, #FFF8DC 0%, #EAD4A2 100%)',
          borderRadius: 3,
          border: '1px solid rgba(180, 140, 80, 0.45)',
          transform: 'rotate(7deg)',
        }} />
      </motion.div>

      {/* CHỖ FIX LỖI: Wrap AnimatePresence bên trong tạo Portal */}
      {isMobile ? (
        typeof document !== 'undefined' && createPortal(
          <AnimatePresence>
            {isOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                style={{
                  position: 'fixed', inset: 0, zIndex: 9999,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)'
                }}
                onClick={() => setIsOpen(false)} // Click ra ngoài nền đen để đóng
              >
                {popupContent}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )
      ) : (
        <AnimatePresence>
          {isOpen && popupContent}
        </AnimatePresence>
      )}
    </div>
  );
}