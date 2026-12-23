import { motion } from 'framer-motion';

export default function ArchiveChest({ archivedCount = 0, onOpen, isHovered = false }) {
  return (
    <motion.div
      id="archive-chest-zone"
      className="relative cursor-pointer"
      style={{ width: 62, height: 52 }}
      onClick={onOpen}
      whileHover={{ scale: 1.07 }}
      whileTap={{ scale: 0.95 }}
      title={`Archive (${archivedCount} tasks)`}
    >
      {/* Chest lid */}
      <motion.div
        className="absolute"
        style={{
          width: 62, height: 20, top: 0, left: 0,
          background: 'linear-gradient(180deg, #9C6A44 0%, #7C5031 100%)',
          borderRadius: '11px 11px 2px 2px',
          border: '2px solid #4A2E1A',
          borderBottom: 'none',
          transformOrigin: 'bottom center',
          boxShadow: 'inset 0 2px 4px rgba(255, 220, 175, 0.28)',
          zIndex: 2,
        }}
        animate={{ rotateX: isHovered ? -35 : 0 }}
        whileHover={{ rotateX: -22 }}
        transition={{ type: 'spring', stiffness: 300 }}
      >
        {/* Darker vertical straps on lid */}
        <div className="absolute" style={{ width: 7, height: '100%', top: 0, left: 8, background: 'linear-gradient(180deg, #623C22 0%, #4A2D18 100%)', opacity: 0.85 }} />
        <div className="absolute" style={{ width: 7, height: '100%', top: 0, right: 8, background: 'linear-gradient(180deg, #623C22 0%, #4A2D18 100%)', opacity: 0.85 }} />
        {/* Top gold lock plate */}
        <div className="absolute" style={{
          width: 14, height: 10, bottom: -2, left: '50%', transform: 'translateX(-50%)',
          background: 'linear-gradient(180deg, #FDE047 0%, #E59D1A 100%)',
          borderRadius: '4px 4px 2px 2px',
          border: '1.5px solid #92400E',
        }} />
      </motion.div>

      {/* Chest body */}
      <div className="absolute" style={{
        width: 62, height: 33, bottom: 0, left: 0,
        background: 'linear-gradient(180deg, #7C5031 0%, #5B3820 100%)',
        borderRadius: '2px 2px 8px 8px',
        border: '2px solid #4A2E1A',
        borderTop: '2.5px solid #A4724B',
        boxShadow: isHovered ? '0 0 18px rgba(244, 203, 120, 0.5)' : 'inset 0 -3px 6px rgba(0,0,0,0.28)',
        transition: 'box-shadow 0.2s',
      }}>
        {/* Darker vertical straps */}
        <div className="absolute" style={{ width: 7, height: '100%', top: 0, left: 8, background: 'linear-gradient(180deg, #56331C 0%, #3E2413 100%)', opacity: 0.85 }} />
        <div className="absolute" style={{ width: 7, height: '100%', top: 0, right: 8, background: 'linear-gradient(180deg, #56331C 0%, #3E2413 100%)', opacity: 0.85 }} />
        {/* Subtle horizontal wood slat band */}
        <div className="absolute" style={{ width: '100%', height: 2, top: 14, background: '#422714', opacity: 0.45 }} />
        {/* Gold lock clasp with keyhole */}
        <div className="absolute" style={{
          width: 12, height: 14, top: -3, left: '50%', transform: 'translateX(-50%)',
          background: 'linear-gradient(180deg, #FCD34D 0%, #D98216 100%)',
          borderRadius: '2px 2px 5px 5px',
          border: '1.5px solid #8A4A0A',
          boxShadow: '0 2px 4px rgba(0,0,0,0.25)',
          zIndex: 3,
        }}>
          <div className="absolute" style={{
            width: 4, height: 4, top: 3, left: '50%', transform: 'translateX(-50%)',
            borderRadius: '50%', background: '#5E2D06',
          }} />
          <div className="absolute" style={{
            width: 2, height: 4, top: 6, left: '50%', transform: 'translateX(-50%)',
            background: '#5E2D06', borderRadius: 1,
          }} />
        </div>
      </div>

      {/* Badge */}
      {archivedCount > 0 && (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="absolute flex items-center justify-center"
          style={{
            top: -7, right: -7, width: 20, height: 20,
            borderRadius: '50%', background: '#ef4444',
            border: '2px solid #F8F1E5',
            fontSize: 10, fontWeight: 800, color: 'white',
            fontFamily: 'Nunito, sans-serif',
            zIndex: 5,
          }}
        >
          {archivedCount > 99 ? '99+' : archivedCount}
        </motion.div>
      )}
    </motion.div>
  );
}
