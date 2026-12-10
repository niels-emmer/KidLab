import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-0.5 text-sm font-bold leading-6 transition-colors",
  {
    variants: {
      variant: {
        default: "border-accent-grape/25 bg-accent-grape-soft text-[hsl(var(--secondary-foreground))]",
        secondary: "border-border bg-secondary text-secondary-foreground",
        outline: "border-border bg-card text-foreground",
        success: "border-success/30 bg-success-soft text-success",
        warning: "border-warning-fill/50 bg-accent-sunshine-soft text-warning",
        destructive: "border-destructive/25 bg-danger-soft text-destructive",
        accent: "border-accent-mint/40 bg-accent-mint-soft text-[#0B4A30] dark:text-accent-mint",
        coral: "border-accent-coral/40 bg-accent-coral-soft text-[#7A2E0F] dark:text-accent-coral",
        sunshine:
          "border-accent-sunshine/60 bg-accent-sunshine-soft text-[#5A3B00] dark:text-accent-sunshine",
        mint: "border-accent-mint/40 bg-accent-mint-soft text-[#0B4A30] dark:text-accent-mint",
        sky: "border-accent-sky/50 bg-accent-sky-soft text-[#175A73] dark:text-accent-sky",
        grape: "border-accent-grape/30 bg-accent-grape-soft text-[#3B2A99] dark:text-accent-grape",
        bubblegum:
          "border-accent-bubblegum/30 bg-accent-bubblegum-soft text-[#8E1D56] dark:text-accent-bubblegum",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
