export default function ValueCard({ icon: Icon, title, text }: { icon?: React.ComponentType<{ className?: string }>; title: string; text: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      {Icon && (
        <div className="w-8 h-8 rounded-lg bg-teal/10 text-teal flex items-center justify-center mb-3">
          <Icon className="w-4 h-4" />
        </div>
      )}
      <h3 className="text-base font-bold text-navy mb-1 hyphens-auto break-words">{title}</h3>
      <p className="text-xs text-gray-600 leading-relaxed">{text}</p>
    </div>
  );
}
