import React from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'เกิดข้อผิดพลาดที่ไม่คาดคิด' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#E8DFDF] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl p-6 text-center shadow-[0_2px_10px_rgba(35,26,27,0.06)]">
            <div className="w-12 h-12 rounded-xl bg-[#E6D9DB] text-[#94262E] flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-lg font-semibold text-[#221718] mb-2">
              ไม่สามารถแสดงผลหน้านี้ได้
            </h1>
            <p className="text-sm text-[#544346] mb-6">
              ระบบพบข้อขัดข้องชั่วคราว กรุณารีเฟรชหน้าเพื่อใช้งานต่อ
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#94262E] text-white text-sm font-medium hover:bg-[#762027] transition-colors cursor-pointer"
            >
              <RotateCw className="w-4 h-4" />
              โหลดหน้าใหม่
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
