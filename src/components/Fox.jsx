// Cute CSS fox mascot with animation states
// states: 'idle', 'working', 'celebrating'
export default function Fox({ mascotState = 'idle' }) {
  const isWorking = mascotState === 'working';
  const isCelebrating = mascotState === 'celebrating';

  return (
    <div className="relative select-none" style={{ width: 150, height: 118 }}>
      {/* Confetti / Hearts for celebrating state */}
      {isCelebrating && (
        <div style={{ position: 'absolute', top: -30, left: 0, right: 0, display: 'flex', justifyContent: 'center', zIndex: 12 }}>
          <div className="animate-confetti" style={{ fontSize: 24 }}>💖</div>
          <div className="animate-confetti" style={{ fontSize: 20, animationDelay: '0.2s', marginLeft: 15 }}>✨</div>
          <div className="animate-confetti" style={{ fontSize: 18, animationDelay: '0.4s', marginRight: 20 }}>🎉</div>
        </div>
      )}

      {/* ── 3 Floating Yellow-Amber Exclamation Sparks (\|/) above-left of head ── */}
      <div
        className="animate-spark absolute pointer-events-none"
        style={{ top: 14, left: 2, width: 32, height: 34, transformOrigin: 'bottom right', zIndex: 11 }}
      >
        <div
          style={{
            position: 'absolute', top: 0, left: 10, width: 6, height: 14,
            borderRadius: 999,
            background: '#F4CB78',
            transform: 'rotate(-26deg)',
          }}
        />
        <div
          style={{
            position: 'absolute', top: 11, left: 2, width: 5.5, height: 16,
            borderRadius: 999,
            background: '#F4CB78',
            transform: 'rotate(-68deg)',
          }}
        />
        <div
          style={{
            position: 'absolute', top: 23, left: 5, width: 11, height: 5.5,
            borderRadius: 999,
            background: '#F4CB78',
            transform: 'rotate(-16deg)',
          }}
        />
      </div>

      {/* ── Fluffy Cream-Tipped Tail curving to the right ── */}
      <div
        style={{
          position: 'absolute', width: 54, height: 36, bottom: 14, right: 0,
          background: 'linear-gradient(145deg, #F06A22 0%, #C94912 100%)',
          borderRadius: '65% 85% 45% 45%', transform: 'rotate(-24deg)', zIndex: 0,
          boxShadow: 'inset 0 2px 6px rgba(255, 180, 120, 0.35)',
        }}
      />
      <div
        style={{
          position: 'absolute', width: 22, height: 22, bottom: 18, right: 1,
          background: 'linear-gradient(135deg, #FFF9F0 0%, #F3DEC8 100%)',
          borderRadius: '55% 75% 45% 55%', transform: 'rotate(-18deg)', zIndex: 1,
        }}
      />

      {/* ── Body ── */}
      <div
        style={{
          position: 'absolute', width: 88, height: 60, bottom: 6, left: 26,
          background: 'linear-gradient(165deg, #F26E24 0%, #D95117 65%, #B83D0D 100%)',
          borderRadius: '48% 48% 36% 36%', zIndex: 2,
          boxShadow: 'inset 0 3px 8px rgba(255, 190, 130, 0.3)',
        }}
      />
      {/* Cream belly/chest */}
      <div
        style={{
          position: 'absolute', width: 48, height: 38, bottom: 10, left: 46,
          background: 'linear-gradient(180deg, #FFF7EC 0%, #F6E0C8 100%)',
          borderRadius: '50%', zIndex: 3,
        }}
      />

      {/* ── Head Wrapper (for shake and curious animations) ── */}
      <div
        className={mascotState === 'shake' ? 'animate-head-shake' : ''}
        style={{
          position: 'absolute', inset: 0, zIndex: 10,
          transform: mascotState === 'curious' ? 'rotate(-10deg) translateX(-5px)' : 'none',
          transformOrigin: '70px 72px',
          transition: 'transform 0.3s ease',
        }}
      >
        {/* ── Ears ── */}
        <div style={{
          position: 'absolute', width: 28, height: 34, bottom: 88, left: 36,
          background: 'linear-gradient(160deg, #F26E24 0%, #CC4612 100%)',
          borderRadius: '60% 60% 25% 25% / 85% 85% 20% 20%',
          transform: 'rotate(-14deg)', zIndex: 3,
        }} />
        <div style={{
          position: 'absolute', width: 15, height: 22, bottom: 91, left: 42,
          background: 'linear-gradient(180deg, #FBC2C2 0%, #F18E8E 100%)',
          borderRadius: '55% 55% 25% 25% / 85% 85% 20% 20%',
          transform: 'rotate(-14deg)', zIndex: 4,
        }} />

        <div style={{
          position: 'absolute', width: 28, height: 34, bottom: 88, left: 76,
          background: 'linear-gradient(200deg, #F26E24 0%, #CC4612 100%)',
          borderRadius: '60% 60% 25% 25% / 85% 85% 20% 20%',
          transform: 'rotate(14deg)', zIndex: 3,
        }} />
        <div style={{
          position: 'absolute', width: 15, height: 22, bottom: 91, left: 83,
          background: 'linear-gradient(180deg, #FBC2C2 0%, #F18E8E 100%)',
          borderRadius: '55% 55% 25% 25% / 85% 85% 20% 20%',
          transform: 'rotate(14deg)', zIndex: 4,
        }} />

        {/* ── Rounded Head ── */}
        <div
          style={{
            position: 'absolute', width: 72, height: 58, bottom: 52, left: 34,
            background: 'linear-gradient(160deg, #F5772E 0%, #DE561A 65%, #C44410 100%)',
            borderRadius: '52% 52% 45% 45%', zIndex: 4,
            boxShadow: 'inset 0 3px 8px rgba(255, 200, 150, 0.32)',
          }}
        />

        {/* ── Muzzle & Nose ── */}
        <div style={{
          position: 'absolute', width: 38, height: 22, bottom: 59, left: 51,
          background: 'linear-gradient(180deg, #FFF9F0 0%, #F4DFC7 100%)',
          borderRadius: '50%', zIndex: 5,
        }} />
        <div style={{
          position: 'absolute', width: 12, height: 8, bottom: 75, left: 64,
          background: 'linear-gradient(180deg, #422618 0%, #24130B 100%)',
          borderRadius: '50%', zIndex: 6,
        }} />

        {/* Eyes (blink in idle, wide in celebrate) */}
        <div style={{ position: 'absolute', width: 15, height: isCelebrating ? 16 : 15, bottom: 82, left: 45, background: '#FFFDFB', borderRadius: '50%', zIndex: 5, boxShadow: 'inset 0 -1px 2px rgba(0,0,0,0.08)' }} />
        <div style={{ position: 'absolute', width: 10.5, height: isCelebrating ? 11.5 : 11, bottom: 84, left: 47.5, background: '#1A0E08', borderRadius: '50%', zIndex: 6, animation: !isWorking && !isCelebrating && mascotState !== 'curious' ? 'blink 4s ease-in-out infinite' : 'none' }} />
        <div style={{ position: 'absolute', width: 4, height: 4, bottom: 89, left: 49, background: '#FFFFFF', borderRadius: '50%', zIndex: 7 }} />

        <div style={{ position: 'absolute', width: 15, height: isCelebrating ? 16 : 15, bottom: 82, left: 80, background: '#FFFDFB', borderRadius: '50%', zIndex: 5, boxShadow: 'inset 0 -1px 2px rgba(0,0,0,0.08)' }} />
        <div style={{ position: 'absolute', width: 10.5, height: isCelebrating ? 11.5 : 11, bottom: 84, left: 82, background: '#1A0E08', borderRadius: '50%', zIndex: 6, animation: !isWorking && !isCelebrating && mascotState !== 'curious' ? 'blink 4s ease-in-out 0.2s infinite' : 'none' }} />
        <div style={{ position: 'absolute', width: 4, height: 4, bottom: 89, left: 83.5, background: '#FFFFFF', borderRadius: '50%', zIndex: 7 }} />

        {/* Blush cheeks */}
        <div style={{ position: 'absolute', width: 12, height: 6.5, bottom: 72, left: 39, background: 'rgba(255, 130, 100, 0.32)', borderRadius: '50%', zIndex: 5 }} />
        <div style={{ position: 'absolute', width: 12, height: 6.5, bottom: 72, left: 89, background: 'rgba(255, 130, 100, 0.32)', borderRadius: '50%', zIndex: 5 }} />

        {/* Mouth */}
        <div style={{
          position: 'absolute', bottom: isCelebrating ? 62 : 64, left: 63, zIndex: 6,
          width: 14, height: isCelebrating ? 8 : 5,
          borderBottom: mascotState === 'shake' ? '2px solid transparent' : '2px solid #7A4226',
          borderRadius: mascotState === 'shake' ? '50%' : '0 0 50% 50%',
          backgroundColor: isCelebrating || mascotState === 'shake' ? '#7A4226' : 'transparent',
          transform: mascotState === 'shake' ? 'scaleY(0.5) translateY(4px)' : 'none',
        }} />
      </div>

      {/* ── Crisp White Collar & Blue Tie ── */}
      <div style={{ position: 'absolute', bottom: 44, left: 50, width: 18, height: 14, background: '#FFFDF8', borderRadius: '2px 2px 3px 10px', transform: 'rotate(12deg)', zIndex: 4 }} />
      <div style={{ position: 'absolute', bottom: 44, left: 72, width: 18, height: 14, background: '#FFFDF8', borderRadius: '2px 2px 10px 3px', transform: 'rotate(-12deg)', zIndex: 4 }} />
      <div style={{
        position: 'absolute', bottom: 26, left: 65, width: 10, height: 22,
        background: 'linear-gradient(180deg, #5B92EC 0%, #2C5FC4 100%)',
        borderRadius: '2px 2px 5px 5px', zIndex: 5,
        clipPath: 'polygon(20% 0%, 80% 0%, 100% 78%, 50% 100%, 0% 78%)',
      }} />
      <div style={{
        position: 'absolute', bottom: 46, left: 63, width: 14, height: 8,
        background: '#3B72D4', borderRadius: 3, zIndex: 6,
      }} />

      {/* ── Rounded Fox Paws resting naturally on top of the laptop lid ── */}
      <div
        className={isWorking ? 'animate-type-left' : mascotState === 'wave' ? 'animate-wave-arm' : ''}
        style={{
          position: 'absolute', width: 28, height: 22, bottom: isCelebrating ? 28 : 4, left: 18,
          background: 'linear-gradient(180deg, #F06A22 0%, #B83D0D 100%)',
          borderRadius: '14px 14px 10px 10px',
          transform: isCelebrating ? 'rotate(-32deg)' : mascotState === 'wave' ? 'rotate(35deg)' : 'rotate(-10deg)',
          transformOrigin: 'center bottom', zIndex: 12,
          boxShadow: 'inset 0 2px 4px rgba(255, 190, 140, 0.35), 0 3px 6px rgba(0,0,0,0.2)',
          transition: 'all 0.2s ease',
        }}
      />
      <div
        className={isWorking ? 'animate-type-right' : ''}
        style={{
          position: 'absolute', width: 28, height: 22, bottom: isCelebrating ? 28 : 4, right: 22,
          background: 'linear-gradient(180deg, #F06A22 0%, #B83D0D 100%)',
          borderRadius: '14px 14px 10px 10px',
          transform: isCelebrating ? 'rotate(32deg)' : 'rotate(10deg)',
          transformOrigin: 'center bottom', zIndex: 12,
          boxShadow: 'inset 0 2px 4px rgba(255, 190, 140, 0.35), 0 3px 6px rgba(0,0,0,0.2)',
          transition: 'all 0.2s ease',
        }}
      />
    </div>
  );
}
