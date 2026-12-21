import type { ToastType } from './types';

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

interface ToastsProps {
  toasts: ToastItem[];
  onClose: (id: number) => void;
}

export default function Toasts({ toasts, onClose }: ToastsProps) {
  return (
          <div className="fixed bottom-6 left-4 right-4 md:left-auto md:right-6 md:bottom-6 md:w-80 z-50 flex flex-col gap-2 pointer-events-none">
            {toasts.map((toast) => (
              <div
                key={toast.id}
                className={`pointer-events-auto animate-slide-up px-4 py-3 rounded-2xl shadow-lg text-sm font-medium flex items-center gap-3 ${
                  toast.type === 'error' ? 'bg-red-50 text-red-800 border border-red-200' :
                  toast.type === 'success' ? 'bg-green-50 text-green-800 border border-green-200' :
                  'bg-blue-50 text-blue-800 border border-blue-200'
                }`}
                role="alert"
              >
                <span className="flex-1">{toast.message}</span>
                <button onClick={() => onClose(toast.id)} className="text-current opacity-60 hover:opacity-100 text-lg leading-none">&times;</button>
              </div>
            ))}
          </div>
  );
}
