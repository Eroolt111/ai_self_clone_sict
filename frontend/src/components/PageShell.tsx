"use client";

import { useSidebar } from "@/lib/sidebar-context";
import Sidebar from "./Sidebar";

export default function PageShell({ children }: { children: React.ReactNode }) {
  const { isOpen, open, close } = useSidebar();
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar isOpen={isOpen} onClose={close} />
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
          isOpen ? "lg:ml-[260px]" : "ml-0"
        }`}
      >
        {!isOpen && (
          <div className="flex items-center h-10 px-3 flex-shrink-0 bg-dark-bg">
            <button
              onClick={open}
              className="p-1.5 rounded-md text-text-muted hover:text-text-primary hover:bg-dark-card transition-colors"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
