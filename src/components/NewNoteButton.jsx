import { motion } from 'framer-motion';
import { Plus, Sparkles } from 'lucide-react';

export default function NewNoteButton({ onClick, spawnPulse = 0 }) {
  return (
    <motion.button
      key={spawnPulse}
      onClick={onClick}
      initial={spawnPulse > 0 ? { scale: 0.92, y: 0, opacity: 1 } : { y: 18, opacity: 0 }}
      animate={{ scale: 1, y: 0, opacity: 1 }}
      transition={
        spawnPulse > 0
          ? { type: 'spring', stiffness: 460, damping: 20 }
          : { delay: 0.35, type: 'spring', stiffness: 300, damping: 24 }
      }
      whileHover={{ y: -3, scale: 1.04 }}
      whileTap={{ scale: 0.95, y: 0 }}
      title="Create a new sticky note (N)"
      className="fixed z-40 flex items-center gap-2 md:gap-2.5 px-4 py-3 md:px-5 md:py-3.5 rounded-full cursor-pointer select-none border-0 touch-manipulation right-4 bottom-[calc(88px+env(safe-area-inset-bottom))] md:right-8 md:bottom-8"
      style={{
        background: 'linear-gradient(135deg, #F8DDA0 0%, #F4CB78 55%, #EBB655 100%)',
        color: '#2B1D0E',
        boxShadow: 'var(--color-fab-shadow)',
      }}
    >
      <span
        className="flex items-center justify-center w-6 h-6 rounded-full"
        style={{ background: 'rgba(43, 29, 14, 0.12)' }}
      >
        <Plus size={16} strokeWidth={2.8} color="#2B1D0E" />
      </span>
      <span
        className="font-['Nunito'] font-extrabold text-[14px] md:text-[15px] tracking-tight whitespace-nowrap"
        style={{ color: '#2B1D0E' }}
      >
        New Note
      </span>
      <Sparkles size={14} strokeWidth={2.2} color="#6E4A16" className="opacity-85 hidden md:inline" />
    </motion.button>
  );
}