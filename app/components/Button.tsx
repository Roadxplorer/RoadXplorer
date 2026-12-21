'use client';

import Link from 'next/link';
import React from 'react';
import { ArrowRight } from 'lucide-react';

type ButtonVariant = 'primary' | 'secondary' | 'tertiary';
type ButtonSize = 'md' | 'lg';

export interface ButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'size'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  href?: string;
  withArrow?: boolean;
}

export default function Button({
  variant = 'primary',
  size = 'md',
  href,
  withArrow = true,
  children,
  className,
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition cursor-pointer touch-target tap-highlight-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal disabled:opacity-50 disabled:cursor-not-allowed';

  const sizes: Record<ButtonSize, string> = {
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-6 py-3.5 text-base',
  };

  const variants: Record<ButtonVariant, string> = {
    primary: 'bg-gold text-navy font-bold hover:bg-gold-hover shadow-sm',
    secondary:
      'bg-transparent border-[1.5px] border-navy text-navy hover:bg-navy/10',
    tertiary: 'bg-transparent text-navy hover:underline underline-offset-4 px-0 py-0',
  };

  const classes = `${base} ${sizes[size]} ${variants[variant]} ${className ?? ''}`;

  const content = (
    <>
      {children}
      {withArrow && <ArrowRight className="w-4 h-4 shrink-0" />}
    </>
  );

  const button = (
    <button type="button" {...props} className={classes}>
      {content}
    </button>
  );

  if (href) {
    return <Link href={href} passHref>{button}</Link>;
  }

  return button;
}
