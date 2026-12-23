import { motion } from 'framer-motion';
import { ZoomIn, ZoomOut, RefreshCcw } from 'lucide-react';

export default function Whiteboard({ boardRef, viewportRef, scale, setScale, totalNotes, doneNotes, isMobile = false, children }) {
  const progress = totalNotes > 0 ? Math.round((doneNotes / totalNotes) * 100) : 0;

  const btnStyle =
    "w-7 h-7 md:w-8 md:h-8 rounded-full text-[#4A3222] hover:bg-[#F4CB78]/35 flex items-center justify-center cursor-pointer transition-colors border-0 bg-transparent";

  return (
    <div
      // Mobile: full comfortable space between compact top bar and bottom dock; Desktop: unchanged viewport-safe bounds
      className="fixed left-1/2 -translate-x-1/2 w-[calc(100vw-16px)] md:w-[min(86vw,1220px)] top-[56px] md:top-[68px] bottom-[calc(80px+env(safe-area-inset-bottom))] md:bottom-auto md:h-[min(60vh,calc(100vh-275px))] md:max-h-[620px] rounded-2xl z-10 overflow-hidden"
      style={{
        border: isMobile ? '6px solid var(--color-board-frame)' : '12px solid var(--color-board-frame)',
        boxShadow:
          'inset 0 0 32px rgba(90, 58, 35, 0.08), inset 0 1px 0 rgba(255, 250, 240, 0.55), 0 24px 60px rgba(8, 9, 18, 0.28), 0 8px 20px rgba(8, 9, 18, 0.16)',
        background: 'var(--color-whiteboard)',
        backgroundImage:
          `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32'%3E%3Cline x1='0' y1='31.5' x2='32' y2='31.5' stroke='rgba(160,125,92,0.11)' stroke-width='1'/%3E%3C/svg%3E")`,
      }}
    >
      {/* Corner screws */}
      {[
        { top: -7, left: -7 }, { top: -7, right: -7 },
        { bottom: -7, left: -7 }, { bottom: -7, right: -7 },
      ].map((pos, i) => (
        <div
          key={i}
          className="absolute w-2.5 h-2.5 md:w-3 md:h-3 rounded-full z-20 border border-[#3E2716] shadow-[inset_0_1px_2px_rgba(255,245,220,0.45)]"
          style={{ background: 'radial-gradient(circle at 35% 35%, #F4CB78 0%, #9E6E43 58%, #543720 100%)', ...pos }}
        />
      ))}

      {/* Header bar */}
      <div
        className="absolute top-0 left-0 right-0 h-10 md:h-11 flex items-center justify-between px-3 md:px-5 border-b border-[#8B6447]/22 backdrop-blur-sm z-20 transition-colors duration-300"
        style={{ background: 'var(--color-board-header)' }}
      >
        <div className="flex items-center gap-2">
          <span className="text-base md:text-lg">📋</span>
          <span className="font-['Patrick_Hand'] font-bold text-base md:text-[20px] text-[#4A3222] tracking-wide">
            My Cozy Board
          </span>
        </div>

        {totalNotes > 0 && (
          <motion.div initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} className="flex items-center gap-2">
            <span className="text-[11px] md:text-xs font-bold text-[#6E4D36] font-['Nunito'] text-right min-w-[50px] md:min-w-[68px]">
              {doneNotes}/{totalNotes} <span className="hidden md:inline">done</span>
            </span>
            <div className="w-14 md:w-24 h-2 rounded-full bg-[#7A5439]/15 overflow-hidden">
              <motion.div
                animate={{ width: `${progress}%` }}
                transition={{ type: 'spring', stiffness: 200, damping: 24 }}
                className="h-full rounded-full"
                style={{
                  background:
                    progress === 100
                      ? 'linear-gradient(90deg, #68d391, #38a169)'
                      : 'linear-gradient(90deg, #F4CB78, #E09F3E)',
                }}
              />
            </div>
            <span className={`text-[10px] md:text-[11px] font-extrabold font-['Nunito'] min-w-[26px] md:min-w-[30px] ${progress === 100 ? 'text-[#2F855A]' : 'text-[#6E4D36]'}`}>
              {progress}%
            </span>
            {progress === 100 && (
              <motion.span initial={{ scale: 0 }} animate={{ scale: 1, rotate: [0, -10, 10, 0] }} className="text-sm md:text-lg">
                🎉
              </motion.span>
            )}
          </motion.div>
        )}
      </div>

      {/* Mobile: clean vertically scrollable single-column stack (never mutates saved x, y coords) */}
      {isMobile ? (
        <div
          ref={viewportRef}
          className="board-scroll"
          style={{
            position: 'absolute',
            top: 40,
            left: 0,
            right: 0,
            bottom: 0,
            overflowY: 'auto',
            overflowX: 'hidden',
            WebkitOverflowScrolling: 'touch',
          }}
        >
          <div className="p-3 pb-24 flex flex-col gap-3">
            {children}
          </div>
        </div>
      ) : (
        /* Desktop: exact existing 2500x1500 pan/zoom canvas */
        <div
          ref={viewportRef}
          className="board-scroll"
          style={{
            position: 'absolute',
            top: 40,
            left: 0,
            right: 0,
            bottom: 0,
            overflow: 'auto',
            WebkitOverflowScrolling: 'touch',
          }}
        >
          <div
            ref={boardRef}
            style={{
              position: 'relative',
              width: 2500,
              height: 1500,
              zoom: scale,
              backgroundImage:
                `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32'%3E%3Cline x1='0' y1='31.5' x2='32' y2='31.5' stroke='rgba(160,125,92,0.11)' stroke-width='1'/%3E%3C/svg%3E")`,
            }}
          >
            {children}
          </div>
        </div>
      )}

      {/* Empty state overlay */}
      {totalNotes === 0 && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}
          className="absolute inset-0 top-10 flex flex-col items-center justify-center pointer-events-none z-[1]"
        >
          <motion.div animate={{ y: [0, -8, 0] }} transition={{ repeat: Infinity, duration: 3, ease: 'easeInOut' }}>
            <span className="text-4xl md:text-5xl">📌</span>
          </motion.div>
          <p className="font-['Patrick_Hand'] font-bold text-xl md:text-2xl text-[#9B7B5C] mt-3 mb-1">
            Your board is empty...
          </p>
          <p className="font-['Patrick_Hand'] text-base md:text-lg text-[#B5987B] m-0">
            Create a note and pin it here! ✨
          </p>
        </motion.div>
      )}

      {/* Sleek horizontal zoom pill (desktop only — hidden on mobile list mode) */}
      <div
        className="hidden md:flex absolute bottom-3.5 right-4 flex-row items-center gap-0.5 px-1.5 py-1 rounded-full z-30 border border-[#7A5439]/22 backdrop-blur-md"
        style={{
          background: 'rgba(248, 241, 229, 0.88)',
          boxShadow: '0 4px 16px rgba(45, 30, 18, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.7)',
        }}
      >
        <motion.button whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.9 }} onClick={() => setScale((s) => Math.max(s - 0.15, 0.4))} className={btnStyle} title="Zoom Out" aria-label="Zoom out">
          <ZoomOut size={15} />
        </motion.button>
        <span className="text-[11px] font-bold font-['Nunito'] text-[#5C3D28] min-w-[38px] text-center select-none tabular-nums">
          {Math.round(scale * 100)}%
        </span>
        <motion.button whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.9 }} onClick={() => setScale((s) => Math.min(s + 0.15, 2))} className={btnStyle} title="Zoom In" aria-label="Zoom in">
          <ZoomIn size={15} />
        </motion.button>
        <div className="w-px h-4 bg-[#7A5439]/20 mx-0.5" />
        <motion.button whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.9 }} onClick={() => setScale(1)} className={btnStyle} title="Reset View" aria-label="Reset zoom">
          <RefreshCcw size={13} />
        </motion.button>
      </div>
    </div>
  );
}