import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Baby Tracker - Sleep & Feeding Predictions",
  description: "Track your baby's sleep and feeding patterns with smart predictions",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased min-h-screen">
        <header className="bg-white border-b border-gray-100 sticky top-0 z-50">
          <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-3">
            <span className="text-2xl">👶</span>
            <h1 className="text-lg font-bold text-gray-800">Baby Tracker</h1>
            <span className="text-xs text-gray-400 ml-auto">Sleep & Feeding Predictions</span>
          </div>
        </header>
        <main className="max-w-4xl mx-auto px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
