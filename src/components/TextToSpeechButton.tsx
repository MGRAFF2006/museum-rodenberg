import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Volume2, VolumeX, AlertTriangle } from 'lucide-react';
import { useTextToSpeech } from '../hooks/useTextToSpeech';
import { Language, useLanguage } from '../hooks/useLanguage';

interface TextToSpeechButtonProps {
  text: string;
  language: Language;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const TextToSpeechButton: React.FC<TextToSpeechButtonProps> = ({
  text,
  language,
  className = '',
  size = 'md',
}) => {
  const { speak, stop, isSpeaking, isSupported, error } = useTextToSpeech();
  const { t } = useLanguage();
  const [showError, setShowError] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const sourceRef = useRef(Symbol('reading-source'));
  const [tooltipPos, setTooltipPos] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    const source = sourceRef.current;
    return () => stop(source);
  }, [text, language, stop]);

  // Hide tooltip when the error clears
  useEffect(() => {
    if (!error) setShowError(false);
  }, [error]);

  // Auto-dismiss tooltip after 4 seconds
  useEffect(() => {
    if (showError) {
      const timer = setTimeout(() => setShowError(false), 4000);
      return () => clearTimeout(timer);
    }
  }, [showError]);

  // Calculate tooltip position relative to viewport when showing
  useEffect(() => {
    if (showError && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setTooltipPos({
        top: rect.top - 8, // 8px above the button
        left: rect.left + rect.width / 2,
      });
    } else {
      setTooltipPos(null);
    }
  }, [showError]);

  if (!isSupported || !text) return null;

  const handleClick = () => {
    if (error === 'no-voices') {
      // Show the error tooltip on click instead of auto-showing
      setShowError(true);
      return;
    }
    if (isSpeaking) {
      stop();
    } else {
      speak(text, language, sourceRef.current);
    }
  };

  const sizeClasses = {
    sm: 'p-1.5 h-8 w-8',
    md: 'p-2 h-9 w-9',
    lg: 'p-2.5 h-10 w-10',
  };

  const iconSizes = {
    sm: 'h-4 w-4',
    md: 'h-5 w-5',
    lg: 'h-6 w-6',
  };

  const hasError = error !== null;

  const errorMessage = error === 'no-voices'
    ? t('ttsNoVoices') || 'No speech voices available on this device'
    : error === 'synthesis-error'
    ? t('ttsError') || 'Speech synthesis failed'
    : '';

  return (
    <div className="relative inline-flex">
      <button
        ref={buttonRef}
        onClick={handleClick}
        className={`
          ${sizeClasses[size]}
          inline-flex items-center justify-center
          rounded-md
          ${hasError
            ? 'text-red-500 hover:bg-red-50'
            : isSpeaking
            ? 'bg-primary-100 text-primary-700'
            : 'text-primary-600 hover:bg-primary-50'}
          transition-colors
          focus-ring-sm
          disabled:opacity-50 disabled:cursor-not-allowed
          ${className}
        `}
        title={hasError ? errorMessage : isSpeaking ? t('stop') : t('readAloud')}
        aria-label={hasError ? errorMessage : isSpeaking ? t('stop') : t('readAloud')}
        disabled={!text}
      >
        {hasError ? (
          <AlertTriangle className={iconSizes[size]} />
        ) : isSpeaking ? (
          <VolumeX className={iconSizes[size]} />
        ) : (
          <Volume2 className={iconSizes[size]} />
        )}
      </button>
      {showError && errorMessage && tooltipPos && createPortal(
        <div
          className="fixed px-3 py-1.5 bg-red-600 text-on-primary text-xs rounded-md whitespace-nowrap shadow-lg z-[9999] pointer-events-none"
          style={{
            top: tooltipPos.top,
            left: tooltipPos.left,
            transform: 'translate(-50%, -100%)',
          }}
        >
          {errorMessage}
          <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-red-600" />
        </div>,
        document.body
      )}
    </div>
  );
};
