import { motion } from 'framer-motion';
import Fox from './Fox';
import BottleCompanion from './BottleCompanion';
import ArchiveChest from './ArchiveChest';
import LofiRadio from './LofiRadio';

// Soft elliptical dark contact shadow underneath every prop
function ContactShadow({ width, height = 8, opacity = 0.48 }) {
  return (
    <div
      className="pointer-events-none"
      style={{
        position: 'absolute',
        bottom: -4,
        left: '50%',
        transform: 'translateX(-50%)',
        width,
        height,
        borderRadius: '50%',
        background: `radial-gradient(ellipse at center, rgba(16, 8, 4, ${opacity}) 0%, rgba(16, 8, 4, ${opacity * 0.45}) 55%, transparent 80%)`,
        zIndex: 0,
      }}
    />
  );
}

// Rounded cream ceramic mug with small brown paw print & wooden coaster
function CoffeeCup({ isNight }) {
  const steamColor = isNight ? 'rgba(248, 232, 204, 0.45)' : 'rgba(130, 105, 85, 0.35)';
  return (
    <div className="relative" style={{ width: 46, height: 50 }}>
      <ContactShadow width={48} height={8} opacity={0.5} />
      {/* Steam wisps */}
      <div className="absolute" style={{ bottom: 44, left: 10 }}>
        <div className="animate-steam1 absolute rounded-full" style={{ width: 4, height: 10, background: steamColor, filter: 'blur(1px)' }} />
      </div>
      <div className="absolute" style={{ bottom: 44, left: 19 }}>
        <div className="animate-steam2 absolute rounded-full" style={{ width: 4, height: 12, background: steamColor, filter: 'blur(1px)' }} />
      </div>
      <div className="absolute" style={{ bottom: 44, left: 28 }}>
        <div className="animate-steam3 absolute rounded-full" style={{ width: 4, height: 8, background: steamColor, filter: 'blur(1px)' }} />
      </div>
      {/* Rounded ceramic mug body */}
      <div
        className="absolute"
        style={{
          width: 34, height: 30, bottom: 8, left: 4,
          background: 'linear-gradient(155deg, #FFF7EC 0%, #F0DEC6 65%, #DFC5A4 100%)',
          borderRadius: '6px 6px 12px 12px',
          border: '1.5px solid #B58C64',
          boxShadow: 'inset 0 2px 3px rgba(255,255,255,0.75)',
          zIndex: 2,
        }}
      >
        {/* Warm coffee surface rim */}
        <div
          className="absolute"
          style={{
            top: 2, left: 3, right: 3, height: 6,
            borderRadius: '50%',
            background: 'linear-gradient(180deg, #9C6640 0%, #6B3E22 100%)',
          }}
        />
        {/* Cute brown paw print on front of mug */}
        <svg
          width="14"
          height="13"
          viewBox="0 0 14 13"
          className="absolute"
          style={{ bottom: 5, left: '50%', transform: 'translateX(-50%)', opacity: 0.78 }}
        >
          <ellipse cx="7" cy="9" rx="3.4" ry="2.6" fill="#8C5E3C" />
          <circle cx="3.2" cy="5.4" r="1.4" fill="#8C5E3C" />
          <circle cx="5.7" cy="3.6" r="1.4" fill="#8C5E3C" />
          <circle cx="8.5" cy="3.6" r="1.4" fill="#8C5E3C" />
          <circle cx="11" cy="5.4" r="1.4" fill="#8C5E3C" />
        </svg>
      </div>
      {/* Rounded handle */}
      <div
        className="absolute rounded-full"
        style={{
          width: 12, height: 15, bottom: 16, left: 33,
          border: '3.5px solid #EBD6BA',
          boxShadow: '0 0 0 1px #B58C64',
          background: 'transparent',
          zIndex: 1,
        }}
      />
      {/* Wooden coaster */}
      <div
        className="absolute"
        style={{
          width: 44, height: 8, bottom: 1, left: 0,
          borderRadius: 999,
          background: 'linear-gradient(180deg, #D9B48F 0%, #A97A50 100%)',
          border: '1.5px solid #754E2E',
          boxShadow: 'inset 0 1px 2px rgba(255,245,225,0.45)',
          zIndex: 1,
        }}
      />
    </div>
  );
}

