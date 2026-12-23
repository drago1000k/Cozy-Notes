import { motion } from 'framer-motion';

const MOODS = [
  { id: 'clear', icon: '☀️', label: 'Afternoon' },
  { id: 'rainy', icon: '🌧️', label: 'Daylight' },
  { id: 'magical', icon: '✨', label: 'Cozy Night' },
  { id: 'cloudy', icon: '☁️', label: 'Misty' },
];

export default function MoodSelector({ currentMood, onSelectMood }) {
  return (
    <div
      className="flex items-center gap-1 md:gap-1.5 px-2 py-1 md:px-2.5 md:py-1 rounded-full backdrop-blur-sm transition-colors duration-300"
      style={{
        background: 'var(--color-pill-bg)',
        border: '1px solid var(--color-pill-border)',
      }}
    >
      <span
        className="hidden sm:inline text-xs font-semibold tracking-wide font-['Nunito'] mr-1 select-none transition-colors duration-300"
        style={{ color: 'var(--color-nav-text)' }}
      >
        Mood
      </span>
      {MOODS.map((mood) => {
        const isActive = currentMood === mood.id;
        return (
          <motion.button
            key={mood.id}
            type="button"
            whileHover={{ scale: 1.12 }}
            whileTap={{ scale: 0.92 }}
            onClick={() => onSelectMood(mood.id)}
            title={mood.label}
            aria-label={`Switch mood to ${mood.label}`}
            aria-pressed={isActive}
            className="relative w-7 h-7 rounded-full flex items-center justify-center cursor-pointer border-0 bg-transparent transition-opacity duration-200"
            style={{
              fontSize: 14,
              opacity: isActive ? 1 : 0.65,
            }}
          >
            {isActive && (
              <motion.span
                layoutId="active-mood-ring"
                transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                className="absolute inset-0 rounded-full pointer-events-none"
                style={{
                  background: 'var(--color-mood-active-bg)',
                  boxShadow: 'inset 0 0 0 1.5px var(--color-mood-active-ring), 0 0 10px var(--color-mood-active-bg)',
                }}
              />
            )}
            <span className="relative z-10 leading-none">{mood.icon}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
