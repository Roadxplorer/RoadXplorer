'use client';

import { useEffect, useState } from 'react';
import { X, AlertCircle } from 'lucide-react';

const CONSENT_KEY = 'roadxplorer_privacy_consent';

interface PrivacyConsentBannerProps {
  forceShow?: boolean;
  onConsentChange?: (given: boolean) => void;
}

export function PrivacyConsentBanner({ forceShow = false, onConsentChange }: PrivacyConsentBannerProps) {
  const [show, setShow] = useState(false);
  const [consentGiven, setConsentGiven] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const stored = localStorage.getItem(CONSENT_KEY);
    if (!stored) {
      setShow(true);
    } else {
      try {
        const parsed = JSON.parse(stored);
        setConsentGiven(parsed.aiProcessing === true);
      } catch {
        setShow(true);
      }
    }
  }, []);

  const accept = () => {
    const consent = {
      aiProcessing: true,
      analytics: false,
      timestamp: new Date().toISOString(),
      version: '1.0',
    };
    localStorage.setItem(CONSENT_KEY, JSON.stringify(consent));
    setConsentGiven(true);
    setShow(false);
    onConsentChange?.(true);
  };

  const reject = () => {
    const consent = {
      aiProcessing: false,
      analytics: false,
      timestamp: new Date().toISOString(),
      version: '1.0',
    };
    localStorage.setItem(CONSENT_KEY, JSON.stringify(consent));
    setConsentGiven(false);
    setShow(false);
    onConsentChange?.(false);
  };

  const shouldShow = forceShow || (show && !consentGiven);

  if (!shouldShow) return null;

  return (
    <div
      className="fixed z-60 animate-slide-up bottom-4 left-4 right-4 md:bottom-44 md:right-4 md:left-auto md:w-96"
      role="dialog"
      aria-labelledby="consent-title"
      aria-describedby="consent-desc"
    >
      <div className="bg-card border border-border rounded-xl shadow-xl p-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex-1 min-w-0">
            <h3 id="consent-title" className="font-semibold text-sm">
              AI-verwerking & Privacy
            </h3>
            <p id="consent-desc" className="text-xs text-muted-foreground mt-1">
              RoadXplorer gebruikt Google Gemini (AI) om uw reis te plannen. Hiervoor sturen we
              <strong>alleen de noodzakelijke reisgegevens</strong> (bestemming, data, voertuig, interesses)
              — <strong>geen naam, e-mail, wensen of coördinaten</strong>. Lees onze{' '}
              <a href="/privacyverklaring" className="underline hover:text-primary" target="_blank" rel="noopener">
                privacyverklaring
              </a>
              {' '}voor details.
            </p>
            <div className="flex gap-2 mt-3">
              <button
                onClick={accept}
                className="flex-1 bg-primary text-primary-foreground text-xs px-3 py-1.5 rounded-lg hover:bg-primary/90 transition"
              >
                Akkoord — AI gebruiken
              </button>
              <button
                onClick={reject}
                className="flex-1 border border-border text-xs px-3 py-1.5 rounded-lg hover:bg-accent transition"
              >
                Alleen lokaal opslaan
              </button>
            </div>
          </div>
          <button
            onClick={() => setShow(false)}
            className="text-muted-foreground hover:text-foreground p-1"
            aria-label="Sluiten"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
      <style jsx>{`
        @keyframes slide-up {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-slide-up { animation: slide-up 0.3s ease-out; }
      `}</style>
    </div>
  );
}

export function hasAIConsent(): boolean {
  if (typeof window === 'undefined') return false;
  const stored = localStorage.getItem(CONSENT_KEY);
  if (!stored) return false;
  try {
    return JSON.parse(stored).aiProcessing === true;
  } catch {
    return false;
  }
}