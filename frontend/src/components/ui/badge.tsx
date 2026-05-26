import * as React from "react"
import { cn } from "@/lib/utils"

const Badge = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement> & { variant?: "default" | "positive" | "negative" | "outline" }>(
  ({ className, variant = "default", ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-[510] border transition-colors",
    variant === "default" && "bg-[#f3f4f6] text-[#6b7280] border-[#e5e7eb]",
    variant === "positive" && "bg-[rgba(220,38,38,0.06)] text-[#dc2626] border-[rgba(220,38,38,0.15)]",
    variant === "negative" && "bg-[rgba(5,150,105,0.06)] text-[#059669] border-[rgba(5,150,105,0.15)]",
    variant === "outline" && "bg-transparent text-[#6b7280] border-[#d1d5db]",
        className
      )}
      {...props}
    />
  )
)
Badge.displayName = "Badge"

export { Badge }
