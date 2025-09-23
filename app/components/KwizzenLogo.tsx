interface KwizzenLogoProps {
  size?: 'sm' | 'md' | 'lg'
  showText?: boolean
  className?: string
}

export default function KwizzenLogo({ size = 'md', showText = true, className = '' }: KwizzenLogoProps) {
  const sizeClasses = {
    sm: 'w-8 h-8',
    md: 'w-12 h-12', 
    lg: 'w-16 h-16'
  }

  const textSizes = {
    sm: 'text-sm',
    md: 'text-lg',
    lg: 'text-2xl'
  }

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <img 
        src="/Logokwizzentransparant.png" 
        alt="Kwizzen Logo" 
        className={`${sizeClasses[size]} object-contain`}
      />
      {showText && (
        <span className={`font-bold ${textSizes[size]}`} style={{ color: '#4A3D35' }}>
          kwizzen.nl
        </span>
      )}
    </div>
  )
}
