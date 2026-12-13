import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "focus-ring inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-2xl font-bold transition-[background,transform,box-shadow] duration-150 disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-accent-coral text-[#1B1206] shadow-[var(--shadow-button)] hover:brightness-105 hover:shadow-[var(--shadow-button-hover)] active:translate-y-0.5",
        destructive:
          "bg-destructive text-destructive-foreground shadow-[var(--shadow-button)] hover:bg-destructive/90 hover:shadow-[var(--shadow-button-hover)] active:translate-y-0.5",
        outline:
          "border-2 border-border bg-card text-foreground shadow-[var(--shadow-button)] hover:border-accent-coral/60 hover:bg-accent-coral-soft hover:shadow-[var(--shadow-button-hover)] active:translate-y-0.5",
        secondary:
          "bg-secondary text-secondary-foreground shadow-[var(--shadow-button)] hover:bg-secondary/80 hover:shadow-[var(--shadow-button-hover)] active:translate-y-0.5",
        ghost: "hover:bg-secondary hover:text-secondary-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        success:
          "bg-success text-success-foreground shadow-[var(--shadow-button)] hover:bg-success/90 hover:shadow-[var(--shadow-button-hover)] active:translate-y-0.5",
      },
      size: {
        default: "h-12 px-6 text-[17px]",
        sm: "h-10 rounded-xl px-4 text-sm",
        lg: "h-14 rounded-2xl px-8 text-lg",
        icon: "h-12 w-12",
        kid: "h-16 rounded-[20px] px-8 text-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