// Rounded charcoal laptop lid with 3 soft horizontal bars (green, amber, coral-pink)
function Laptop({ timerMode, timeLeft, onToggleTimer }) {
  return (
    <div className="relative" style={{ width: 116, height: 68 }}>
      <ContactShadow width={120} height={10} opacity={0.55} />
      <div
        className="absolute rounded-xl flex flex-col items-center justify-center cursor-pointer transition-transform duration-200 hover:-translate-y-0.5"
        onClick={onToggleTimer}
        style={{
          width: 106, height: 58, top: 0, left: 5,
          background: 'linear-gradient(145deg, #323640 0%, #1F222A 100%)',
          border: '3px solid #4E5462',
          overflow: 'hidden',
          boxShadow: timerMode
            ? '0 0 22px rgba(244, 203, 120, 0.45), 0 0 12px rgba(236, 72, 153, 0.35)'
            : 'inset 0 1px 2px rgba(255,255,255,0.14), 0 0 18px rgba(244, 203, 120, 0.1)',
          zIndex: 2,
        }}
        title={timerMode ? 'Click to stop Pomodoro timer' : 'Start Pomodoro Focus Timer'}
      >
        {timerMode ? (
          <div className="text-center font-bold" style={{ color: '#fbcfe8', textShadow: '0 0 6px rgba(244,114,182,0.8)' }}>
            <div style={{ fontSize: 20, lineHeight: 1 }}>{timeLeft}</div>
            <div style={{ fontSize: 7, color: '#f472b6', marginTop: 2, letterSpacing: 1.2 }}>FOCUS</div>
          </div>
        ) : (
          <div className="flex flex-col justify-center gap-2 px-4 w-full h-full">
            <div className="h-2.5 rounded-full" style={{ background: 'linear-gradient(90deg, #6EE7B7 0%, #4ADE80 100%)', width: '66%', opacity: 0.92 }} />
            <div className="h-2.5 rounded-full" style={{ background: 'linear-gradient(90deg, #FDE08A 0%, #E6A94B 100%)', width: '48%', opacity: 0.92 }} />
            <div className="h-2.5 rounded-full" style={{ background: 'linear-gradient(90deg, #FDA4AF 0%, #E87A86 100%)', width: '76%', opacity: 0.9 }} />
            <div className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 bg-black/45 transition-opacity">
              <span style={{ fontSize: 20 }}>⏱️</span>
            </div>
          </div>
        )}
      </div>
      {/* Laptop base lip */}
      <div
        className="absolute"
        style={{
          width: 116, height: 10, bottom: 2, left: 0,
          background: 'linear-gradient(180deg, #5A6070 0%, #343944 100%)',
          borderRadius: '3px 3px 7px 7px',
          border: '1.5px solid #262A32',
          zIndex: 3,
        }}
      />
    </div>
  );
}

