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
          "bg-[linear-gradient(160deg,#E7CF98,#C9A45C)] text-[#17140D] border border-transparent font-bold hover:-translate-y-0.5 hover:shadow-[0_16px_28px_-14px_rgba(217,184,118,0.55)]",
        accent:
          "bg-[#D9B876] text-[#17140D] border border-transparent font-bold hover:-translate-y-0.5 hover:bg-[#E7CF98]",
        ink:
          "bg-[#17140D] text-[#E7CF98] border border-transparent font-bold hover:-translate-y-0.5 hover:opacity-95",
        destructive:
          "bg-[#D98A73]/15 text-[#D98A73] border border-[#D98A73]/40 hover:bg-[#D98A73] hover:text-[#17140D]",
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
