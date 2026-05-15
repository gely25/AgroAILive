"use client"

import { useEffect, useState, useCallback, useImperativeHandle, forwardRef } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import dynamic from "next/dynamic"
import { Search, X, History, Navigation, Crosshair, RefreshCw } from "lucide-react"

const MapContainer = dynamic(
  () => import("react-leaflet").then((mod) => mod.MapContainer),
  { ssr: false }
)
const TileLayer = dynamic(
  () => import("react-leaflet").then((mod) => mod.TileLayer),
  { ssr: false }
)
const Marker = dynamic(
  () => import("react-leaflet").then((mod) => mod.Marker),
  { ssr: false }
)
const Popup = dynamic(
  () => import("react-leaflet").then((mod) => mod.Popup),
  { ssr: false }
)
const Polygon = dynamic(
  () => import("react-leaflet").then((mod) => mod.Polygon),
  { ssr: false }
)
const Polyline = dynamic(
  () => import("react-leaflet").then((mod) => mod.Polyline),
  { ssr: false }
)
const Circle = dynamic(
  () => import("react-leaflet").then((mod) => mod.Circle),
  { ssr: false }
)

import "leaflet/dist/leaflet.css"

interface Livestock {
  id: string
  lat: number
  lng: number
  type: "cow" | "sheep"
  status: "active" | "resting" | "alert"
  temp: number
  avgTemp: number
  lastMovement: number // minutes ago
}

interface DronePosition {
  id: string
  lat: number
  lng: number
  rotation: number
  battery: number
  altitude: number
  speed: number
  status: "flying" | "scanning" | "returning" | "inspecting" | "swapping"
  targetCoords?: [number, number]
  opacity: number
  signalStrength: "strong" | "weak"
  mission: string
}

interface GateMarker {
  id: string
  lat: number
  lng: number
  name: string
  status: "open" | "closing" | "closed"
  animationProgress: number
}

interface IrrigationZone {
  id: string
  bounds: [number, number][]
  active: boolean
  opacity: number
}

interface Zone {
  id: string
  name: string
  bounds: [number, number][]
  type: "safe" | "warning" | "danger" | "monitored"
  description: string
}

type MapLayer = "satellite" | "terrain" | "hybrid"

export interface DroneMapRef {
  sendDroneToCoordinates: (coords: [number, number]) => void
  highlightAnimal: (animalId: string) => void
  centerOnCoordinates: (coords: [number, number]) => void
  triggerDroneSwap: () => void
  closeGate: (gateId: string) => void
  activateIrrigation: (zoneId: string) => void
  herdAnimal: (animalId: string) => void
}

interface DroneMapProps {
  onViewHistory?: (animalId: string) => void
  targetCoordinates?: [number, number] | null
  highlightedAnimalId?: string | null
  irrigationActive?: boolean
  irrigationZone?: string | null
  gatesClosed?: string[]
  flightAltitude?: number
  tempThreshold?: number
  isPreview?: boolean
  onExpand?: () => void
}

const CENTER: [number, number] = [-34.200, -59.530]
const HANGAR_BASE: [number, number] = [-34.200, -59.540] // Base en campo abierto

const zones: Zone[] = [
  {
    id: "z1",
    name: "Pastizal Norte",
    bounds: [
      [-34.192, -59.545],
      [-34.192, -59.525],
      [-34.197, -59.525],
      [-34.197, -59.545],
    ],
    type: "safe",
    description: "Zona de pastoreo principal - Sin alertas",
  },
  {
    id: "z2",
    name: "Zona de Riesgo",
    bounds: [
      [-34.192, -59.525],
      [-34.192, -59.505],
      [-34.197, -59.505],
      [-34.197, -59.525],
    ],
    type: "danger",
    description: "Alerta de temperatura elevada detectada",
  },
  {
    id: "z3",
    name: "Bosque Sur",
    bounds: [
      [-34.202, -59.545],
      [-34.202, -59.525],
      [-34.212, -59.525],
      [-34.212, -59.545],
    ],
    type: "monitored",
    description: "Monitoreo continuo - Vegetacion densa",
  },
  {
    id: "z4",
    name: "Area de Pastoreo",
    bounds: [
      [-34.202, -59.525],
      [-34.202, -59.505],
      [-34.212, -59.505],
      [-34.212, -59.525],
    ],
    type: "warning",
    description: "Humedad baja - Precaucion",
  },
]

const initialLivestock: Livestock[] = [
  // Original animals
  { id: "V-001", lat: -34.194, lng: -59.540, type: "cow", status: "active", temp: 38.2, avgTemp: 38.0, lastMovement: 2 },
  { id: "V-002", lat: -34.195, lng: -59.535, type: "cow", status: "resting", temp: 38.5, avgTemp: 38.1, lastMovement: 15 },
  { id: "V-003", lat: -34.1913, lng: -59.5282, type: "cow", status: "alert", temp: 38.2, avgTemp: 38.1, lastMovement: 1 },
  { id: "O-001", lat: -34.196, lng: -59.538, type: "sheep", status: "active", temp: 39.0, avgTemp: 38.8, lastMovement: 5 },
  { id: "V-004", lat: -34.205, lng: -59.540, type: "cow", status: "active", temp: 38.3, avgTemp: 38.2, lastMovement: 3 },
  { id: "V-005", lat: -34.207, lng: -59.535, type: "cow", status: "alert", temp: 39.8, avgTemp: 38.4, lastMovement: 45 },
  { id: "O-002", lat: -34.209, lng: -59.530, type: "sheep", status: "resting", temp: 38.9, avgTemp: 38.7, lastMovement: 20 },
  { id: "V-006", lat: -34.205, lng: -59.518, type: "cow", status: "active", temp: 38.4, avgTemp: 38.3, lastMovement: 4 },
  { id: "V-007", lat: -34.207, lng: -59.512, type: "cow", status: "active", temp: 38.2, avgTemp: 38.1, lastMovement: 2 },
  { id: "O-003", lat: -34.209, lng: -59.515, type: "sheep", status: "active", temp: 39.1, avgTemp: 39.0, lastMovement: 8 },
  
  // HEAT STRESS CLUSTER
  { id: "O-010", lat: -34.2020, lng: -59.5320, type: "sheep", status: "alert", temp: 39.6, avgTemp: 38.5, lastMovement: 120 },
  { id: "O-011", lat: -34.2021, lng: -59.5321, type: "sheep", status: "alert", temp: 39.5, avgTemp: 38.5, lastMovement: 115 },
  { id: "O-012", lat: -34.2019, lng: -59.5319, type: "sheep", status: "alert", temp: 39.7, avgTemp: 38.5, lastMovement: 110 },
  { id: "O-013", lat: -34.2022, lng: -59.5318, type: "sheep", status: "alert", temp: 39.4, avgTemp: 38.5, lastMovement: 105 },
]

const patrolPoints: [number, number][] = [
  [-34.194, -59.535],
  [-34.194, -59.515],
  [-34.207, -59.515],
  [-34.207, -59.535],
  [-34.200, -59.525],
]

const zoneColors: Record<Zone["type"], string> = {
  safe: "#86efac",
  warning: "#fde68a",
  danger: "#fca5a5",
  monitored: "#93c5fd",
}

const statusColors = {
  active: "#4ade80",
  resting: "#60a5fa",
  alert: "#f87171",
}

const tileUrls: Record<MapLayer, string> = {
  satellite: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  terrain: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
  hybrid: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
}

// Gate markers for geofencing
const initialGates: GateMarker[] = [
  { id: "gate-north", lat: -34.191, lng: -59.528, name: "Porton Norte", status: "open", animationProgress: 0 },
  { id: "gate-south", lat: -34.212, lng: -59.530, name: "Porton Sur", status: "open", animationProgress: 0 },
  { id: "gate-east", lat: -34.202, lng: -59.505, name: "Porton Este", status: "open", animationProgress: 0 },
]

// Irrigation zones matching the existing zones
const irrigationZoneBounds: Record<string, [number, number][]> = {
  "z1": [
    [-34.192, -59.545],
    [-34.192, -59.525],
    [-34.197, -59.525],
    [-34.197, -59.545],
  ],
  "z2": [
    [-34.192, -59.525],
    [-34.192, -59.505],
    [-34.197, -59.505],
    [-34.197, -59.525],
  ],
  "z3": [
    [-34.202, -59.545],
    [-34.202, -59.525],
    [-34.212, -59.525],
    [-34.212, -59.545],
  ],
  "z4": [
    [-34.202, -59.525],
    [-34.202, -59.505],
    [-34.212, -59.505],
    [-34.212, -59.525],
  ],
}

