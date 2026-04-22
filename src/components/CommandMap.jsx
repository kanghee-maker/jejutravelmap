import { useEffect, useMemo, useRef } from 'react'
import { AlertTriangle, MapPinned } from 'lucide-react'
import { useNaverMaps } from '../hooks/useNaverMaps'

function interpolatePath(path, progress) {
  if (!path?.length) {
    return null
  }

  if (path.length === 1) {
    return path[0]
  }

  const clamped = Math.min(1, Math.max(0, progress))
  const segmentLengths = []
  let totalLength = 0

  for (let index = 0; index < path.length - 1; index += 1) {
    const current = path[index]
    const next = path[index + 1]
    const deltaLat = next.lat - current.lat
    const deltaLng = next.lng - current.lng
    const segmentLength = Math.hypot(deltaLat, deltaLng)

    segmentLengths.push(segmentLength)
    totalLength += segmentLength
  }

  if (totalLength === 0) {
    return path[0]
  }

  const targetDistance = totalLength * clamped
  let traversed = 0

  for (let index = 0; index < segmentLengths.length; index += 1) {
    const current = path[index]
    const next = path[index + 1]
    const segmentLength = segmentLengths[index]

    if (traversed + segmentLength >= targetDistance) {
      const localProgress = (targetDistance - traversed) / segmentLength

      return {
        lat: current.lat + (next.lat - current.lat) * localProgress,
        lng: current.lng + (next.lng - current.lng) * localProgress,
      }
    }

    traversed += segmentLength
  }

  return path[path.length - 1]
}

function buildMarkerContent(location, active) {
  const stateClass = active ? 'is-active' : ''

  return `
    <div class="map-pin ${stateClass}" data-type="${location.type}">
      <span>${location.label}</span>
    </div>
  `
}

function buildConvoyContent() {
  return `
    <div class="convoy-beacon">
      <div class="convoy-beacon__pulse"></div>
      <div class="convoy-beacon__core"></div>
    </div>
  `
}

export default function CommandMap({
  locations,
  selectedLocationId,
  selectedRoute,
  playbackProgress,
  onLocationSelect,
}) {
  const { status, error } = useNaverMaps()
  const mapElementRef = useRef(null)
  const mapRef = useRef(null)
  const markersRef = useRef([])
  const routeRef = useRef({
    baseLine: null,
    glowLine: null,
    convoyMarker: null,
  })

  const selectedLocation = useMemo(
    () => locations.find((location) => location.id === selectedLocationId) ?? null,
    [locations, selectedLocationId],
  )

  useEffect(() => {
    if (status !== 'ready' || !mapElementRef.current || mapRef.current) {
      return
    }

    mapRef.current = new window.naver.maps.Map(mapElementRef.current, {
      center: new window.naver.maps.LatLng(33.3747, 126.5312),
      zoom: 10,
      mapTypeControl: false,
      scaleControl: false,
      logoControl: true,
      zoomControl: true,
      zoomControlOptions: {
        position: window.naver.maps.Position.TOP_RIGHT,
      },
    })
  }, [status])

  useEffect(() => {
    if (status !== 'ready' || !mapRef.current) {
      return
    }

    markersRef.current.forEach((marker) => marker.setMap(null))

    const activeLocationIds = new Set(selectedRoute?.locationIds ?? [])
    if (selectedLocationId) {
      activeLocationIds.add(selectedLocationId)
    }

    markersRef.current = locations.map((location) => {
      const marker = new window.naver.maps.Marker({
        map: mapRef.current,
        position: new window.naver.maps.LatLng(location.lat, location.lng),
        title: location.name,
        zIndex: activeLocationIds.has(location.id) ? 120 : 20,
        icon: {
          content: buildMarkerContent(location, activeLocationIds.has(location.id)),
          size: new window.naver.maps.Size(38, 38),
          anchor: new window.naver.maps.Point(19, 19),
        },
      })

      window.naver.maps.Event.addListener(marker, 'click', () => {
        onLocationSelect?.(location.id)
      })

      return marker
    })

    return () => {
      markersRef.current.forEach((marker) => marker.setMap(null))
    }
  }, [locations, onLocationSelect, selectedLocationId, selectedRoute, status])

  useEffect(() => {
    if (status !== 'ready' || !mapRef.current || !selectedRoute) {
      return
    }

    routeRef.current.baseLine?.setMap(null)
    routeRef.current.glowLine?.setMap(null)
    routeRef.current.convoyMarker?.setMap(null)

    const routePath = selectedRoute.path.map(
      (point) => new window.naver.maps.LatLng(point.lat, point.lng),
    )

    routeRef.current.glowLine = new window.naver.maps.Polyline({
      map: mapRef.current,
      path: routePath,
      strokeColor: '#f2f7ff',
      strokeWeight: 14,
      strokeOpacity: 0.12,
    })

    routeRef.current.baseLine = new window.naver.maps.Polyline({
      map: mapRef.current,
      path: routePath,
      strokeColor: '#49d7c8',
      strokeWeight: 5,
      strokeOpacity: 0.92,
    })

    const convoyPosition = interpolatePath(selectedRoute.path, playbackProgress)

    routeRef.current.convoyMarker = new window.naver.maps.Marker({
      map: mapRef.current,
      position: new window.naver.maps.LatLng(convoyPosition.lat, convoyPosition.lng),
      zIndex: 300,
      icon: {
        content: buildConvoyContent(),
        size: new window.naver.maps.Size(28, 28),
        anchor: new window.naver.maps.Point(14, 14),
      },
    })

    const bounds = new window.naver.maps.LatLngBounds()
    routePath.forEach((point) => bounds.extend(point))
    mapRef.current.fitBounds(bounds)

    return () => {
      routeRef.current.baseLine?.setMap(null)
      routeRef.current.glowLine?.setMap(null)
      routeRef.current.convoyMarker?.setMap(null)
    }
  }, [selectedRoute, status])

  useEffect(() => {
    if (status !== 'ready' || !selectedRoute || !routeRef.current.convoyMarker) {
      return
    }

    const convoyPosition = interpolatePath(selectedRoute.path, playbackProgress)

    routeRef.current.convoyMarker.setPosition(
      new window.naver.maps.LatLng(convoyPosition.lat, convoyPosition.lng),
    )
  }, [playbackProgress, selectedRoute, status])

  useEffect(() => {
    if (status !== 'ready' || !mapRef.current || !selectedLocation) {
      return
    }

    mapRef.current.panTo(
      new window.naver.maps.LatLng(selectedLocation.lat, selectedLocation.lng),
    )
  }, [selectedLocation, status])

  const isMapOffline = status === 'missing-key' || status === 'error'

  return (
    <div className="map-shell">
      <div className="map-status">
        <span className={`map-status__dot is-${status}`} />
        <span>
          NAVER MAP {status === 'ready' ? 'ONLINE' : status === 'loading' ? 'BOOTING' : 'OFFLINE'}
        </span>
      </div>
      <div ref={mapElementRef} className="map-canvas" />
      {isMapOffline ? (
        <div className="map-overlay">
          <div className="map-overlay__content">
            <AlertTriangle size={18} />
            <h3>지도 레이어가 아직 오프라인입니다.</h3>
            <p>
              {status === 'missing-key'
                ? '`.env`에 `VITE_NAVER_MAP_CLIENT_ID`를 넣으면 실시간 NAVER 지도가 올라옵니다.'
                : error}
            </p>
            <div className="map-overlay__mini">
              <MapPinned size={18} />
              <span>
                UI와 경로 데이터는 이미 연결되어 있어, 키만 넣으면 바로 실지도 레이어로 전환됩니다.
              </span>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
