import type { Metadata } from 'next';
import { Space_Grotesk } from 'next/font/google';
import '@frontend/styles/globals.css';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-space-grotesk',
});

export const metadata: Metadata = {
  title: 'Career Shield — AI Career, Resume & Job Recommendation Platform',
  description:
    'Discover your skills, analyze your resume with AI, close skill gaps, and find high-match jobs tailored for college students.',
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('cs-theme');document.documentElement.dataset.theme=t==='light'?'light':'dark';}catch(e){document.documentElement.dataset.theme='dark';}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang='en' data-theme='dark' className={spaceGrotesk.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className='min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] antialiased transition-colors duration-200 selection:bg-[#FFD500] selection:text-[#101111]'>
        {children}
      </body>
    </html>
  );
}