// Rounded 3-segment cactus in terracotta pot
function PlantPot() {
  return (
    <div className="relative" style={{ width: 52, height: 64 }}>
      <ContactShadow width={46} height={8} opacity={0.48} />
      {/* Left plump arm */}
      <div
        className="absolute"
        style={{
          width: 17, height: 24, bottom: 26, left: 3,
          background: 'linear-gradient(145deg, #86C85A 0%, #4F8F34 100%)',
          borderRadius: '10px 10px 6px 10px',
          transform: 'rotate(-24deg)',
          border: '1.5px solid #3D7127',
          zIndex: 1,
        }}
      />
      {/* Right plump arm */}
      <div
        className="absolute"
        style={{
          width: 17, height: 24, bottom: 26, right: 3,
          background: 'linear-gradient(215deg, #98D66B 0%, #529436 100%)',
          borderRadius: '10px 10px 10px 6px',
          transform: 'rotate(24deg)',
          border: '1.5px solid #3D7127',
          zIndex: 1,
        }}
      />
      {/* Center taller cactus dome */}
      <div
        className="absolute"
        style={{
          width: 24, height: 34, bottom: 25, left: 14,
          background: 'linear-gradient(160deg, #A3DE76 0%, #5DA43B 68%, #47842C 100%)',
          borderRadius: '13px 13px 8px 8px',
          border: '1.5px solid #3D7127',
          boxShadow: 'inset 2px 2px 5px rgba(255,255,220,0.35)',
          zIndex: 2,
        }}
      >
        {/* Subtle vertical ridge highlight */}
        <div
          className="absolute"
          style={{
            top: 5, bottom: 5, left: '50%', transform: 'translateX(-50%)',
            width: 1.5, borderRadius: 999,
            background: 'rgba(255, 255, 220, 0.25)',
          }}
        />
      </div>
      {/* Terracotta pot body */}
      <div
        className="absolute"
        style={{
          width: 38, height: 22, bottom: 0, left: 7,
          background: 'linear-gradient(160deg, #F27D68 0%, #CF4F3B 100%)',
          borderRadius: '3px 3px 9px 9px',
          border: '1.5px solid #963628',
          clipPath: 'polygon(0% 0%, 100% 0%, 88% 100%, 12% 100%)',
          zIndex: 3,
        }}
      />
      {/* Pot rim lip */}
      <div
        className="absolute"
        style={{
          width: 44, height: 8, bottom: 19, left: 4,
          borderRadius: 4,
          background: 'linear-gradient(180deg, #F9927E 0%, #D95A45 100%)',
          border: '1.5px solid #963628',
          zIndex: 4,
        }}
      />
    </div>
  );
}

// 4 thick, tightly-stacked rounded hardcover books (sage green, blue, pink, cream)
function Books() {
  const stack = [
    { color: 'linear-gradient(180deg, #FBF2D8 0%, #E3CFA0 100%)', border: '#B29662', width: 42, height: 14 }, // Cream (bottom)
    { color: 'linear-gradient(180deg, #F79AA6 0%, #DB6B7B 100%)', border: '#A34252', width: 42, height: 14 }, // Pink
    { color: 'linear-gradient(180deg, #79C7EA 0%, #4A9BC2 100%)', border: '#2D6B8E', width: 42, height: 14 }, // Blue
    { color: 'linear-gradient(180deg, #527D60 0%, #3B5E46 100%)', border: '#2D4735', width: 40, height: 14 }, // Forest/sage green (top)
  ];
  return (
    <div className="relative flex flex-col-reverse items-center" style={{ width: 44, height: 56 }}>
      <ContactShadow width={48} height={8} opacity={0.5} />
      {stack.map((book, i) => (
        <div
          key={i}
          className="relative"
          style={{
            width: book.width,
            height: book.height,
            background: book.color,
            borderRadius: 5,
            border: `1.5px solid ${book.border}`,
            boxShadow: 'inset 0 2px 2px rgba(255,255,255,0.42), inset -4px 0 0 rgba(255,250,235,0.28)',
            marginTop: i === stack.length - 1 ? 0 : -1,
            zIndex: i + 1,
          }}
        >
          {/* Subtle spine ridge line */}
          <div
            className="absolute"
            style={{
              left: 6, top: 2, bottom: 2, width: 1.5,
              borderRadius: 999,
              background: 'rgba(255,255,255,0.32)',
            }}
          />
        </div>
      ))}
    </div>
  );
}