function FollowController({ 
  targetPosition,
  shouldFollow
}: { 
  targetPosition: [number, number]
  shouldFollow: boolean
}) {
  const [MapHookComponent, setMapHookComponent] = useState<React.ComponentType | null>(null)

  useEffect(() => {
    import("react-leaflet").then((mod) => {
      const Component = () => {
        const map = mod.useMap()
        
        useEffect(() => {
          if (shouldFollow && map) {
            map.setView(targetPosition, 16, { animate: true, duration: 1 })
          }
        }, [map])
        
        return null
      }
      setMapHookComponent(() => Component)
    })
  }, [shouldFollow, targetPosition])

  if (!MapHookComponent) return null
  return <MapHookComponent />
}

function MovingDroneMarker({ 
  drone,
  onClick
}: { 
  drone: DronePosition
  onClick: () => void
}) {
  const [icon, setIcon] = useState<L.DivIcon | null>(null)
  
  const statusText: Record<DronePosition["status"], string> = {
    flying: "En vuelo",
    scanning: "Escaneando",
    returning: "Retornando",
    inspecting: "Inspeccionando",
    swapping: "Relevo"
  }
  
  const statusColorMap: Record<DronePosition["status"], string> = {
    flying: "#86efac",
    scanning: "#fcd34d", 
    returning: "#93c5fd",
    inspecting: "#c4b5fd",
    swapping: "#f472b6"
  }
  
  useEffect(() => {
    import("leaflet").then((L) => {
      const statusColor = statusColorMap[drone.status]
      const signalColor = drone.signalStrength === "strong" ? "#22c55e" : "#f59e0b"
      
      const droneIcon = L.divIcon({
        className: "drone-marker",
        html: `
          <div class="drone-container" style="cursor: pointer; opacity: ${drone.opacity}; transition: opacity 1s ease-in-out;">
            <div class="drone-shadow"></div>
            <div class="drone-body">
              <svg viewBox="0 0 64 64" width="56" height="56">
                <line x1="12" y1="12" x2="52" y2="52" stroke="#1f2937" stroke-width="4" stroke-linecap="round"/>
                <line x1="52" y1="12" x2="12" y2="52" stroke="#1f2937" stroke-width="4" stroke-linecap="round"/>
                <circle cx="12" cy="12" r="8" fill="#374151" stroke="${statusColor}" stroke-width="2"/>
                <circle cx="52" cy="12" r="8" fill="#374151" stroke="${statusColor}" stroke-width="2"/>
                <circle cx="12" cy="52" r="8" fill="#374151" stroke="${statusColor}" stroke-width="2"/>
                <circle cx="52" cy="52" r="8" fill="#374151" stroke="${statusColor}" stroke-width="2"/>
                <ellipse cx="12" cy="12" rx="10" ry="3" fill="${statusColor}" opacity="0.7" class="propeller"/>
                <ellipse cx="52" cy="12" rx="10" ry="3" fill="${statusColor}" opacity="0.7" class="propeller"/>
                <ellipse cx="12" cy="52" rx="10" ry="3" fill="${statusColor}" opacity="0.7" class="propeller"/>
                <ellipse cx="52" cy="52" rx="10" ry="3" fill="${statusColor}" opacity="0.7" class="propeller"/>
                <rect x="24" y="24" width="16" height="16" rx="4" fill="#1f2937" stroke="${statusColor}" stroke-width="2"/>
                <circle cx="32" cy="32" r="4" fill="${statusColor}"/>
                <circle cx="32" cy="32" r="2" fill="#ffffff"/>
                <circle cx="32" cy="26" r="2" fill="#ef4444" class="blink"/>
              </svg>
            </div>
            <div class="drone-pulse" style="border-color: ${statusColor};"></div>
            <div class="drone-label" style="background: ${statusColor}; color: #1f2937;">${drone.id}</div>
            <div class="drone-signal" style="background: ${signalColor};">
              <svg viewBox="0 0 24 24" width="10" height="10" fill="white">
                <path d="M12 20.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM8.46 15.54a5 5 0 0 1 7.08 0M5.64 12.64a9 9 0 0 1 12.72 0"/>
              </svg>
            </div>
          </div>
          <style>
            .drone-container { position: relative; width: 56px; height: 56px; }
            .drone-label { position: absolute; bottom: -20px; left: 50%; transform: translateX(-50%); font-size: 9px; padding: 2px 8px; border-radius: 4px; white-space: nowrap; font-weight: 600; }
            .drone-signal { position: absolute; top: -8px; right: -8px; width: 18px; height: 18px; border-radius: 50%; display: flex; align-items: center; justify-content: center; }
            .drone-shadow { position: absolute; width: 48px; height: 12px; background: radial-gradient(ellipse, rgba(0,0,0,0.4) 0%, transparent 70%); bottom: -10px; left: 4px; animation: shadow-pulse 1s ease-in-out infinite; }
            .drone-body { position: relative; z-index: 2; filter: drop-shadow(0 6px 12px rgba(0,0,0,0.5)); }
            .drone-pulse { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 70px; height: 70px; border: 2px solid; border-radius: 50%; animation: pulse-ring 2s ease-out infinite; z-index: 1; }
            .propeller { transform-origin: center; animation: spin 0.08s linear infinite; }
            .blink { animation: blink 0.8s ease-in-out infinite; }
            @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
            @keyframes pulse-ring { 0% { transform: translate(-50%, -50%) scale(0.8); opacity: 1; } 100% { transform: translate(-50%, -50%) scale(1.6); opacity: 0; } }
            @keyframes shadow-pulse { 0%, 100% { transform: scale(1); opacity: 0.4; } 50% { transform: scale(1.15); opacity: 0.25; } }
            @keyframes blink { 0%, 100% { opacity: 1; } 50% { opacity: 0.2; } }
          </style>
        `,
        iconSize: [56, 56],
        iconAnchor: [28, 28],
      })
      setIcon(droneIcon)
    })
  }, [drone.status, drone.opacity, drone.id, drone.signalStrength])

  if (!icon) return null

  return (
    <Marker 
      position={[drone.lat, drone.lng]} 
      icon={icon}
      eventHandlers={{ click: onClick }}
    >
      <Popup>
        <div className="p-2 min-w-[200px]">
          <div className="font-bold text-emerald-600 mb-2 text-sm">Dron {drone.id}</div>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-gray-500">Estado:</span>
              <span className="font-medium" style={{ color: statusColorMap[drone.status] }}>
                {statusText[drone.status]}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Mision:</span>
              <span className="font-medium text-gray-700 max-w-[120px] truncate">
                {drone.mission}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-500">Bateria:</span>
              <div className="flex items-center gap-1">
                <div className="w-16 h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div 
                    className="h-full transition-all duration-500"
                    style={{ 
                      width: `${drone.battery}%`,
                      backgroundColor: drone.battery > 50 ? '#22c55e' : drone.battery > 20 ? '#f59e0b' : '#ef4444'
                    }}
                  />
                </div>
                <span className="font-mono">{drone.battery.toFixed(0)}%</span>
              </div>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-500">Senal:</span>
              <span className={`font-medium ${drone.signalStrength === 'strong' ? 'text-emerald-600' : 'text-amber-500'}`}>
                {drone.signalStrength === 'strong' ? 'Fuerte' : 'Debil'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Altitud:</span>
              <span className="font-mono">{drone.altitude}m</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Velocidad:</span>
              <span className="font-mono">{drone.speed.toFixed(1)} km/h</span>
            </div>
            {drone.targetCoords && (
              <div className="pt-1 border-t border-gray-200">
                <span className="text-gray-500 text-[10px]">Destino:</span>
                <span className="font-mono text-[10px] ml-1">
                  {drone.targetCoords[0].toFixed(4)}, {drone.targetCoords[1].toFixed(4)}
                </span>
              </div>
            )}
          </div>
        </div>
      </Popup>
    </Marker>
  )
}

function LivestockMarker({ 
  animal, 
  onClick,
  isHighlighted,
  onViewHistory,
  onSendDrone
}: { 
  animal: Livestock
  onClick: () => void
  isHighlighted: boolean
  onViewHistory: () => void
  onSendDrone: () => void
}) {
  const [icon, setIcon] = useState<L.DivIcon | null>(null)
  
  useEffect(() => {
    import("leaflet").then((L) => {
      const statusColor = statusColors[animal.status]
      const highlightStyle = isHighlighted 
        ? `border: 4px solid #8b5cf6; box-shadow: 0 0 20px #8b5cf6, 0 0 40px #8b5cf6; animation: highlight-pulse 1s ease-in-out infinite;` 
        : ""
      const size = isHighlighted ? 44 : 36
      
      const cowSvg = `
        <svg viewBox="0 0 32 32" width="${size}" height="${size}">
          <ellipse cx="16" cy="18" rx="10" ry="7" fill="#8B4513"/>
          <circle cx="24" cy="14" r="5" fill="#8B4513"/>
          <ellipse cx="21" cy="10" rx="2" ry="1.5" fill="#A0522D"/>
          <ellipse cx="27" cy="10" rx="2" ry="1.5" fill="#A0522D"/>
          <path d="M20 9 Q18 6 19 4" stroke="#F5DEB3" stroke-width="1.5" fill="none" stroke-linecap="round"/>
          <path d="M28 9 Q30 6 29 4" stroke="#F5DEB3" stroke-width="1.5" fill="none" stroke-linecap="round"/>
          <ellipse cx="12" cy="16" rx="3" ry="2" fill="#1a1a1a"/>
          <ellipse cx="18" cy="19" rx="2" ry="1.5" fill="#1a1a1a"/>
          <ellipse cx="26" cy="16" rx="2.5" ry="2" fill="#FFB6C1"/>
          <circle cx="23" cy="13" r="1" fill="#1a1a1a"/>
          <rect x="9" y="23" width="2" height="5" rx="1" fill="#5D3A1A"/>
          <rect x="14" y="23" width="2" height="5" rx="1" fill="#5D3A1A"/>
          <rect x="18" y="23" width="2" height="5" rx="1" fill="#5D3A1A"/>
          <rect x="21" y="23" width="2" height="5" rx="1" fill="#5D3A1A"/>
          <path d="M6 17 Q3 20 4 23" stroke="#8B4513" stroke-width="1.5" fill="none" stroke-linecap="round"/>
        </svg>
      `
      
      const sheepSvg = `
        <svg viewBox="0 0 32 32" width="${size}" height="${size}">
          <circle cx="14" cy="18" r="4" fill="#F5F5DC"/>
          <circle cx="18" cy="16" r="4" fill="#FFFAF0"/>
          <circle cx="12" cy="16" r="3.5" fill="#F5F5DC"/>
          <circle cx="16" cy="20" r="4" fill="#FFFAF0"/>
          <circle cx="20" cy="18" r="3.5" fill="#F5F5DC"/>
          <circle cx="10" cy="18" r="3" fill="#FFFAF0"/>
          <ellipse cx="24" cy="16" rx="4" ry="5" fill="#2F2F2F"/>
          <ellipse cx="21" cy="12" rx="2" ry="1" fill="#2F2F2F"/>
          <ellipse cx="27" cy="12" rx="2" ry="1" fill="#2F2F2F"/>
          <circle cx="23" cy="15" r="1" fill="#1a1a1a"/>
          <circle cx="23" cy="15" r="0.4" fill="#ffffff"/>
          <ellipse cx="26" cy="18" rx="1.5" ry="1" fill="#FFB6C1"/>
          <rect x="10" y="22" width="2" height="5" rx="1" fill="#2F2F2F"/>
          <rect x="14" y="22" width="2" height="5" rx="1" fill="#2F2F2F"/>
          <rect x="18" y="22" width="2" height="5" rx="1" fill="#2F2F2F"/>
          <rect x="20" y="22" width="2" height="5" rx="1" fill="#2F2F2F"/>
        </svg>
      `

      const livestockIcon = L.divIcon({
        className: "livestock-marker",
        html: `
          <div class="animal-marker" style="cursor: pointer; ${highlightStyle} border-radius: 50%; padding: 4px; background: ${isHighlighted ? 'rgba(139, 92, 246, 0.2)' : 'transparent'};">
            ${animal.type === "cow" ? cowSvg : sheepSvg}
            <div class="status-dot" style="background: ${statusColor};"></div>
            <div class="animal-id-label">${animal.id}</div>
            ${animal.status === "alert" ? '<div class="alert-ring"></div>' : ''}
          </div>
          <style>
            .animal-marker { position: relative; filter: drop-shadow(0 3px 6px rgba(0,0,0,0.35)); transition: transform 0.2s ease; }
            .animal-marker:hover { transform: scale(1.15); }
            .status-dot { position: absolute; top: 0; right: 0; width: 12px; height: 12px; border-radius: 50%; border: 2px solid white; box-shadow: 0 1px 3px rgba(0,0,0,0.3); }
            .animal-id-label { position: absolute; bottom: -16px; left: 50%; transform: translateX(-50%); background: rgba(0,0,0,0.8); color: white; font-size: 9px; padding: 1px 4px; border-radius: 3px; white-space: nowrap; font-weight: 600; }
            .alert-ring { position: absolute; top: -4px; right: -4px; width: 20px; height: 20px; border: 2px solid #fca5a5; border-radius: 50%; animation: alert-pulse 1s ease-out infinite; }
            @keyframes alert-pulse { 0% { transform: scale(1); opacity: 1; } 100% { transform: scale(1.5); opacity: 0; } }
            @keyframes highlight-pulse { 0%, 100% { box-shadow: 0 0 20px #8b5cf6, 0 0 40px #8b5cf6; } 50% { box-shadow: 0 0 30px #8b5cf6, 0 0 60px #8b5cf6; } }
          </style>
        `,
        iconSize: [size + 8, size + 8],
        iconAnchor: [(size + 8) / 2, size],
      })
      setIcon(livestockIcon)
    })
  }, [animal.type, animal.status, isHighlighted])

  if (!icon) return null

  const statusText = { active: "Activo", resting: "Descansando", alert: "Alerta" }
  const tempDiff = animal.temp - animal.avgTemp
  const tempTrend = tempDiff > 0.3 ? "up" : tempDiff < -0.3 ? "down" : "stable"

  return (
    <Marker 
      position={[animal.lat, animal.lng]} 
      icon={icon}
      eventHandlers={{ click: onClick }}
    >
      <Popup>
        <div className="p-2 min-w-[200px]">
          {/* Header */}
          <div className="flex items-center justify-between mb-2">
            <div className="font-bold text-sm flex items-center gap-2">
              {animal.type === "cow" ? "Vaca" : "Oveja"}
              <span className="font-mono text-xs bg-gray-100 px-1.5 py-0.5 rounded">
                {animal.id}
              </span>
            </div>
            <span 
              className="text-[10px] px-2 py-0.5 rounded-full text-white font-medium"
              style={{ background: statusColors[animal.status] }}
            >
              {statusText[animal.status]}
            </span>
          </div>
          
          {/* Stats */}
          <div className="space-y-1.5 text-xs border-t border-gray-100 pt-2">
            {/* Temperature with trend */}
            <div className="flex justify-between items-center">
              <span className="text-gray-500">Temperatura:</span>
              <div className="flex items-center gap-1">
                <span className={`font-mono font-medium ${animal.temp > 39.5 ? "text-red-500" : ""}`}>
                  {animal.temp.toFixed(1)}C
                </span>
                {tempTrend === "up" && <span className="text-red-500 text-[10px]">+{tempDiff.toFixed(1)}</span>}
                {tempTrend === "down" && <span className="text-blue-500 text-[10px]">{tempDiff.toFixed(1)}</span>}
                {tempTrend === "stable" && <span className="text-gray-400 text-[10px]">estable</span>}
              </div>
            </div>
            
            {/* Last movement */}
            <div className="flex justify-between">
              <span className="text-gray-500">Ultimo mov:</span>
              <span className={`font-mono ${animal.lastMovement > 30 ? "text-amber-500 font-medium" : ""}`}>
                hace {animal.lastMovement} min
              </span>
            </div>
            
            {/* Coordinates */}
            <div className="flex justify-between items-center">
              <span className="text-gray-500">Ubicacion:</span>
              <span className="font-mono text-[10px] bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded">
                {animal.lat.toFixed(4)}, {animal.lng.toFixed(4)}
              </span>
            </div>
          </div>
          
          {/* Action buttons */}
          <div className="flex gap-2 mt-3 pt-2 border-t border-gray-100">
            <button
              onClick={(e) => { e.stopPropagation(); onSendDrone(); }}
              className="flex-1 flex items-center justify-center gap-1 text-[10px] font-medium px-2 py-1.5 rounded-md bg-violet-100 text-violet-700 hover:bg-violet-200 transition-colors"
            >
              <Crosshair className="h-3 w-3" />
              Inspeccionar
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onViewHistory(); }}
              className="flex-1 flex items-center justify-center gap-1 text-[10px] font-medium px-2 py-1.5 rounded-md bg-emerald-100 text-emerald-700 hover:bg-emerald-200 transition-colors"
            >
              <History className="h-3 w-3" />
              Historial
            </button>
          </div>
        </div>
      </Popup>
    </Marker>
  )
}

