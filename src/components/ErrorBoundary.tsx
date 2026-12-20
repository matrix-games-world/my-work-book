import React from 'react';
import { RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'حدث خطأ غير متوقع.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('App ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen flex items-center justify-center bg-[#F7F6F2] dark:bg-[#121210] p-6 text-[#1B1B18] dark:text-[#F2F1EC]"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1C1C19] border border-stone-200 dark:border-stone-800 p-6 text-center space-y-4">
            <h1 className="text-xl font-bold">عذراً، حدث خطأ في التطبيق</h1>
            <p className="text-sm text-stone-600 dark:text-stone-400 break-words">
              يمكنك إعادة تحميل الصفحة لاستكمال العمل على ملاحظاتك بأمان.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" />
              إعادة التحميل
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
