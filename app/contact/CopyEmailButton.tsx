'use client';

import React, { useState } from 'react';
import Button from '@/app/components/Button';
import { translations } from '@/lib/translations';

export default function CopyEmailButton({ email }: { email: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(email);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      <Button
        variant="secondary"
        size="md"
        onClick={handleCopy}
        withArrow={false}
      >
        {translations.contact.copyEmail}
      </Button>
      <span
        role="status"
        aria-live="polite"
        className={`sr-only ${copied ? 'absolute' : ''}`}
      >
        {copied ? translations.contact.copied : ''}
      </span>
    </>
  );
}
