import * as React from "react"
import { cn } from "@/lib/utils"

const Badge = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement> & { variant?: "default" | "positive" | "negative" | "outline" }>(
  ({ className, variant = "default", ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-[510] border transition-colors",
        variant === "default" && "bg-[rgba(255,255,255,0.05)] text-[#d0d6e0] border-[rgba(255,255,255,0.08)]",
        variant === "positive" && "bg-[rgba(16,185,129,0.1)] text-[#10b981] border-[rgba(16,185,129,0.2)]",
        variant === "negative" && "bg-[rgba(255,23,68,0.1)] text-[#ff1744] border-[rgba(255,23,68,0.2)]",
        variant === "outline" && "bg-transparent text-[#d0d6e0] border-[#23252a]",
        className
      )}
      {...props}
    />
  )
)
Badge.displayName = "Badge"

export { Badge }
