import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cn } from "@/lib/utils"

const Button = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "default" | "ghost" | "icon"; size?: "default" | "sm"; asChild?: boolean }>(
  ({ className, variant = "default", size = "default", asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(
          "inline-flex items-center justify-center gap-2 font-[510] transition-colors cursor-pointer",
          variant === "default" && "bg-[#5e6ad2] text-white hover:bg-[#7170ff] px-4 py-2 rounded-md text-sm",
          variant === "ghost" && "bg-[rgba(255,255,255,0.02)] text-[#e2e4e7] hover:bg-[rgba(255,255,255,0.05)] px-4 py-2 rounded-md text-sm border border-[rgb(36,40,44)]",
          variant === "icon" && "bg-[rgba(255,255,255,0.03)] text-[#f7f8f8] rounded-full p-2 border border-[rgba(255,255,255,0.08)]",
          size === "sm" && "text-xs px-3 py-1.5",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button }
