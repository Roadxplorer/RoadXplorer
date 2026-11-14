'use client';
import React from 'react';
import { CreditCard } from 'lucide-react';

export default function FinancienPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-black text-navy">Financiën & Uitbetalingen</h1>
      <p className="text-xs text-gray-500">Bekijk je Stripe koppeling, facturen en uitbetalingshistorie.</p>
    </div>
  );
}