"use client";

import * as React from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("Global error boundary:", error);
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-[#0E0E10] p-6 font-sans text-[#F2EEE6]">
        <div
          role="alert"
          className="w-full max-w-md rounded-[24px] border border-[#3A3326] bg-[#161618] p-7 shadow-2xl"
        >
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#D98A73]">
            Critical Error
          </p>
          <h1 className="mt-2 font-serif text-2xl font-normal text-[#F2EEE6]">
            FreelanceFlow encountered a problem
          </h1>
          <p className="mt-2 text-sm text-[#8E8A83]">
            {error?.message || "Please reload the application."}
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-6 inline-flex min-h-[46px] cursor-pointer items-center rounded-full bg-[linear-gradient(160deg,#E7CF98,#C9A45C)] px-6 py-2.5 text-sm font-bold text-[#17140D]"
          >
            Reload Vault
          </button>
        </div>
      </body>
    </html>
  );
}