// Slightly larger matte charcoal Desk Lamp aimed toward the fox & laptop
// Strictly ON only in Theme 3 (Cozy Night / mood === 'magical'); OFF in Themes 1, 2, and 4.
function DeskLamp({ isNight }) {
  return (
    <div className="relative" style={{ width: 72, height: 102 }}>
      <ContactShadow width={46} height={9} opacity={0.55} />

      {/* Warm amber light cone ONLY when Theme 3 (Night) is active */}
      {isNight && (
        <div
          className="absolute pointer-events-none"
          style={{
            top: 22,
            left: 34,
            width: 215,
            height: 128,
            background:
              'radial-gradient(ellipse at 14% 12%, rgba(254, 240, 138, 0.42) 0%, rgba(244, 203, 120, 0.24) 32%, rgba(244, 203, 120, 0.08) 62%, transparent 82%)',
            clipPath: 'polygon(8% 0%, 28% 0%, 100% 96%, 4% 100%)',
            filter: 'blur(4px)',
            zIndex: 1,
          }}
        />
      )}

      {/* Base plate */}
      <div
        className="absolute"
        style={{
          width: 38, height: 8, bottom: 0, left: 6,
          background: 'linear-gradient(180deg, #434852 0%, #23262E 100%)',
          borderRadius: '8px 8px 3px 3px',
          border: '1.5px solid #1B1E24',
          zIndex: 3,
        }}
      />
      {/* Accent collar ring (warm amber in night; muted bronze/slate when off) */}
      <div
        className="absolute transition-colors duration-300"
        style={{
          width: 12, height: 14, bottom: 14, left: 19,
          borderRadius: 4,
          background: isNight
            ? 'linear-gradient(180deg, #FDE08A 0%, #D9822B 100%)'
            : 'linear-gradient(180deg, #948470 0%, #64584B 100%)',
          border: isNight ? '1px solid #8A4A10' : '1px solid #423930',
          zIndex: 3,
        }}
      />
      {/* Lamp arm */}
      <svg className="absolute" style={{ bottom: 6, left: 2, zIndex: 2 }} width="66" height="88" viewBox="0 0 66 88">
        <path
          d="M23 82 L23 36 Q23 16 42 12"
          fill="none"
          stroke="#2E323B"
          strokeWidth="6.5"
          strokeLinecap="round"
        />
        <path
          d="M23 82 L23 36 Q23 16 42 12"
          fill="none"
          stroke="#4F5664"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity="0.55"
        />
      </svg>
      {/* Matte charcoal shade angled right toward the laptop & fox */}
      <div
        className="absolute flex justify-center"
        style={{
          width: 42, height: 24, top: 8, left: 26,
          background: 'linear-gradient(155deg, #454B57 0%, #272B33 65%, #1A1D23 100%)',
          borderRadius: '20px 20px 6px 6px',
          transform: 'rotate(-26deg)',
          transformOrigin: 'top center',
          border: '1.5px solid #171A20',
          boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.16)',
          zIndex: 5,
        }}
      >
        {/* Bulb: glowing warm amber in Theme 3 ONLY; unlit dark muted glass otherwise */}
        <div
          className={`absolute ${isNight ? 'lamp-glow' : ''}`}
          style={{
            width: 24, height: 9, bottom: -4,
            background: isNight
              ? 'radial-gradient(ellipse at 50% 30%, #FFFBEB 0%, #FDE047 55%, #F59E0B 100%)'
              : 'linear-gradient(180deg, #64748B 0%, #475569 100%)',
            borderRadius: '0 0 12px 12px',
            boxShadow: isNight
              ? '0 4px 16px rgba(254, 240, 138, 0.85)'
              : 'none',
            transition: 'background 0.3s ease, box-shadow 0.3s ease',
          }}
        />
      </div>
    </div>
  );
}

