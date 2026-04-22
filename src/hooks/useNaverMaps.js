import { useEffect, useState } from 'react'

const SCRIPT_ID = 'naver-maps-sdk'

let loaderPromise = null

function loadScript(clientId) {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('NAVER Maps can only load in the browser.'))
  }

  if (window.naver?.maps) {
    return Promise.resolve(window.naver)
  }

  if (loaderPromise) {
    return loaderPromise
  }

  loaderPromise = new Promise((resolve, reject) => {
    const callbackName = '__naverMapsBoot__'
    const existing = document.getElementById(SCRIPT_ID)

    const cleanup = () => {
      delete window[callbackName]
    }

    window[callbackName] = () => {
      cleanup()
      resolve(window.naver)
    }

    const handleFailure = () => {
      cleanup()
      loaderPromise = null
      reject(
        new Error(
          'NAVER Maps authentication failed. Check your client id and registered web service URL.',
        ),
      )
    }

    window.navermap_authFailure = handleFailure

    if (existing) {
      existing.addEventListener(
        'load',
        () => {
          if (window.naver?.maps) {
            cleanup()
            resolve(window.naver)
            return
          }

          handleFailure()
        },
        { once: true },
      )

      existing.addEventListener(
        'error',
        () => {
          cleanup()
          loaderPromise = null
          reject(new Error('Failed to load the NAVER Maps script.'))
        },
        { once: true },
      )

      return
    }

    const script = document.createElement('script')
    const params = new URLSearchParams({
      ncpKeyId: clientId,
      language: 'ko',
      callback: callbackName,
    })

    script.id = SCRIPT_ID
    script.async = true
    script.src = `https://oapi.map.naver.com/openapi/v3/maps.js?${params.toString()}`
    script.onerror = () => {
      cleanup()
      loaderPromise = null
      reject(new Error('Failed to load the NAVER Maps script.'))
    }

    document.head.appendChild(script)
  })

  return loaderPromise
}

export function useNaverMaps(clientId = import.meta.env.VITE_NAVER_MAP_CLIENT_ID) {
  const [state, setState] = useState(() => {
    if (!clientId) {
      return {
        status: 'missing-key',
        error: 'VITE_NAVER_MAP_CLIENT_ID is missing.',
      }
    }

    if (typeof window !== 'undefined' && window.naver?.maps) {
      return { status: 'ready', error: '' }
    }

    return { status: 'loading', error: '' }
  })

  useEffect(() => {
    if (!clientId) {
      setState({
        status: 'missing-key',
        error: 'VITE_NAVER_MAP_CLIENT_ID is missing.',
      })
      return
    }

    let cancelled = false

    setState({ status: 'loading', error: '' })

    loadScript(clientId)
      .then(() => {
        if (!cancelled) {
          setState({ status: 'ready', error: '' })
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setState({
            status: 'error',
            error: error.message,
          })
        }
      })

    return () => {
      cancelled = true
    }
  }, [clientId])

  return state
}
