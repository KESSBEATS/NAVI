import React from "react";

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || "אירעה שגיאה בלתי צפויה",
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          lang="he"
          className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6 text-[#0F172A]"
        >
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-lg">
            <h1 className="font-display text-2xl font-extrabold">
              משהו השתבש בטעינת המדריך
            </h1>
            <p className="mt-2 text-base text-slate-600 [overflow-wrap:anywhere]">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 min-h-[48px] w-full rounded-2xl bg-[#1D4ED8] px-5 py-3 text-lg font-bold text-white"
            >
              טען מחדש
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
