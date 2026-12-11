import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer active:scale-[0.98]",
  {
    variants: {
      variant: {
        default:
          "bg-[image:var(--surface-gold)] text-primary-foreground border border-transparent font-bold hover:-translate-y-0.5 hover:shadow-[0_16px_28px_-14px_var(--accent-shadow)]",
        accent:
          "bg-primary text-primary-foreground border border-transparent font-bold hover:-translate-y-0.5 hover:bg-gold-bright",
        ink:
          "bg-white text-primary border border-transparent font-bold shadow-sm hover:-translate-y-0.5 hover:bg-white/90 dark:bg-[#17140D] dark:text-[#E7CF98] dark:shadow-none dark:hover:bg-[#17140D]/95",
        destructive:
          "bg-destructive/15 text-destructive border border-destructive/40 hover:bg-destructive hover:text-destructive-foreground",
        outline:
          "border border-[color:var(--border-gold)] bg-transparent text-foreground hover:-translate-y-0.5 hover:border-primary hover:bg-primary/10",
        secondary:
          "bg-secondary text-secondary-foreground border border-border hover:border-[color:var(--border-gold)] hover:bg-secondary/80",
        ghost: "hover:bg-foreground/5 text-foreground",
        link: "text-[color:var(--gold)] underline-offset-4 hover:underline",
      },
      size: {
        default: "min-h-11 px-6 py-2.5",
        sm: "h-9 px-4 text-xs",
        lg: "min-h-[50px] px-7 text-[15px]",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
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
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
