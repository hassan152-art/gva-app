import { cn } from '@/lib/utils';

type LogoLockupProps = {
  className?: string;
  width?: number;
  /**
   * default: for the normal page background — black "GAZA" in light mode, white "GAZA" in dark mode.
   * on-dark: large white lockup for the dark login panel.
   * on-color: white "GAZA" always, for green or dark strips.
   * on-white: black "GAZA" always, for a white card that stays white in dark mode (the phone menu drawer).
   */
  variant?: 'default' | 'on-dark' | 'on-color' | 'on-white';
};

/** Official 606×254 lockup — same asset as mobile `assets/logo.png`. */
export function LogoLockup({ className, width = 280, variant = 'default' }: LogoLockupProps) {
  const aspect = 254 / 606;
  const height = Math.round(width * aspect);
  const common = {
    alt: 'Gaza Virtual Adoption',
    width,
    height,
    decoding: 'async' as const,
  };

  if (variant === 'on-dark') {
    return <img src="/logo-white.png" {...common} className={cn('h-auto max-w-full object-contain', className)} />;
  }
  if (variant === 'on-color') {
    return <img src="/logo-light-text.png" {...common} className={cn('h-auto max-w-full object-contain', className)} />;
  }
  if (variant === 'on-white') {
    return <img src="/logo-login-panel.png" {...common} className={cn('h-auto max-w-full object-contain', className)} />;
  }
  // Dark-text lockup on light pages, white-text lockup in dark mode (logo.png itself has no "GAZA" letters).
  return (
    <>
      <img src="/logo-login-panel.png" {...common} className={cn('h-auto max-w-full object-contain dark:hidden', className)} />
      <img src="/logo-light-text.png" {...common} alt="" aria-hidden className={cn('hidden h-auto max-w-full object-contain dark:block', className)} />
    </>
  );
}
