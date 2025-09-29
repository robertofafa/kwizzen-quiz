interface RetryOptions {
  maxRetries?: number
  baseDelay?: number
  maxDelay?: number
  backoffFactor?: number
}

interface ApiResponse<T> {
  data?: T
  error?: string
  success: boolean
}

/**
 * Utility functie voor API calls met retry logica en exponential backoff
 */
export async function apiCallWithRetry<T>(
  url: string,
  options: RequestInit = {},
  retryOptions: RetryOptions = {}
): Promise<ApiResponse<T>> {
  const {
    maxRetries = 3,
    baseDelay = 1000,
    maxDelay = 10000,
    backoffFactor = 2
  } = retryOptions

  let lastError: Error | null = null

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
      })

      if (response.ok) {
        const data = await response.json()
        return { data, success: true }
      }

      // Als het een server error is (5xx), probeer opnieuw
      if (response.status >= 500 && attempt < maxRetries) {
        throw new Error(`Server error: ${response.status}`)
      }

      // Als het een client error is (4xx), probeer niet opnieuw
      const errorData = await response.text()
      return { 
        error: `Client error: ${response.status} - ${errorData}`, 
        success: false 
      }

    } catch (error) {
      lastError = error as Error
      
      // Als dit de laatste poging is, return de error
      if (attempt === maxRetries) {
        break
      }

      // Bereken delay met exponential backoff
      const delay = Math.min(
        baseDelay * Math.pow(backoffFactor, attempt),
        maxDelay
      )

      console.warn(`API call failed (attempt ${attempt + 1}/${maxRetries + 1}), retrying in ${delay}ms:`, error)
      
      // Wacht voordat we opnieuw proberen
      await new Promise(resolve => setTimeout(resolve, delay))
    }
  }

  return {
    error: lastError?.message || 'Unknown error occurred',
    success: false
  }
}

/**
 * Hook voor connection status monitoring
 */
export function useConnectionStatus() {
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [connectionLost, setConnectionLost] = useState(false)

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true)
      setConnectionLost(false)
    }

    const handleOffline = () => {
      setIsOnline(false)
      setConnectionLost(true)
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  return { isOnline, connectionLost }
}

/**
 * Utility voor het opslaan van kritieke data in localStorage als fallback
 */
export function saveCriticalData(key: string, data: any) {
  try {
    localStorage.setItem(`critical_${key}`, JSON.stringify({
      data,
      timestamp: Date.now()
    }))
  } catch (error) {
    console.warn('Could not save critical data to localStorage:', error)
  }
}

export function getCriticalData<T>(key: string, maxAge: number = 300000): T | null {
  try {
    const stored = localStorage.getItem(`critical_${key}`)
    if (!stored) return null

    const parsed = JSON.parse(stored)
    const age = Date.now() - parsed.timestamp

    if (age > maxAge) {
      localStorage.removeItem(`critical_${key}`)
      return null
    }

    return parsed.data
  } catch (error) {
    console.warn('Could not retrieve critical data from localStorage:', error)
    return null
  }
}

// Import useState en useEffect voor de hook
import { useState, useEffect } from 'react'
