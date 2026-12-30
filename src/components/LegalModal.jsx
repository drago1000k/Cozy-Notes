import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

const CONTENT = {
  terms: {
    title: 'Terms of Service',
    updated: 'Last updated: December 2026',
    sections: [
      {
        heading: '1. Using Cozy Notes',
        body: 'Cozy Notes is a personal sticky-note and reminder workspace. You agree to use the service lawfully and respectfully, and not to abuse uploads, authentication, or feedback endpoints.',
      },
      {
        heading: '2. Your Account',
        body: 'You are responsible for keeping your sign-in credentials secure. Choose a unique username following our lowercase format (a-z, 0-9, _) without impersonating others.',
      },
      {
        heading: '3. Content & Image Attachments',
        body: 'You retain ownership of the notes, checklists, and images you store in Cozy Notes. Attached images are compressed and hosted via Cloudinary; do not upload illegal or harmful content.',
      },
      {
        heading: '4. Service Availability',
        body: 'Cozy Notes is provided as-is without warranties of uninterrupted availability. We may update features or retire unused infrastructure as the app evolves.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    updated: 'Last updated: December 2026',
    sections: [
      {
        heading: '1. Account Data We Store',
        body: 'We store your email address, chosen username, and terms acceptance timestamp in Firebase Authentication and Cloud Firestore solely to let you sign in and personalize your workspace.',
      },
      {
        heading: '2. Notes & Reminders',
        body: 'Your sticky notes, checklists, reminder times, and theme preferences are stored in Firestore under your account so they sync across your devices.',
      },
      {
        heading: '3. Image Storage (Cloudinary)',
        body: 'Images you attach are compressed on your device and uploaded to Cloudinary. When you remove an image or delete a note, Cozy Notes automatically requests deletion of the uploaded file.',
      },
      {
        heading: '4. Voice Dictation & Feedback',
        body: 'Voice dictation uses your browser’s built-in Speech Recognition API directly. Feedback and bug reports are sent via Resend to the app owner with your optional reply email and username.',
      },
    ],
  },
};

export default function LegalModal({ docType, onClose }) {
  useEffect(() => {
    if (!docType) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [docType, onClose]);

  if (typeof document === 'undefined') return null;
  const doc = docType ? CONTENT[docType] : null;

  return createPortal(
    <AnimatePresence>
      {doc && (
        <motion.div
          key="legal-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-[130] flex items-center justify-center p-4"
          style={{
            background: 'rgba(10, 11, 20, 0.6)',
            backdropFilter: 'blur(4px)',
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="legal-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="w-[calc(100vw-24px)] max-w-[480px] max-h-[82dvh] overflow-y-auto rounded-2xl p-5"
            style={{
              background: '#FBF6EC',
              border: '2px solid #7A5138',
              color: '#2D221E',
              boxShadow: '0 22px 52px rgba(10, 11, 20, 0.42)',
            }}
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#DFD2C0]">
              <div>
                <h2
                  id="legal-modal-title"
                  className="m-0 font-['Patrick_Hand'] font-bold text-[26px] leading-tight text-[#2D221E]"
                >
                  {doc.title}
                </h2>
                <p className="m-0 mt-0.5 text-xs font-semibold font-['Nunito'] text-[#6B5849]">
                  {doc.updated}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close legal dialog"
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer border-0 bg-[#EFE6D8] text-[#2D221E] hover:bg-[#E5D8C5] touch-manipulation shrink-0"
              >
                <X size={16} />
              </button>
            </div>

            <div className="py-4 flex flex-col gap-3.5">
              {doc.sections.map((section) => (
                <div key={section.heading}>
                  <h3 className="m-0 text-xs font-bold font-['Nunito'] text-[#2D221E]">
                    {section.heading}
                  </h3>
                  <p className="m-0 mt-1 text-xs font-['Nunito'] leading-relaxed text-[#524338]">
                    {section.body}
                  </p>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[#DFD2C0] flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-bold font-['Nunito'] bg-[#B45309] hover:bg-[#92400E] text-white border-0 cursor-pointer touch-manipulation"
              >
                Close
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
