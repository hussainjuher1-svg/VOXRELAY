import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { useCottonPending } from '../cottonLoadingModel';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  children: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', loading = false, disabled, className = '', children, ...rest }, ref) => {
    useCottonPending(loading);
    const classes = `ui-btn ui-btn-${variant} ui-btn-${size} ${className}`.trim();
    return (
      <button ref={ref} className={classes} disabled={disabled || loading} {...rest}>
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';
