export default function ValueCard({ icon: Icon, title, text }: { icon?: React.ComponentType<{ className?: string }>; title: string; text: string }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      {Icon && (
        <div className="w-10 h-10 rounded-xl bg-teal/10 text-teal flex items-center justify-center mb-4">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <h3 className="text-lg font-bold text-navy mb-2">{title}</h3>
      <p className="text-sm text-gray-600 leading-relaxed">{text}</p>
    </div>
  );
}
