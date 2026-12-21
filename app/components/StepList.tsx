export default function StepList({ steps }: { steps: ReadonlyArray<{ number: number; title: string; text: string }> }) {
  return (
    <ol className="grid gap-6">
      {steps.map((step) => (
        <li key={step.number} className="flex gap-4">
          <span className="shrink-0 w-8 h-8 rounded-full bg-gold text-navy font-bold text-sm flex items-center justify-center">
            {step.number}
          </span>
          <div>
            <h3 className="text-base font-bold text-navy mb-1">{step.title}</h3>
            <p className="text-sm text-gray-600 leading-relaxed">{step.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
