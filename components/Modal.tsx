
import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  title: string;
  isOpen: boolean;
  onClose: () => void;
  onSave?: () => void;
  children: React.ReactNode;
  saveLabel?: string;
  showSaveButton?: boolean;
  maxWidth?: string;
  footerExtra?: React.ReactNode;
}

const Modal: React.FC<ModalProps> = ({
  title,
  isOpen,
  onClose,
  onSave,
  children,
  saveLabel = 'Save Changes',
  showSaveButton = true,
  maxWidth = 'max-w-xl',
  footerExtra
}) => {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4">
      <div
        className="absolute inset-0 bg-gray-900/40"
        onClick={onClose}
      />

      <div className={`relative bg-white rounded-t-2xl md:rounded-xl shadow-2xl ${maxWidth} w-full max-h-[92vh] md:max-h-[88vh] overflow-hidden flex flex-col`}>
        <div className="flex items-center justify-between gap-3 px-5 md:px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 flex items-center justify-center text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg"
          >
            <X size={18} />
          </button>
        </div>

        <div className="overflow-y-auto p-5 md:p-6 flex-1">
          <div className="space-y-5">
            {children}
          </div>
        </div>

        <div className="flex justify-end items-center gap-2 px-5 md:px-6 pt-3 md:py-3 pb-[max(1rem,env(safe-area-inset-bottom))] md:pb-3 bg-gray-50 border-t border-gray-200">
          <button
            onClick={onClose}
            className="h-9 px-4 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-200/70"
          >
            Cancel
          </button>
          {footerExtra}
          {showSaveButton && onSave && (
            <button
              onClick={onSave}
              className="h-9 px-4 bg-ink-600 hover:bg-ink-700 text-white rounded-lg font-medium text-sm"
            >
              {saveLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default Modal;