function ZonePolygon({ zone, onClick, isSelected }: { zone: Zone; onClick: () => void; isSelected: boolean }) {
  return (
    <Polygon
      positions={zone.bounds}
      pathOptions={{
        color: zoneColors[zone.type],
        fillColor: zoneColors[zone.type],
        fillOpacity: isSelected ? 0.4 : 0.2,
        weight: isSelected ? 3 : 2,
      }}
      eventHandlers={{ click: onClick }}
    >
      <Popup>
        <div className="p-2 min-w-[180px]">
          <div className="font-bold mb-1 text-sm flex items-center gap-2">
            <div className="w-3 h-3 rounded-full" style={{ background: zoneColors[zone.type] }} />
            {zone.name}
          </div>
          <p className="text-xs text-gray-600">{zone.description}</p>
        </div>
      </Popup>
    </Polygon>
  )
}


function GateMarkerComponent({ gate, onClick }: { gate: GateMarker; onClick: () => void }) {
  const [icon, setIcon] = useState<L.DivIcon | null>(null)
  
  const statusColors = {
    open: "#ef4444",
    closing: "#f59e0b",
    closed: "#22c55e"
  }
  
  const statusText = {
    open: "Abierto",
    closing: "Cerrando...",
    closed: "Cerrado"
  }
  
  useEffect(() => {
    import("leaflet").then((L) => {
      const color = statusColors[gate.status]
      
      const gateIcon = L.divIcon({
        className: "gate-marker",
        html: `
          <div class="gate-container" style="cursor: pointer;">
            <div class="gate-icon" style="background: ${color}; transition: background 0.5s ease;">
              <svg viewBox="0 0 24 24" width="20" height="20" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none">
                ${gate.status === "closed" 
                  ? '<rect x="3" y="5" width="18" height="14" rx="1" /><line x1="9" y1="5" x2="9" y2="19" /><line x1="15" y1="5" x2="15" y2="19" />'
                  : '<line x1="3" y1="5" x2="3" y2="19" /><line x1="21" y1="5" x2="21" y2="19" /><line x1="3" y1="9" x2="8" y2="6" /><line x1="3" y1="15" x2="8" y2="12" /><line x1="21" y1="9" x2="16" y2="6" /><line x1="21" y1="15" x2="16" y2="12" />'}
              </svg>
            </div>
            <div class="gate-label" style="background: ${color};">${gate.name}</div>
            <div class="gate-status">${statusText[gate.status]}</div>
            ${gate.status === "closing" ? '<div class="gate-progress" style="width: ' + gate.animationProgress + '%;"></div>' : ''}
          </div>
          <style>
            .gate-container { position: relative; width: 36px; height: 36px; }
            .gate-icon { width: 36px; height: 36px; border-radius: 8px; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 8px rgba(0,0,0,0.3); }
            .gate-label { position: absolute; bottom: -18px; left: 50%; transform: translateX(-50%); font-size: 8px; padding: 2px 6px; border-radius: 3px; white-space: nowrap; font-weight: 600; color: white; }
            .gate-status { position: absolute; top: -16px; left: 50%; transform: translateX(-50%); font-size: 8px; padding: 1px 4px; border-radius: 2px; white-space: nowrap; background: rgba(0,0,0,0.7); color: white; }
            .gate-progress { position: absolute; bottom: -24px; left: 0; height: 3px; background: #22c55e; border-radius: 2px; transition: width 0.1s linear; }
            ${gate.status === "closing" ? '.gate-icon { animation: gate-pulse 0.5s ease-in-out infinite; }' : ''}
            @keyframes gate-pulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.1); } }
          </style>
        `,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      })
      setIcon(gateIcon)
    })
  }, [gate.status, gate.animationProgress, gate.name])

  if (!icon) return null

  return (
    <Marker 
      position={[gate.lat, gate.lng]} 
      icon={icon}
      eventHandlers={{ click: onClick }}
    >
      <Popup>
        <div className="p-2 min-w-[150px]">
          <div className="font-bold mb-1 text-sm">{gate.name}</div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full" style={{ background: statusColors[gate.status] }} />
            <span className="text-xs">{statusText[gate.status]}</span>
          </div>
          {gate.status === "closing" && (
            <div className="mt-2">
              <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-emerald-500 transition-all"
                  style={{ width: `${gate.animationProgress}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </Popup>
    </Marker>
  )
}

function IrrigationOverlay({ bounds, opacity }: { bounds: [number, number][], opacity: number }) {
  // Calculate center of bounds for the droplet icon
  const centerLat = bounds.reduce((sum, p) => sum + p[0], 0) / bounds.length
  const centerLng = bounds.reduce((sum, p) => sum + p[1], 0) / bounds.length

  const [icon, setIcon] = useState<any>(null)

  useEffect(() => {
    import("leaflet").then((L) => {
      const dropletIcon = L.divIcon({
        className: "irrigation-marker",
        html: `
          <div class="droplet-container">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#0ea5e9" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="droplet-icon">
              <path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"></path>
            </svg>
            <div class="droplet-waves"></div>
          </div>
          <style>
            .droplet-container { position: relative; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; }
            .droplet-icon { animation: droplet-bounce 1s ease-in-out infinite; z-index: 2; position: relative; }
            .droplet-waves { position: absolute; width: 100%; height: 100%; border-radius: 50%; border: 2px solid #0ea5e9; opacity: 0; animation: ripple 2s infinite; z-index: 1; }
            @keyframes droplet-bounce { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
            @keyframes ripple { 0% { transform: scale(0.5); opacity: 1; } 100% { transform: scale(3); opacity: 0; } }
          </style>
        `,
        iconSize: [40, 40],
        iconAnchor: [20, 20],
      })
      setIcon(dropletIcon)
    })
  }, [])

  return (
    <>
      <Polygon
        positions={bounds}
        pathOptions={{
          color: "#0ea5e9", // Sky blue
          fillColor: "#38bdf8",
          fillOpacity: 0.3 * opacity,
          weight: 2,
          opacity: 0.8 * opacity,
          dashArray: "10, 10",
        }}
      />
      {icon && (
        <Marker position={[centerLat, centerLng]} icon={icon} opacity={opacity} />
      )}
    </>
  )
}

function BaseMarkerComponent({ position }: { position: [number, number] }) {
  const [icon, setIcon] = useState<any>(null)

  useEffect(() => {
    import("leaflet").then((L) => {
      const baseIcon = L.divIcon({
        className: "base-marker",
        html: `
          <div class="flex flex-col items-center justify-center">
            <div class="w-16 h-16 bg-slate-800 border-2 border-slate-600 rounded-lg flex items-center justify-center shadow-lg relative">
              <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
                <polyline points="9 22 9 12 15 12 15 22"></polyline>
              </svg>
              <div class="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 rounded-full animate-pulse border-2 border-slate-800"></div>
            </div>
            <div class="bg-slate-800 text-white text-[12px] font-bold px-3 py-1 rounded mt-1 shadow-md border border-slate-600">
              BASE
            </div>
          </div>
        `,
        iconSize: [64, 90],
        iconAnchor: [32, 45],
      })
      setIcon(baseIcon)
    })
  }, [])

  if (!icon) return null

  return (
    <Marker position={position} icon={icon}>
      <Popup>
        <div className="p-2">
          <div className="font-bold text-slate-800 mb-1 text-sm">Base Operativa Drones</div>
          <p className="text-xs text-gray-600">Estación de carga y mantenimiento automático.</p>
        </div>
      </Popup>
    </Marker>
  )
}

export const DroneMap = forwardRef<DroneMapRef, DroneMapProps>(function DroneMap(
  { onViewHistory, targetCoordinates, highlightedAnimalId: externalHighlightedId, irrigationActive, irrigationZone, gatesClosed = [], flightAltitude, tempThreshold, simulationPaused = false, isPreview = false, onExpand },
  ref
) {
  const [mounted, setMounted] = useState(false)
  const [mapLayer, setMapLayer] = useState<MapLayer>("satellite")
  const [followTarget, setFollowTarget] = useState<[number, number] | null>(null)
  const [showZones, setShowZones] = useState(true)
  const [showLivestock, setShowLivestock] = useState(true)
  const [showPath, setShowPath] = useState(true)
  const [highlightedAnimal, setHighlightedAnimal] = useState<string | null>(null)
  const [selectedZone, setSelectedZone] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [showSearch, setShowSearch] = useState(false)
  
  // Multiple drones support
  const [drones, setDrones] = useState<DronePosition[]>([
    {
      id: "AgroEye-01",
      lat: patrolPoints[0][0],
      lng: patrolPoints[0][1],
      rotation: 0,
      battery: 87,
      altitude: 120,
      speed: 15,
      status: "flying",
      opacity: 1,
      signalStrength: "strong",
      mission: "Patrullaje sector norte"
    }
  ])
  const [activeDroneIndex, setActiveDroneIndex] = useState(0)
  const [targetIndex, setTargetIndex] = useState(0)
  const [livestock, setLivestock] = useState(initialLivestock)
  const [inspectionTarget, setInspectionTarget] = useState<[number, number] | null>(null)
  const [isReturningToBase, setIsReturningToBase] = useState(false)
  
  // Gates state
  const [gates, setGates] = useState<GateMarker[]>(initialGates)
  
  // Irrigation zones state
  const [activeIrrigationZones, setActiveIrrigationZones] = useState<IrrigationZone[]>([])
  
  // Get active drone
  const activeDrone = drones[activeDroneIndex]

  // Drone swap animation handler
  const triggerDroneSwap = useCallback(() => {
    const currentDrone = drones[activeDroneIndex]
    const lastPosition: [number, number] = [currentDrone.lat, currentDrone.lng]
    const currentMission = currentDrone.mission
    
    // Step 1: Start returning drone 01 to base with fading opacity
    setDrones(prev => prev.map((d, i) => 
      i === activeDroneIndex 
        ? { ...d, status: "swapping" as const, mission: "Retornando a base para carga", targetCoords: HANGAR_BASE }
        : d
    ))
    
    // Step 2: Spawn new drone at base after 500ms
    setTimeout(() => {
      const newDrone: DronePosition = {
        id: `AgroEye-0${drones.length + 1}`,
        lat: HANGAR_BASE[0],
        lng: HANGAR_BASE[1],
        rotation: 0,
        battery: 100,
        altitude: 0,
        speed: 0,
        status: "flying",
        opacity: 0.3,
        signalStrength: "strong",
        mission: "Iniciando relevo - En ascenso",
        targetCoords: lastPosition
      }
      setDrones(prev => [...prev, newDrone])
    }, 500)
    
    // Step 3: Animate both drones
    const swapInterval = setInterval(() => {
      setDrones(prev => {
        const updated = [...prev]
        
        // Drone 01 moves towards base and fades
        const oldDrone = updated[activeDroneIndex]
        if (oldDrone && oldDrone.status === "swapping") {
          const dlat = HANGAR_BASE[0] - oldDrone.lat
          const dlng = HANGAR_BASE[1] - oldDrone.lng
          const distance = Math.sqrt(dlat * dlat + dlng * dlng)
          
          if (distance < 0.001) {
            oldDrone.opacity = 0
            oldDrone.status = "returning"
            oldDrone.mission = "En estacion de carga"
          } else {
            const speed = 0.00008
            oldDrone.lat += (dlat / distance) * speed
            oldDrone.lng += (dlng / distance) * speed
            oldDrone.opacity = Math.max(0.2, oldDrone.opacity - 0.01)
          }
        }
        
        // New drone moves towards last position and appears
        const newDrone = updated[updated.length - 1]
        if (newDrone && newDrone.targetCoords) {
          const dlat = newDrone.targetCoords[0] - newDrone.lat
          const dlng = newDrone.targetCoords[1] - newDrone.lng
          const distance = Math.sqrt(dlat * dlat + dlng * dlng)
          
          if (distance < 0.001) {
            newDrone.opacity = 1
            newDrone.targetCoords = undefined
            newDrone.mission = currentMission
            newDrone.altitude = 120
            clearInterval(swapInterval)
            // Set new drone as active
            setActiveDroneIndex(updated.length - 1)
          } else {
            const speed = 0.00008
            newDrone.lat += (dlat / distance) * speed
            newDrone.lng += (dlng / distance) * speed
            newDrone.opacity = Math.min(1, newDrone.opacity + 0.02)
            newDrone.altitude = Math.min(120, newDrone.altitude + 2)
            newDrone.speed = 18 + Math.random() * 5
          }
        }
        
        return updated
      })
    }, 50)
    
    // Cleanup after 30 seconds max
    setTimeout(() => clearInterval(swapInterval), 30000)
  }, [drones, activeDroneIndex])
  
  // Close gate handler with animation
  const closeGate = useCallback((gateId: string) => {
    // Start closing animation
    setGates(prev => prev.map(g => 
      g.id === gateId ? { ...g, status: "closing", animationProgress: 0 } : g
    ))
    
    // Animate progress over 3 seconds
    const progressInterval = setInterval(() => {
      setGates(prev => prev.map(g => {
        if (g.id === gateId && g.status === "closing") {
          const newProgress = g.animationProgress + 3.33 // 3 seconds = 100%
          if (newProgress >= 100) {
            clearInterval(progressInterval)
            return { ...g, status: "closed", animationProgress: 100 }
          }
          return { ...g, animationProgress: newProgress }
        }
        return g
      }))
    }, 100)
    
    // After gate closes, send nearest drone to confirm
    setTimeout(() => {
      const gate = gates.find(g => g.id === gateId)
      if (gate) {
        setInspectionTarget([gate.lat, gate.lng])
        setDrones(prev => prev.map((d, i) => 
          i === activeDroneIndex 
            ? { ...d, status: "inspecting", mission: `Verificando cierre: ${gate.name}`, targetCoords: [gate.lat, gate.lng] }
            : d
        ))
        setFollowTarget([gate.lat, gate.lng])
        setTimeout(() => setFollowTarget(null), 2000)
      }
    }, 3500)
  }, [gates, activeDroneIndex])
  
  // Activate irrigation handler
  const activateIrrigation = useCallback((zoneId: string) => {
    const bounds = irrigationZoneBounds[zoneId]
    if (!bounds) return
    
    // Add irrigation zone with fade-in animation
    const newZone: IrrigationZone = {
      id: zoneId,
      bounds,
      active: true,
      opacity: 0
    }
    
    setActiveIrrigationZones(prev => [...prev.filter(z => z.id !== zoneId), newZone])
    
    // Fade in animation
    const fadeInInterval = setInterval(() => {
      setActiveIrrigationZones(prev => prev.map(z => {
        if (z.id === zoneId && z.opacity < 1) {
          return { ...z, opacity: Math.min(1, z.opacity + 0.1) }
        }
        return z
      }))
    }, 100)
    
    setTimeout(() => clearInterval(fadeInInterval), 1000)
    
    // Auto-deactivate after 20 seconds
    setTimeout(() => {
      // Fade out
      const fadeOutInterval = setInterval(() => {
        setActiveIrrigationZones(prev => {
          const zone = prev.find(z => z.id === zoneId)
          if (zone && zone.opacity > 0) {
            return prev.map(z => z.id === zoneId ? { ...z, opacity: Math.max(0, z.opacity - 0.1) } : z)
          }
          clearInterval(fadeOutInterval)
          return prev.filter(z => z.id !== zoneId)
        })
      }, 100)
    }, 20000)
  }, [])

  const herdAnimal = useCallback((animalId: string) => {
    // Move the animal gradually towards the base (Quarantine area)
    setLivestock(prev => {
      const animal = prev.find(a => a.id === animalId)
      if (!animal) return prev

      // Set drone to herd it
      setDrones(prevDrones => prevDrones.map((d, i) => 
        i === activeDroneIndex 
          ? { ...d, status: "inspecting", targetCoords: [animal.lat, animal.lng], mission: "Arreo autonomo activo" }
          : d
      ))

      const quarantineCoords = HANGAR_BASE
      let currentLat = animal.lat
      let currentLng = animal.lng

      const herdInterval = setInterval(() => {
        setLivestock(currentLivestock => currentLivestock.map(a => {
          if (a.id === animalId) {
            const dlat = quarantineCoords[0] - currentLat
            const dlng = quarantineCoords[1] - currentLng
            const distance = Math.sqrt(dlat * dlat + dlng * dlng)
            
            if (distance < 0.001) {
              clearInterval(herdInterval)
              return { ...a, status: "resting" }
            }
            
            // Move slowly towards quarantine
            const speed = 0.00008
            currentLat += (dlat / distance) * speed
            currentLng += (dlng / distance) * speed
            
            return { ...a, lat: currentLat, lng: currentLng }
          }
          return a
        }))

        // Keep drone hovering over the animal as it moves
        setDrones(prevDrones => prevDrones.map((d, i) => 
          i === activeDroneIndex 
            ? { ...d, targetCoords: [currentLat, currentLng] }
            : d
        ))
      }, 100)
      
      // Stop after 30 seconds max to prevent infinite loops
      setTimeout(() => clearInterval(herdInterval), 30000)
      
      return prev
    })
  }, [activeDroneIndex])

  // Expose methods via ref
  useImperativeHandle(ref, () => ({
    sendDroneToCoordinates: (coords: [number, number]) => {
      setIsReturningToBase(false)
      setInspectionTarget(coords)
      setDrones(prev => prev.map((d, i) => 
        i === activeDroneIndex 
          ? { ...d, status: "inspecting", targetCoords: coords, mission: "Inspeccion manual" }
          : d
      ))
      setFollowTarget(coords)
      setTimeout(() => setFollowTarget(null), 2000)
    },
    highlightAnimal: (animalId: string) => {
      setHighlightedAnimal(animalId)
      const animal = livestock.find(a => a.id === animalId)
      if (animal) {
        setFollowTarget([animal.lat, animal.lng])
        setTimeout(() => setFollowTarget(null), 2000)
      }
      setTimeout(() => setHighlightedAnimal(null), 10000)
    },
    centerOnCoordinates: (coords: [number, number]) => {
      setFollowTarget(coords)
      setTimeout(() => setFollowTarget(null), 2000)
    },
    triggerDroneSwap,
    closeGate,
    activateIrrigation,
    herdAnimal,
  }), [livestock, triggerDroneSwap, closeGate, activateIrrigation, herdAnimal, activeDroneIndex])

  // Sync external hardware settings
  useEffect(() => {
    if (flightAltitude !== undefined) {
      setDrones(prev => prev.map((d, i) => 
        i === activeDroneIndex ? { ...d, altitude: flightAltitude } : d
      ))
    }
  }, [flightAltitude, activeDroneIndex])

  useEffect(() => {
    if (tempThreshold !== undefined) {
      setLivestock(prev => prev.map(animal => {
        const isFever = animal.temp > tempThreshold
        if (isFever) return { ...animal, status: "alert" }
        // Si ya no tiene fiebre, lo volvemos a activo/descanso a menos que sea una alerta especial (como V-003 que es por perímetro)
        if (animal.status === "alert" && !isFever && animal.id !== "V-003") {
          return { ...animal, status: animal.type === "cow" ? "active" : "resting" }
        }
        return animal
      }))
    }
  }, [tempThreshold])

  // Handle external irrigation state
  useEffect(() => {
    if (irrigationActive && irrigationZone) {
      const zoneMatch = zones.find(z => z.name.toLowerCase().includes(irrigationZone.toLowerCase()))
      if (zoneMatch) {
        activateIrrigation(zoneMatch.id)
      } else {
        activateIrrigation("z1")
      }
    }
  }, [irrigationActive, irrigationZone, activateIrrigation])
  
  // Handle external gates closed
  useEffect(() => {
    gatesClosed.forEach(gateName => {
      const gate = gates.find(g => 
        (g.id === gateName || g.name.toLowerCase().includes(gateName.toLowerCase())) && 
        g.status === "open"
      )
      if (gate) {
        closeGate(gate.id)
      }
    })
  }, [gatesClosed, gates, closeGate])

  // Handle external target coordinates
  useEffect(() => {
    if (targetCoordinates) {
      setFollowTarget(targetCoordinates)
      setDrones(prev => prev.map((d, i) => 
        i === activeDroneIndex 
          ? { ...d, status: "inspecting", targetCoords: targetCoordinates, mission: "Inspeccion solicitada" }
          : d
      ))
      setInspectionTarget(targetCoordinates)
      setTimeout(() => setFollowTarget(null), 2000)
    }
  }, [targetCoordinates, activeDroneIndex])

  // Handle external highlighted animal
  useEffect(() => {
    if (externalHighlightedId) {
      setHighlightedAnimal(externalHighlightedId)
      const animal = livestock.find(a => a.id === externalHighlightedId)
      if (animal) {
        setFollowTarget([animal.lat, animal.lng])
        setTimeout(() => setFollowTarget(null), 2000)
      }
      setTimeout(() => setHighlightedAnimal(null), 10000)
    }
  }, [externalHighlightedId, livestock])

  useEffect(() => {
    setMounted(true)
  }, [])

  // Drone movement for active drone (patrol and inspection)
  useEffect(() => {
    if (!mounted) return

    const interval = setInterval(() => {
      // Return to base if simulation is paused
      if (simulationPaused) {
        setDrones(prev => prev.map((drone, index) => {
          if (index === activeDroneIndex && drone.status !== "returning") {
            return { ...drone, status: "returning", mission: "PAUSA: Regresando a base" }
          }
          
          if (drone.status === "returning") {
            const dlat = HANGAR_BASE[0] - drone.lat
            const dlng = HANGAR_BASE[1] - drone.lng
            const distance = Math.sqrt(dlat * dlat + dlng * dlng)
            
            if (distance < 0.0005) {
              return { ...drone, mission: "SISTEMA PAUSADO", speed: 0, altitude: 0 }
            }
            
            const speed = 0.00025
            return {
              ...drone,
              lat: drone.lat + (dlat / distance) * speed,
              lng: drone.lng + (dlng / distance) * speed,
              speed: 20,
              altitude: Math.max(20, drone.altitude - 1),
            }
          }
          return drone
        }))
        return
      }

      setDrones(prev => prev.map((drone, index) => {
        // Only move active drone or drones that are swapping/returning
        if (index !== activeDroneIndex && drone.status !== "swapping" && drone.status !== "returning") {
          return drone
        }
        
        // Skip if swapping (handled by swap animation)
        if (drone.status === "swapping") return drone
        
        // If inspecting, move towards inspection target
        if (drone.status === "inspecting" && inspectionTarget) {
          const dlat = inspectionTarget[0] - drone.lat
          const dlng = inspectionTarget[1] - drone.lng
          const distance = Math.sqrt(dlat * dlat + dlng * dlng)

          if (distance < 0.0003) {
            setTimeout(() => {
              setDrones(d => d.map((dr, i) => 
                i === activeDroneIndex 
                  ? { ...dr, status: "scanning", targetCoords: undefined, mission: "Escaneando zona" }
                  : dr
              ))
              setInspectionTarget(null)
              setTimeout(() => {
                setDrones(d => d.map((dr, i) => 
                  i === activeDroneIndex 
                    ? { ...dr, status: "flying", mission: "Patrullaje autonomo" }
                    : dr
                ))
              }, 5000)
            }, 100)
            return { ...drone, altitude: 80 }
          }

          const speed = 0.0002
          return {
            ...drone,
            lat: drone.lat + (dlat / distance) * speed,
            lng: drone.lng + (dlng / distance) * speed,
            battery: Math.max(0, drone.battery - 0.005),
            speed: 18 + Math.random() * 5,
            altitude: 90,
            signalStrength: Math.random() > 0.9 ? "weak" : "strong",
          }
        }
        
        // If returning to base
        if (drone.status === "returning") {
          const dlat = HANGAR_BASE[0] - drone.lat
          const dlng = HANGAR_BASE[1] - drone.lng
          const distance = Math.sqrt(dlat * dlat + dlng * dlng)
          
          if (distance < 0.0005) {
            return { ...drone, mission: "En estacion de carga", speed: 0 }
          }
          
          const speed = 0.0002
          return {
            ...drone,
            lat: drone.lat + (dlat / distance) * speed,
            lng: drone.lng + (dlng / distance) * speed,
            battery: Math.max(0, drone.battery - 0.003),
            speed: 15 + Math.random() * 5,
          }
        }

        // Normal patrol
        const target = patrolPoints[targetIndex]
        const dlat = target[0] - drone.lat
        const dlng = target[1] - drone.lng
        const distance = Math.sqrt(dlat * dlat + dlng * dlng)

        if (distance < 0.0005) {
          setTargetIndex((i) => (i + 1) % patrolPoints.length)
          const statuses: DronePosition["status"][] = ["flying", "scanning", "flying"]
          const missions = ["Patrullaje autonomo", "Escaneando terreno", "Monitoreo perimetral"]
          return { 
            ...drone, 
            status: statuses[Math.floor(Math.random() * statuses.length)],
            mission: missions[Math.floor(Math.random() * missions.length)]
          }
        }

        const speed = 0.00015
        const targetAltitude = flightAltitude || 120
        return {
          ...drone,
          lat: drone.lat + (dlat / distance) * speed,
          lng: drone.lng + (dlng / distance) * speed,
          battery: Math.max(0, drone.battery - 0.003),
          speed: 10 + Math.random() * 8,
          altitude: targetAltitude + (Math.random() * 4 - 2), // Slight wobble around the target altitude
          signalStrength: Math.random() > 0.95 ? "weak" : "strong",
        }
      }))
    }, 50)

    return () => clearInterval(interval)
  }, [mounted, targetIndex, inspectionTarget, activeDroneIndex])

  // Livestock movement
  useEffect(() => {
    if (!mounted || simulationPaused) return
    const interval = setInterval(() => {
      setLivestock(prev => prev.map(animal => ({
        ...animal,
        lat: animal.lat + (Math.random() - 0.5) * 0.0002,
        lng: animal.lng + (Math.random() - 0.5) * 0.0002,
        temp: Math.max(37.5, Math.min(40.5, animal.temp + (Math.random() - 0.5) * 0.1)),
        lastMovement: animal.status === "resting" ? animal.lastMovement + 1 : Math.max(0, animal.lastMovement + (Math.random() > 0.7 ? 1 : -1)),
      })))
    }, 3000)
    return () => clearInterval(interval)
  }, [mounted])

  const handleCenterDrone = useCallback(() => {
    if (activeDrone) {
      setFollowTarget([activeDrone.lat, activeDrone.lng])
      setTimeout(() => setFollowTarget(null), 2000)
    }
  }, [activeDrone])

  const handleSendDroneToAnimal = useCallback((animal: Livestock) => {
    setInspectionTarget([animal.lat, animal.lng])
    setDrones(prev => prev.map((d, i) => 
      i === activeDroneIndex 
        ? { ...d, status: "inspecting", targetCoords: [animal.lat, animal.lng], mission: `Inspeccionando ${animal.id}` }
        : d
    ))
  }, [activeDroneIndex])

  const handleSearchAnimal = useCallback((animalId: string) => {
    const animal = livestock.find(a => a.id.toLowerCase() === animalId.toLowerCase())
    if (animal) {
      setHighlightedAnimal(animal.id)
      setFollowTarget([animal.lat, animal.lng])
      setTimeout(() => setFollowTarget(null), 2000)
      setTimeout(() => setHighlightedAnimal(null), 10000)
      setSearchQuery("")
      setShowSearch(false)
    }
  }, [livestock])

  const filteredAnimals = searchQuery 
    ? livestock.filter(a => a.id.toLowerCase().includes(searchQuery.toLowerCase()))
    : []

  if (!mounted) {
    return (
      <Card className="border-border/50 bg-card/80 backdrop-blur-sm h-full">
        <CardContent className="p-3 h-full">
          <div className="w-full h-full min-h-[400px] bg-secondary/30 rounded-lg flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-muted-foreground text-sm">Cargando mapa satelital...</span>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  const cowCount = livestock.filter(l => l.type === "cow").length
  const sheepCount = livestock.filter(l => l.type === "sheep").length
  const alertCount = livestock.filter(l => l.status === "alert").length

  return (
    <Card className="border-border/50 bg-card/80 backdrop-blur-sm h-full">
      <CardContent className="p-0 h-full">

        {/* Map Container — full bleed */}
        <div className={cn(
          "relative rounded-xl overflow-hidden shadow-xl border border-emerald-500/20 bg-slate-900 group w-full",
          isPreview ? "h-[300px]" : "h-full"
        )}>
      {!mounted ? (
        <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900 text-emerald-500/50">
          <RefreshCw className="h-10 w-10 animate-spin mb-4" />
          <span className="font-mono text-sm uppercase tracking-widest">Inicializando SAT-LINK...</span>
        </div>
      ) : (
        <>
          <MapContainer
            center={CENTER}
            zoom={15}
            scrollWheelZoom={!isPreview}
            dragging={!isPreview}
            zoomControl={!isPreview}
            style={{ height: "100%", width: "100%", filter: "contrast(1.1) brightness(0.9) saturate(1.2)" }}
          >
            <TileLayer url={tileUrls[mapLayer]} attribution="&copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community" />
            
            <FollowController 
              targetPosition={followTarget || targetCoordinates || CENTER} 
              shouldFollow={!!(followTarget || targetCoordinates)} 
            />
            
            {mapLayer === "hybrid" && (
              <TileLayer
                url="https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
                opacity={0.8}
              />
            )}
            
            {showZones && zones.map((zone) => (
              <ZonePolygon 
                key={zone.id} 
                zone={zone}
                onClick={() => setSelectedZone(zone.id === selectedZone ? null : zone.id)}
                isSelected={zone.id === selectedZone}
              />
            ))}

            {showPath && (
              <Polyline
                positions={[...patrolPoints, patrolPoints[0]]}
                pathOptions={{
                  color: "#86efac",
                  weight: 2,
                  dashArray: "8, 12",
                  opacity: 0.7,
                }}
              />
            )}

            {/* Thermal Stress Overlay - Hot soil visualization */}
            {showZones && (
              <Circle
                center={[-34.605, -58.382]}
                radius={80}
                pathOptions={{
                  color: "transparent",
                  fillColor: "#ef4444",
                  fillOpacity: 0.2,
                }}
              >
                <Popup>
                  <div className="p-2 min-w-[150px]">
                    <div className="font-bold text-red-600 mb-1 text-sm">Foco de Calor Anómalo</div>
                    <p className="text-xs text-gray-600">Suelo a 42°C. Estrés térmico extremo.</p>
                  </div>
                </Popup>
              </Circle>
            )}

            {/* Thermal Stress Overlay - Inner core */}
            {showZones && (
              <Circle
                center={[-34.605, -58.382]}
                radius={30}
                pathOptions={{
                  color: "transparent",
                  fillColor: "#dc2626",
                  fillOpacity: 0.4,
                }}
              />
            )}

            {showLivestock && livestock.map((animal) => (
              <LivestockMarker 
                key={animal.id} 
                animal={animal}
                onClick={() => setHighlightedAnimal(animal.id === highlightedAnimal ? null : animal.id)}
                isHighlighted={animal.id === highlightedAnimal}
                onViewHistory={() => onViewHistory?.(animal.id)}
                onSendDrone={() => handleSendDroneToAnimal(animal)}
              />
            ))}

            {/* Gate Markers */}
            {gates.map((gate) => (
              <GateMarkerComponent 
                key={gate.id}
                gate={gate}
                onClick={() => {
                  if (gate.status === "open") {
                    closeGate(gate.id)
                  }
                }}
              />
            ))}

            {/* Irrigation overlay zones */}
            {activeIrrigationZones.map((zone) => (
              <IrrigationOverlay 
                key={zone.id}
                bounds={zone.bounds}
                opacity={zone.opacity}
              />
            ))}

            {/* Base Operativa Marker */}
            <BaseMarkerComponent position={HANGAR_BASE} />

            {/* Drone scan circles - one per drone */}
            {drones.filter(d => d.opacity > 0.3).map((drone) => (
              <Circle
                key={`circle-${drone.id}`}
                center={[drone.lat, drone.lng]}
                radius={drone.status === "inspecting" ? 150 : 250}
                pathOptions={{
                  color: drone.status === "inspecting" ? "#c4b5fd" : drone.status === "scanning" ? "#f59e0b" : drone.status === "swapping" ? "#f472b6" : "#22c55e",
                  fillColor: drone.status === "inspecting" ? "#c4b5fd" : drone.status === "scanning" ? "#f59e0b" : drone.status === "swapping" ? "#f472b6" : "#22c55e",
                  fillOpacity: 0.08 * drone.opacity,
                  weight: 1,
                  dashArray: drone.status === "scanning" || drone.status === "inspecting" ? "4, 4" : undefined,
                }}
              />
            ))}

            {/* Drone trajectory lines during swap or inspection */}
            {drones.filter(d => d.targetCoords && (d.status === "swapping" || d.status === "inspecting")).map((drone) => (
              <Polyline
                key={`trajectory-${drone.id}`}
                positions={[[drone.lat, drone.lng], drone.targetCoords!]}
                pathOptions={{
                  color: drone.status === "swapping" ? "#f472b6" : "#c4b5fd",
                  weight: 2,
                  dashArray: "6, 8",
                  opacity: 0.8 * drone.opacity,
                }}
              />
            ))}

            {/* All drone markers */}
            {drones.filter(d => d.opacity > 0).map((drone) => (
              <MovingDroneMarker 
                key={drone.id}
                drone={drone}
                onClick={handleCenterDrone}
              />
            ))}
          </MapContainer>

          {/* HUD Elements */}
          {!isPreview && (
            <>
            {/* Top info bar */}
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[1000] pointer-events-auto">
              <div className="bg-background/90 backdrop-blur-sm rounded-full px-3 py-1.5 border border-border/50 shadow-lg flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                  <span className="text-xs font-semibold text-emerald-600">EN VIVO</span>
                </div>
                <div className="h-3 w-px bg-border" />
                <Badge variant="outline" className="text-[10px] bg-emerald-50 text-emerald-600 border-emerald-200 py-0">
                  {cowCount} Vacas
                </Badge>
                <Badge variant="outline" className="text-[10px] bg-sky-50 text-sky-600 border-sky-200 py-0">
                  {sheepCount} Ovejas
                </Badge>
                {alertCount > 0 && (
                  <Badge className="text-[10px] bg-rose-500 text-white border-rose-600 animate-pulse py-0">
                    {alertCount} Alertas
                  </Badge>
                )}
                <div className="h-3 w-px bg-border" />
                <button
                  onClick={() => setShowSearch(!showSearch)}
                  className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Search className="h-3 w-3" />
                  Buscar
                </button>
              </div>
              {/* Search dropdown */}
              {showSearch && (
                <div className="mt-2 bg-background/95 backdrop-blur-sm rounded-xl border border-border/50 shadow-xl p-2 min-w-[240px]">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      placeholder="ID del animal (ej: V-003)"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && filteredAnimals[0] && handleSearchAnimal(filteredAnimals[0].id)}
                      className="pl-7 h-8 text-xs"
                      autoFocus
                    />
                    {searchQuery && (
                      <button onClick={() => setSearchQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2">
                        <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
                      </button>
                    )}
                  </div>
                  {searchQuery && filteredAnimals.length > 0 && (
                    <div className="mt-1 max-h-40 overflow-y-auto">
                      {filteredAnimals.map((animal) => (
                        <button
                          key={animal.id}
                          onClick={() => { handleSearchAnimal(animal.id); setShowSearch(false); }}
                          className="w-full flex items-center justify-between p-2 hover:bg-secondary/50 rounded-lg transition-colors text-left"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-xs">{animal.id}</span>
                            <span className="text-[10px] text-muted-foreground">{animal.type === "cow" ? "Vaca" : "Oveja"}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full text-white" style={{ background: statusColors[animal.status] }}>
                              {animal.status === "active" ? "Activo" : animal.status === "resting" ? "Desc." : "Alerta"}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                  {searchQuery && filteredAnimals.length === 0 && (
                    <p className="text-[10px] text-muted-foreground p-2 text-center">No encontrado: {searchQuery}</p>
                  )}
                </div>
              )}
            </div>

            <div className="absolute top-4 left-4 z-[1000] flex flex-col gap-3 pointer-events-none">
              <div className="bg-background/95 backdrop-blur-sm rounded-lg p-1.5 border border-border/50 shadow-lg pointer-events-auto">
                <div className="flex flex-col gap-1">
                  {[
                    { key: "satellite" as MapLayer, icon: "S", label: "Satelite" },
                    { key: "terrain" as MapLayer, icon: "T", label: "Terreno" },
                    { key: "hybrid" as MapLayer, icon: "H", label: "Hibrido" },
                  ].map((layer) => (
                    <button
                      key={layer.key}
                      onClick={() => setMapLayer(layer.key)}
                      className={`w-8 h-8 rounded-md text-xs font-bold transition-all ${
                        mapLayer === layer.key
                          ? "bg-emerald-500 text-white shadow-md"
                          : "bg-secondary/80 hover:bg-secondary text-foreground"
                      }`}
                      title={layer.label}
                    >
                      {layer.icon}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-background/95 backdrop-blur-sm rounded-lg p-1.5 border border-border/50 shadow-lg pointer-events-auto">
                <div className="flex flex-col gap-1">
                  <button
                    onClick={() => setShowZones(!showZones)}
                    className={`w-8 h-8 rounded-md text-xs transition-all flex items-center justify-center ${
                      showZones ? "bg-sky-100 text-sky-600" : "bg-secondary/80 text-muted-foreground"
                    }`}
                    title="Mostrar zonas"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="3" width="18" height="18" rx="2"/>
                    </svg>
                  </button>
                  <button
                    onClick={() => setShowLivestock(!showLivestock)}
                    className={`w-8 h-8 rounded-md text-xs transition-all flex items-center justify-center ${
                      showLivestock ? "bg-amber-100 text-amber-600" : "bg-secondary/80 text-muted-foreground"
                    }`}
                    title="Mostrar ganado"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                      <circle cx="12" cy="12" r="3"/>
                      <circle cx="6" cy="8" r="2"/>
                      <circle cx="18" cy="8" r="2"/>
                      <circle cx="6" cy="16" r="2"/>
                      <circle cx="18" cy="16" r="2"/>
                    </svg>
                  </button>
                  <button
                    onClick={() => setShowPath(!showPath)}
                    className={`w-8 h-8 rounded-md text-xs transition-all flex items-center justify-center ${
                      showPath ? "bg-emerald-100 text-emerald-600" : "bg-secondary/80 text-muted-foreground"
                    }`}
                    title="Mostrar ruta"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 2">
                      <path d="M3 12h18M12 3v18"/>
                    </svg>
                  </button>
                </div>
              </div>
            </div>
            </>
          )}

          {/* Drone panel */}
          {!isPreview && (
            <div className="absolute bottom-3 left-3 right-3 z-[1000]">
              <div className="bg-background/95 backdrop-blur-sm rounded-lg p-3 border border-border/50 shadow-lg">
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <div className={`w-2.5 h-2.5 rounded-full animate-pulse ${
                        activeDrone?.status === "inspecting" ? "bg-violet-500" :
                        activeDrone?.status === "scanning" ? "bg-amber-500" :
                        activeDrone?.status === "swapping" ? "bg-pink-500" :
                        activeDrone?.status === "returning" ? "bg-sky-500" : "bg-emerald-500"
                      }`} />
                      <span className="text-xs font-medium">{activeDrone?.id || "AgroEye-01"}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                        activeDrone?.status === "inspecting" ? "bg-violet-100 text-violet-700" :
                        activeDrone?.status === "scanning" ? "bg-amber-100 text-amber-700" :
                        activeDrone?.status === "swapping" ? "bg-pink-100 text-pink-700" :
                        activeDrone?.status === "returning" ? "bg-sky-100 text-sky-700" : "bg-emerald-100 text-emerald-700"
                      }`}>
                        {activeDrone?.status === "flying" ? "En vuelo" : 
                         activeDrone?.status === "scanning" ? "Escaneando" : 
                         activeDrone?.status === "inspecting" ? "Inspeccionando" : 
                         activeDrone?.status === "swapping" ? "Relevo" : 
                         activeDrone?.status === "returning" ? "Retornando" : "En vuelo"}
                      </span>
                    </div>
                    <div className="h-4 w-px bg-border hidden sm:block" />
                    <div className="hidden sm:flex items-center gap-3 text-xs">
                      <div>
                        <span className="text-muted-foreground">Alt: </span>
                        <span className="font-mono font-medium">{activeDrone?.altitude || 0}m</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Vel: </span>
                        <span className="font-mono font-medium">{(activeDrone?.speed || 0).toFixed(1)}km/h</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Bat: </span>
                        <span className={`font-mono font-medium ${(activeDrone?.battery || 0) < 20 ? "text-rose-500" : ""}`}>
                          {(activeDrone?.battery || 0).toFixed(0)}%
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Senal: </span>
                        <span className={`font-mono font-medium ${activeDrone?.signalStrength === 'strong' ? 'text-emerald-600' : 'text-amber-500'}`}>
                          {activeDrone?.signalStrength === 'strong' ? 'Fuerte' : 'Debil'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {drones.length > 1 && (
                      <Badge variant="outline" className="text-[10px] bg-pink-50 text-pink-600 border-pink-200">
                        {drones.filter(d => d.opacity > 0.3).length} Drones
                      </Badge>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={triggerDroneSwap}
                      className="h-7 text-xs gap-1.5"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Cambiar Dron
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleCenterDrone}
                      className="h-7 text-xs gap-1.5"
                    >
                      <Crosshair className="h-3.5 w-3.5" />
                      Centrar
                    </Button>
                  </div>
                </div>
                {/* Mission display */}
                {activeDrone?.mission && (
                  <div className="mt-2 pt-2 border-t border-border/50">
                    <span className="text-[10px] text-muted-foreground">Mision actual: </span>
                    <span className="text-[10px] font-medium text-foreground">{activeDrone.mission}</span>
                  </div>
                )}
              </div>
            </div>
          )}
          {!isPreview && (
            <div className="absolute top-3 right-3 z-[1000] bg-background/95 backdrop-blur-sm rounded-lg p-2.5 border border-border/50 shadow-lg text-[11px] space-y-2">
            <div className="font-medium text-xs mb-1.5 text-muted-foreground">Leyenda</div>
            <div className="space-y-1.5">
              {[
                { color: zoneColors.safe, label: "Zona Segura" },
                { color: zoneColors.warning, label: "Precaucion" },
                { color: zoneColors.danger, label: "Peligro" },
                { color: zoneColors.monitored, label: "Monitoreado" },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded" style={{ background: item.color, opacity: 0.6 }} />
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-border/50 pt-2 mt-2 space-y-1.5">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-emerald-500" />
                <span>Activo</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-sky-500" />
                <span>Descansando</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-rose-500" />
                <span>Alerta</span>
              </div>
            </div>
          </div>
        )}

          {/* Highlighted animal info panel */}
          {highlightedAnimal && !isPreview && (
            <div className="absolute top-14 left-1/2 -translate-x-1/2 z-[1000]">
              <div className="bg-violet-500 text-white px-4 py-2 rounded-full shadow-lg flex items-center gap-2 animate-bounce">
                <Crosshair className="h-4 w-4" />
                <span className="text-sm font-medium">Animal {highlightedAnimal} localizado</span>
                <button
                  onClick={() => setHighlightedAnimal(null)}
                  className="ml-1 p-0.5 rounded-full hover:bg-white/20"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Mini View Expand Button */}
          {isPreview && (
            <div className="absolute bottom-4 right-4 z-[1000]">
              <Button 
                onClick={onExpand}
                className="bg-emerald-500 hover:bg-emerald-600 text-white shadow-lg shadow-emerald-500/20 group/btn pointer-events-auto"
              >
                <Navigation className="h-4 w-4 mr-2 group-hover/btn:translate-x-1 group-hover/btn:-translate-y-1 transition-transform" />
                Explorar Mapa Completo
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  </CardContent>
</Card>
)
})