export default function CozyDesk({ mascotState, timerMode, timeLeft, onToggleTimer, mood, onSendBottle, archivedCount, onOpenArchive }) {
  const isNight = mood === 'magical';

  return (
    <div className="absolute bottom-0 left-0 right-0 flex justify-center items-end pointer-events-none z-10 overflow-hidden md:overflow-visible">
      {/* MOBILE COMPACT BOTTOM DOCK (< 768px) with safe-area padding */}
      <div
        className="flex md:hidden w-full pointer-events-auto border-t border-amber-200/15 backdrop-blur-md transition-colors duration-300"
        style={{
          background: 'var(--color-wood-front)',
          boxShadow: '0 -8px 24px rgba(0, 0, 0, 0.25)',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        <div className="w-full flex items-center justify-around gap-2 px-3 py-2 overflow-x-auto no-scrollbar">
          {/* Archive Chest */}
          <div className="flex flex-col items-center justify-center shrink-0 min-w-[48px] touch-manipulation">
            <div className="scale-[0.72] origin-center -my-1">
              <ArchiveChest archivedCount={archivedCount} onOpen={onOpenArchive} />
            </div>
          </div>

          {/* Message in a Bottle */}
          <div className="flex flex-col items-center justify-center shrink-0 min-w-[44px] touch-manipulation">
            <div className="scale-[0.82] origin-center -my-1">
              <BottleCompanion onSend={onSendBottle} />
            </div>
          </div>

          {/* Center Timer Trigger (keeps Fox vibe + Pomodoro timer accessible) */}
          <button
            onClick={onToggleTimer}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-amber-200/25 shrink-0 cursor-pointer touch-manipulation"
            style={{
              background: timerMode
                ? 'linear-gradient(135deg, rgba(244,203,120,0.32) 0%, rgba(236,72,153,0.28) 100%)'
                : 'rgba(27, 28, 43, 0.72)',
              color: '#F8F1E5',
              minHeight: 40,
            }}
            title={timerMode ? 'Click to stop Pomodoro timer' : 'Start Pomodoro Focus Timer'}
          >
            <span className="text-base leading-none">{timerMode ? '⏱️' : '🦊'}</span>
            <span className="text-xs font-bold font-['Nunito'] tabular-nums">
              {timerMode ? timeLeft : 'Focus'}
            </span>
          </button>

          {/* Lofi Radio */}
          <div className="flex flex-col items-center justify-center shrink-0 min-w-[48px] touch-manipulation">
            <div className="scale-[0.68] origin-center -my-2">
              <LofiRadio />
            </div>
          </div>
        </div>
      </div>

      {/* DESKTOP COMPACT CENTERED WOODEN DESK (>= 768px) — unchanged */}
      <div className="hidden md:flex relative items-end w-[min(92vw,1080px)]">
        {/* Soft drop shadow around finished wooden desk against the wall */}
        <div
          className="absolute left-3 right-3 pointer-events-none rounded-2xl"
          style={{
            bottom: 0,
            height: 86,
            boxShadow: '0 16px 40px rgba(0, 0, 0, 0.55), 0 -10px 28px rgba(0, 0, 0, 0.25)',
          }}
        />

        {/* Theme-matched top desk bevel lip with finished rounded ends */}
        <div
          className="absolute bottom-[62px] left-0 right-0 rounded-t-xl pointer-events-auto transition-colors duration-300"
          style={{
            height: 26,
            background: 'var(--color-wood-top)',
            borderTop: '2px solid rgba(255, 232, 200, 0.3)',
            borderLeft: '2px solid rgba(255, 220, 180, 0.16)',
            borderRight: '2px solid rgba(25, 12, 6, 0.35)',
            borderBottom: '2px solid var(--color-wood-dark)',
            boxShadow: '0 -6px 20px rgba(0,0,0,0.18), inset 0 2px 3px rgba(255,220,180,0.18)',
          }}
        />

        {/* Shadow line directly beneath the top lip */}
        <div
          className="absolute left-1 right-1 pointer-events-none"
          style={{
            bottom: 54,
            height: 8,
            background: 'linear-gradient(180deg, rgba(16, 8, 4, 0.48) 0%, transparent 100%)',
            zIndex: 2,
          }}
        />

        {/* Theme-matched wood front panel with finished rounded bottom edges */}
        <div
          className="absolute left-0 right-0 rounded-b-xl transition-colors duration-300"
          style={{
            height: 62,
            bottom: 0,
            background: 'var(--color-wood-front)',
            borderLeft: '2px solid rgba(255, 210, 165, 0.08)',
            borderRight: '2px solid rgba(15, 7, 3, 0.35)',
            boxShadow: 'inset 0 1px 0 rgba(255,210,165,0.08)',
          }}
        />

        {/* Centered recessed drawer panel with small round pull/keyhole */}
        <div
          className="absolute rounded-md"
          style={{
            width: 72,
            height: 22,
            bottom: 20,
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'var(--color-drawer-bg)',
            border: '1.5px solid var(--color-wood-dark)',
            boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.38), 0 1px 0 rgba(255,210,165,0.12)',
          }}
        >
          <div
            className="absolute rounded-full"
            style={{
              width: 8,
              height: 8,
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              background: 'radial-gradient(circle at 35% 35%, #5A3A24 0%, #1F1108 80%)',
              border: '1px solid #6E4930',
            }}
          />
        </div>

        {/* Items resting on desk (tighter balanced spacing) */}
        <div className="relative w-full flex justify-between items-end px-6 md:px-10 pointer-events-auto pb-[82px]">
          {/* Ambient warm glow under laptop/fox area — ONLY in Night theme (Theme 3) */}
          {isNight && (
            <div
              className="absolute pointer-events-none"
              style={{
                left: '50%',
                bottom: 62,
                transform: 'translateX(-50%)',
                width: 300,
                height: 150,
                background:
                  'radial-gradient(ellipse at 50% 80%, rgba(244, 203, 120, 0.18) 0%, rgba(167, 139, 250, 0.05) 48%, transparent 75%)',
                filter: 'blur(8px)',
              }}
            />
          )}

          {/* LEFT: Cactus -> Books -> Archive Chest */}
          <div className="flex items-end gap-3 md:gap-4">
            <PlantPot />
            <Books />
            <div className="relative transition-transform duration-200 hover:-translate-y-0.5" title="Open Archive Chest">
              <ContactShadow width={64} height={8} opacity={0.5} />
              <ArchiveChest archivedCount={archivedCount} onOpen={onOpenArchive} />
            </div>
          </div>

          {/* CENTER: Desk Lamp right next to Fox + Laptop */}
          <div className="relative flex items-end gap-2 md:gap-3">
            <div className="flex-shrink-0">
              <DeskLamp isNight={isNight} />
            </div>
            <div className="relative flex flex-col items-center">
              <motion.div className="animate-float" style={{ transformOrigin: 'bottom center', zIndex: 2, marginBottom: -14 }}>
                <Fox mascotState={mascotState} mood={mood} />
              </motion.div>
              <div style={{ zIndex: 3 }}>
                <Laptop timerMode={timerMode} timeLeft={timeLeft} onToggleTimer={onToggleTimer} />
              </div>
            </div>
          </div>

          {/* RIGHT: Message Bottle -> Paw Mug -> Vintage Radio */}
          <div className="flex items-end gap-3 md:gap-5" style={{ pointerEvents: 'auto' }}>
            <div className="relative transition-transform duration-200 hover:-translate-y-0.5" title="Message in a Bottle">
              <ContactShadow width={32} height={7} opacity={0.48} />
              <BottleCompanion onSend={onSendBottle} />
            </div>
            <CoffeeCup isNight={isNight} />
            <div className="relative transition-transform duration-200 hover:-translate-y-0.5" title="Open Lofi Radio">
              <ContactShadow width={62} height={8} opacity={0.52} />
              <LofiRadio />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}