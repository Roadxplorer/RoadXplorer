export default function ContactCard({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-8 shadow-sm touch-target text-center">
      {Icon && (
        <div className="w-10 h-10 mx-auto rounded-xl bg-teal/10 text-teal flex items-center justify-center mb-4 sm:mb-6">
          <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
        </div>
      )}
      <h3 className="text-lg sm:text-xl font-bold text-navy mb-2 sm:mb-3">{title}</h3>
      {description && (
        <p className="text-sm sm:text-base text-gray-600 leading-relaxed mb-4 sm:mb-6">{description}</p>
      )}
      {action && <div className="mt-4 sm:mt-6">{action}</div>}
    </div>
  );
}
