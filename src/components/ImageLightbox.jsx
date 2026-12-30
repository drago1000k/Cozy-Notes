import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';

export default function ImageLightbox({ images = [], index = 0, isOpen, onClose, onChangeIndex }) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowLeft' && images.length > 1) {
        onChangeIndex((index - 1 + images.length) % images.length);
      } else if (e.key === 'ArrowRight' && images.length > 1) {
        onChangeIndex((index + 1) % images.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, images.length, index, onClose, onChangeIndex]);

  if (typeof document === 'undefined') return null;

  const currentImage = images[index];

  return createPortal(
    <AnimatePresence>
      {isOpen && currentImage && (
        <motion.div
          key="image-lightbox-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-[120] flex items-center justify-center p-4"
          style={{
            background: 'rgba(10, 11, 20, 0.88)',
            backdropFilter: 'blur(6px)',
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Image preview"
        >
          {/* Close button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            aria-label="Close image preview"
            className="absolute top-4 right-4 w-10 h-10 rounded-full flex items-center justify-center cursor-pointer border-0 touch-manipulation transition-opacity hover:opacity-85"
            style={{
              background: 'rgba(255, 255, 255, 0.16)',
              color: '#FFFFFF',
            }}
          >
            <X size={20} />
          </button>

          {/* Counter */}
          {images.length > 1 && (
            <div
              className="absolute top-5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-xs font-bold font-['Nunito'] tabular-nums"
              style={{
                background: 'rgba(255, 255, 255, 0.14)',
                color: '#F8F1E5',
              }}
            >
              {index + 1} / {images.length}
            </div>
          )}

          {/* Previous button */}
          {images.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChangeIndex((index - 1 + images.length) % images.length);
              }}
              aria-label="Previous image"
              className="absolute left-3 sm:left-6 w-10 h-10 rounded-full flex items-center justify-center cursor-pointer border-0 touch-manipulation transition-opacity hover:opacity-85"
              style={{
                background: 'rgba(255, 255, 255, 0.16)',
                color: '#FFFFFF',
              }}
            >
              <ChevronLeft size={22} />
            </button>
          )}

          {/* Full image */}
          <motion.img
            key={currentImage.id || currentImage.url}
            src={currentImage.url}
            alt="Note attachment"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="max-w-[92vw] max-h-[84dvh] rounded-xl object-contain select-none"
            style={{
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.5)',
            }}
          />

          {/* Next button */}
          {images.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChangeIndex((index + 1) % images.length);
              }}
              aria-label="Next image"
              className="absolute right-3 sm:right-6 w-10 h-10 rounded-full flex items-center justify-center cursor-pointer border-0 touch-manipulation transition-opacity hover:opacity-85"
              style={{
                background: 'rgba(255, 255, 255, 0.16)',
                color: '#FFFFFF',
              }}
            >
              <ChevronRight size={22} />
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
