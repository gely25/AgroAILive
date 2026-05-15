"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { 
  X, Crosshair, Thermometer, Navigation, Signal, Battery, 
  Plane, Target, Lock, Unlock, Video, ZoomIn, ZoomOut,
  Activity, Gauge, Compass, AlertTriangle, CheckCircle, RefreshCw,
  Home, Eye, ArrowLeftRight, Droplets, Radio
} from "lucide-react"
import { cn } from "@/lib/utils"
import dynamic from "next/dynamic"

// Dynamic imports for Leaflet (no SSR)
const MapContainer = dynamic(
  () => import("react-leaflet").then((mod) => mod.MapContainer),
  { ssr: false }
)
const TileLayer = dynamic(
  () => import("react-leaflet").then((mod) => mod.TileLayer),
  { ssr: false }
)
const Circle = dynamic(
  () => import("react-leaflet").then((mod) => mod.Circle),
  { ssr: false }
)

import "leaflet/dist/leaflet.css"

// ArcGIS Satellite tiles URL
const SATELLITE_TILE_URL = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"

// Farm center coordinates (Buenos Aires rural area)
const FARM_CENTER: [number, number] = [-34.605, -58.375]
const BASE_COORDS: [number, number] = [-34.612, -58.392]

// Map zoom controller component
function MapZoomController({ 
  targetCoords,
  phase,
  onTransitionComplete
}: { 
  targetCoords: [number, number]
  phase: "map" | "transitioning" | "camera"
  onTransitionComplete: () => void
}) {
  const [MapHookComponent, setMapHookComponent] = useState<React.ComponentType | null>(null)

  useEffect(() => {
    import("react-leaflet").then((mod) => {
      const Component = () => {
        const map = mod.useMap()
        
        useEffect(() => {
          if (phase === "map" && map) {
            // Start at farm overview
            map.setView(FARM_CENTER, 14, { animate: false })
          } else if (phase === "transitioning" && map) {
            // Animate zoom to target - very fast transition
            map.flyTo(targetCoords, 18, { duration: 0.5 })
            
            // Trigger transition complete after animation
            const timeout = setTimeout(() => {
              onTransitionComplete()
            }, 600)
            return () => clearTimeout(timeout)
          }
        }, [map, phase])
        
        return null
      }
      setMapHookComponent(() => Component)
    })
  }, [phase, targetCoords, onTransitionComplete])

  if (!MapHookComponent) return null
  return <MapHookComponent />
}

// Drone marker component for the map - uses Circle as alternative
function DroneMarker({ position }: { position: [number, number] }) {
  return (
    <>
      <Circle 
        center={position}
        radius={30}
        pathOptions={{
          color: "#22c55e",
          fillColor: "#22c55e",
          fillOpacity: 0.4,
          weight: 2
        }}
      />
      <Circle 
        center={position}
        radius={10}
        pathOptions={{
          color: "#4ade80",
          fillColor: "#22c55e",
          fillOpacity: 1,
          weight: 3
        }}
      />
    </>
  )
}

// Target pulsing marker - uses Circle
function TargetMarker({ position, type }: { position: [number, number]; type: string }) {
  const getColor = () => {
    switch(type) {
      case "fire": return "#ef4444"
      case "temperature": return "#f59e0b"
      case "gate": return "#3b82f6"
      case "animal": return "#8b5cf6"
      case "humidity": return "#06b6d4"
      default: return "#22c55e"
    }
  }
  
  const color = getColor()
  
  return (
    <>
      <Circle 
        center={position}
        radius={80}
        pathOptions={{
          color: color,
          fillColor: color,
          fillOpacity: 0.2,
          weight: 2,
          dashArray: "5, 5"
        }}
      />
      <Circle 
        center={position}
        radius={40}
        pathOptions={{
          color: color,
          fillColor: color,
          fillOpacity: 0.4,
          weight: 3
        }}
      />
      <Circle 
        center={position}
        radius={15}
        pathOptions={{
          color: color,
          fillColor: color,
          fillOpacity: 1,
          weight: 2
        }}
      />
    </>
  )
}

export type InspectionTargetType = "animal" | "gate" | "zone" | "drone" | "base" | "fire" | "temperature" | "humidity"

export interface InspectionTarget {
  id: string
  type: InspectionTargetType
  name: string
  coordinates: [number, number]
  temperature?: number
  status?: string
  gateState?: "open" | "closed" | "closing"
  droneBattery?: number
  droneSignal?: number
  // Additional data for specific types
  animalCount?: number // For temperature stress (grouped animals)
  humidityLevel?: number // For humidity alerts
  fireRiskLevel?: "low" | "medium" | "high" | "critical" // For fire alerts
  windSpeed?: number // For fire alerts
}

interface InspectionCameraViewProps {
  target: InspectionTarget
  droneId: string
  droneBattery: number
  droneAltitude: number
  onClose: () => void
  onExecuteAction?: (actionType: string, targetId: string) => void
  onSwitchTarget?: (targetId: string) => void
  irrigationActive?: boolean
}

export function InspectionCameraView({
  target,
  droneId,
  droneBattery,
  droneAltitude,
  onClose,
  onExecuteAction,
  onSwitchTarget,
  irrigationActive = false
}: InspectionCameraViewProps) {
  const [isLoading, setIsLoading] = useState(true)
  const [loadingStep, setLoadingStep] = useState<"connecting" | "streaming" | "ready">("connecting")
  const [zoomLevel, setZoomLevel] = useState(1)
  const [isTracking, setIsTracking] = useState(false)
  const [trackingBoxPosition, setTrackingBoxPosition] = useState({ x: 50, y: 50 })
  const [currentTime, setCurrentTime] = useState(new Date())
  const [signalStrength, setSignalStrength] = useState(95)
  const [noiseIntensity, setNoiseIntensity] = useState(0)
  const [gateAnimationProgress, setGateAnimationProgress] = useState(0)
  const [gateState, setGateState] = useState<"open" | "closing" | "closed">(target.gateState || "open")
  const [actionExecuting, setActionExecuting] = useState(false)
  const [actionSuccess, setActionSuccess] = useState(false)
  const [biometricTemp, setBiometricTemp] = useState(target.temperature || 38.5)
  const [tempBlinking, setTempBlinking] = useState(false)
  const [bandwidth, setBandwidth] = useState("Alto")
  const [isExiting, setIsExiting] = useState(false)
  const [animalPosition, setAnimalPosition] = useState({ x: 50, y: 55 })
  const [animalLegPhase, setAnimalLegPhase] = useState(0)
  const [gateAngle, setGateAngle] = useState(target.gateState === "closed" ? 0 : 90) // Start closed if already closed
  const [isEscaped, setIsEscaped] = useState(target.id === "V-003")
  const containerRef = useRef<HTMLDivElement>(null)
  
  // Drone swap animation states
  const [droneSwapInitiated, setDroneSwapInitiated] = useState(false)
  const [drone1Position, setDrone1Position] = useState({ x: 75, y: 30 }) // Starts in field
  const [drone2Position, setDrone2Position] = useState({ x: 15, y: 85 }) // Starts at base
  
  // Observation state
  const [observationActive, setObservationActive] = useState(false)

  // Map-first view state - show map overview before zooming to camera
  const [viewPhase, setViewPhase] = useState<"map" | "transitioning" | "camera">("map")

  // Simulate initial loading with latency
  useEffect(() => {
    const connectTimeout = setTimeout(() => {
      setLoadingStep("streaming")
    }, 500)

    const streamTimeout = setTimeout(() => {
      setLoadingStep("ready")
      setNoiseIntensity(0.15)
    }, 1200)

    return () => {
      clearTimeout(connectTimeout)
      clearTimeout(streamTimeout)
    }
  }, [])

  // Map-first transition: show map overview, then start zoom animation via Leaflet
  useEffect(() => {
    // Show map overview briefly, then start transitioning quickly
    const mapShowTimeout = setTimeout(() => {
      setViewPhase("transitioning")
    }, 600)
    
    return () => clearTimeout(mapShowTimeout)
  }, [])

  // Sync gate state when target updates (e.g., when closed from parent)
  useEffect(() => {
    if (target.gateState === "closed" && gateState !== "closed") {
      setGateState("closed")
      setGateAngle(0)
      setActionSuccess(true)
    }
  }, [target.gateState, gateState])

  // Update time for HUD
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  // Simulate signal fluctuation
  useEffect(() => {
    const interval = setInterval(() => {
      setSignalStrength(prev => {
        const fluctuation = (Math.random() - 0.5) * 10
        return Math.max(70, Math.min(100, prev + fluctuation))
      })
      if (Math.random() < 0.1) {
        setNoiseIntensity(0.3)
        setTimeout(() => setNoiseIntensity(0.1), 200)
      }
    }, 2000)
    return () => clearInterval(interval)
  }, [])

  // Animal movement simulation - realistic cow movement
  useEffect(() => {
    if (target.type === "animal" && !isLoading) {
      const interval = setInterval(() => {
        // Move animal slowly and naturally
        setAnimalPosition(prev => ({
          x: Math.max(35, Math.min(65, prev.x + (Math.random() - 0.5) * 2)),
          y: Math.max(45, Math.min(65, prev.y + (Math.random() - 0.5) * 1.5))
        }))
        // Leg animation phase
        setAnimalLegPhase(prev => (prev + 1) % 4)
      }, 600)
      return () => clearInterval(interval)
    }
  }, [target.type, isLoading])

  // Animal tracking - follows the animal position
  useEffect(() => {
    if (target.type === "animal" && isTracking) {
      const interval = setInterval(() => {
        setTrackingBoxPosition(prev => ({
          x: prev.x + (animalPosition.x - prev.x) * 0.3,
          y: prev.y + (animalPosition.y - prev.y) * 0.3
        }))
        setBiometricTemp(prev => {
          const fluctuation = (Math.random() - 0.5) * 0.3
          return Math.max(37.5, Math.min(41, prev + fluctuation))
        })
        setTempBlinking(prev => !prev)
      }, 400)
      return () => clearInterval(interval)
    }
  }, [target.type, isTracking, animalPosition])

  // Auto-enable tracking for animals
  useEffect(() => {
    if (target.type === "animal" && !isLoading) {
      setTimeout(() => setIsTracking(true), 500)
    }
  }, [target.type, isLoading])

  // Gate closing animation - visual gate rotation
  useEffect(() => {
    if (gateState === "closing") {
      const interval = setInterval(() => {
        setGateAngle(prev => {
          const newAngle = prev - 2
          if (newAngle <= 0) {
            clearInterval(interval)
            return 0
          }
          return newAngle
        })
      }, 50)
      return () => clearInterval(interval)
    }
  }, [gateState])

  // Drone swap animation - animate both drones moving
  useEffect(() => {
    if (droneSwapInitiated && target.type === "drone") {
      // Drone 1 returns to base (from field to base)
      const drone1Interval = setInterval(() => {
        setDrone1Position(prev => {
          const targetX = 15 // Base X
          const targetY = 85 // Base Y
          const dx = (targetX - prev.x) * 0.03
          const dy = (targetY - prev.y) * 0.03
          if (Math.abs(targetX - prev.x) < 1 && Math.abs(targetY - prev.y) < 1) {
            clearInterval(drone1Interval)
            return { x: targetX, y: targetY }
          }
          return { x: prev.x + dx, y: prev.y + dy }
        })
      }, 50)

      // Drone 2 goes to field (from base to field) - starts after 1 second
      const drone2Timeout = setTimeout(() => {
        const drone2Interval = setInterval(() => {
          setDrone2Position(prev => {
            const targetX = 70 // Field X
            const targetY = 35 // Field Y
            const dx = (targetX - prev.x) * 0.025
            const dy = (targetY - prev.y) * 0.025
            if (Math.abs(targetX - prev.x) < 1 && Math.abs(targetY - prev.y) < 1) {
              clearInterval(drone2Interval)
              return { x: targetX, y: targetY }
            }
            return { x: prev.x + dx, y: prev.y + dy }
          })
        }, 50)
        return () => clearInterval(drone2Interval)
      }, 1000)

      return () => {
        clearInterval(drone1Interval)
        clearTimeout(drone2Timeout)
      }
    }
  }, [droneSwapInitiated, target.type])

  const handleZoomIn = () => setZoomLevel(prev => Math.min(4, prev + 0.5))
  const handleZoomOut = () => setZoomLevel(prev => Math.max(1, prev - 0.5))

  const handleClose = useCallback(() => {
    setIsExiting(true)
    setTimeout(() => {
      onClose()
    }, 600)
  }, [onClose])

  const handleGateAction = useCallback(() => {
    if (actionExecuting) return
    
    setActionExecuting(true)
    setGateState("closing")
    setNoiseIntensity(0.25)
    
    const interval = setInterval(() => {
      setGateAnimationProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval)
          return 100
        }
        return prev + 2
      })
    }, 60)

    setTimeout(() => {
      setGateState("closed")
      setGateAngle(0) // Ensure visual is closed
      setActionExecuting(false)
      setActionSuccess(true)
      setNoiseIntensity(0.1)
      if (onExecuteAction) {
        // For escape scenario (V-003), the gate is always Portón Norte
        onExecuteAction("close_gate", isEscaped ? "gate-north" : target.id)
      }
      setTimeout(() => setActionSuccess(false), 3000)
    }, 3000)
  }, [actionExecuting, onExecuteAction, target.id])

  const formatCoordinates = (coords: [number, number]) => {
    const lat = coords[0]
    const lng = coords[1]
    const latDir = lat >= 0 ? "N" : "S"
    const lngDir = lng >= 0 ? "E" : "W"
    return `${Math.abs(lat).toFixed(5)}°${latDir} ${Math.abs(lng).toFixed(5)}°${lngDir}`
  }

  // SVG Cow component for camera view with enhanced bounding box
  const CowSilhouette = ({ x, y, legPhase, isSick = false }: { x: number; y: number; legPhase: number; isSick?: boolean }) => {
    const legOffsets = [
      [0, 2, 0, 2],
      [2, 0, 2, 0],
      [0, 2, 0, 2],
      [2, 0, 2, 0],
    ][legPhase]
    
    return (
      <div 
        className="absolute transition-all duration-500 ease-out"
        style={{ 
          left: `${x}%`, 
          top: `${y}%`, 
          transform: 'translate(-50%, -50%)' 
        }}
      >
        {/* Enhanced AI Bounding Box - Digital Style */}
        <div className="absolute -inset-6 pointer-events-none">
          {/* Main bounding box - thinner, sharper */}
          <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            {/* Outer frame with corner accents */}
            <rect x="5" y="5" width="90" height="90" fill="none" stroke="#8b5cf6" strokeWidth="0.8" strokeDasharray="4 2" opacity="0.6" />
            
            {/* Corner brackets - AI detection style */}
            <path d="M5 20 L5 5 L20 5" fill="none" stroke="#8b5cf6" strokeWidth="2" />
            <path d="M80 5 L95 5 L95 20" fill="none" stroke="#8b5cf6" strokeWidth="2" />
            <path d="M95 80 L95 95 L80 95" fill="none" stroke="#8b5cf6" strokeWidth="2" />
            <path d="M20 95 L5 95 L5 80" fill="none" stroke="#8b5cf6" strokeWidth="2" />
            
            {/* Inner tracking marks */}
            <line x1="50" y1="0" x2="50" y2="8" stroke="#8b5cf6" strokeWidth="1" opacity="0.5" />
            <line x1="50" y1="92" x2="50" y2="100" stroke="#8b5cf6" strokeWidth="1" opacity="0.5" />
            <line x1="0" y1="50" x2="8" y2="50" stroke="#8b5cf6" strokeWidth="1" opacity="0.5" />
            <line x1="92" y1="50" x2="100" y2="50" stroke="#8b5cf6" strokeWidth="1" opacity="0.5" />
          </svg>
          
          {/* Temperature display over bounding box - PARPADEANDO */}
          <div className={cn(
            "absolute -top-8 left-1/2 -translate-x-1/2 px-3 py-1 rounded border font-mono text-sm font-bold whitespace-nowrap",
            biometricTemp > 39.5 
              ? "bg-rose-500/30 border-rose-500/60 text-rose-400" 
              : "bg-emerald-500/30 border-emerald-500/60 text-emerald-400",
            tempBlinking && biometricTemp > 39.5 ? "opacity-50" : "opacity-100"
          )}>
            <Thermometer className="inline h-3 w-3 mr-1" />
            {biometricTemp.toFixed(1)}°C
          </div>
          
          {/* ID Tag below box */}
          <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-violet-500/30 border border-violet-500/50 rounded text-violet-300 font-mono text-[10px] whitespace-nowrap">
            {target.id || "V-002"} • TRACKING
          </div>
        </div>
        
        <svg width="80" height="80" viewBox="0 0 32 32" className="drop-shadow-lg relative z-10" style={{ transform: 'translate(0, -10px)' }}>
          {isSick ? (
            // SICK COW - Exact map marker shape + fever lines
            <g>
              {/* Cow from map marker */}
              <ellipse cx="16" cy="18" rx="10" ry="7" fill="#8B4513"/>
              <circle cx="24" cy="14" r="5" fill="#8B4513"/>
              <ellipse cx="21" cy="10" rx="2" ry="1.5" fill="#A0522D"/>
              <ellipse cx="27" cy="10" rx="2" ry="1.5" fill="#A0522D"/>
              <path d="M20 9 Q18 6 19 4" stroke="#F5DEB3" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
              <path d="M28 9 Q30 6 29 4" stroke="#F5DEB3" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
              <ellipse cx="12" cy="16" rx="3" ry="2" fill="#1a1a1a"/>
              <ellipse cx="18" cy="19" rx="2" ry="1.5" fill="#1a1a1a"/>
              <ellipse cx="26" cy="16" rx="2.5" ry="2" fill="#FFB6C1"/>
              {/* Half-closed eye for sick state */}
              <line x1="22" y1="13" x2="24" y2="13" stroke="#1a1a1a" strokeWidth="0.8"/>
              <rect x="9" y="23" width="2" height="5" rx="1" fill="#5D3A1A"/>
              <rect x="14" y="23" width="2" height="5" rx="1" fill="#5D3A1A"/>
              <rect x="18" y="23" width="2" height="5" rx="1" fill="#5D3A1A"/>
              <rect x="21" y="23" width="2" height="5" rx="1" fill="#5D3A1A"/>
              <path d="M6 17 Q3 20 4 23" stroke="#8B4513" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
              
              {/* Fever indicator (sweat/heat lines) */}
              <g className="animate-pulse" opacity="0.8">
                <path d="M 12 6 Q 14 3 16 6" stroke="#ef4444" strokeWidth="0.8" fill="none"/>
                <path d="M 18 4 Q 20 1 22 4" stroke="#ef4444" strokeWidth="0.8" fill="none"/>
                <path d="M 24 6 Q 26 3 28 6" stroke="#ef4444" strokeWidth="0.8" fill="none"/>
              </g>
            </g>
          ) : (
            // NORMAL COW - Exact map marker shape
            <g>
              <ellipse cx="16" cy="18" rx="10" ry="7" fill="#8B4513"/>
              <circle cx="24" cy="14" r="5" fill="#8B4513"/>
              <ellipse cx="21" cy="10" rx="2" ry="1.5" fill="#A0522D"/>
              <ellipse cx="27" cy="10" rx="2" ry="1.5" fill="#A0522D"/>
              <path d="M20 9 Q18 6 19 4" stroke="#F5DEB3" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
              <path d="M28 9 Q30 6 29 4" stroke="#F5DEB3" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
              <ellipse cx="12" cy="16" rx="3" ry="2" fill="#1a1a1a"/>
              <ellipse cx="18" cy="19" rx="2" ry="1.5" fill="#1a1a1a"/>
              <ellipse cx="26" cy="16" rx="2.5" ry="2" fill="#FFB6C1"/>
              {/* Normal open eye */}
              <circle cx="23" cy="13" r="1" fill="#1a1a1a"/>
              <rect x="9" y={23 + legOffsets[0] * 0.2} width="2" height="5" rx="1" fill="#5D3A1A"/>
              <rect x="14" y={23 + legOffsets[1] * 0.2} width="2" height="5" rx="1" fill="#5D3A1A"/>
              <rect x="18" y={23 + legOffsets[2] * 0.2} width="2" height="5" rx="1" fill="#5D3A1A"/>
              <rect x="21" y={23 + legOffsets[3] * 0.2} width="2" height="5" rx="1" fill="#5D3A1A"/>
              <path d="M6 17 Q3 20 4 23" stroke="#8B4513" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
            </g>
          )}
        </svg>
      </div>
    )
  }

  // Drone Live Map View component
  const DroneMapView = ({ 
    drone1Position, 
    drone2Position, 
    droneSwapInitiated,
    droneBattery 
  }: { 
    drone1Position: { x: number; y: number }
    drone2Position: { x: number; y: number }
    droneSwapInitiated: boolean
    droneBattery: number
  }) => {
    return (
      <div className="absolute inset-0 flex items-center justify-center p-4">
        <div className="relative w-full max-w-4xl h-full max-h-[600px] bg-slate-900/90 rounded-xl border-2 border-emerald-500/30 overflow-hidden">
          {/* Map title */}
          <div className="absolute top-4 left-4 z-10">
            <div className="bg-slate-800/90 backdrop-blur px-4 py-2 rounded-lg border border-emerald-500/30">
              <span className="text-emerald-400 font-mono text-sm font-bold">VISTA OPERACIONAL EN VIVO</span>
            </div>
          </div>

          {/* Map grid background */}
          <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none">
            <defs>
              <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#22c55e" strokeWidth="0.5" opacity="0.15"/>
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#grid)"/>
          </svg>

          {/* Farm zones */}
          <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            {/* Pastizal Norte */}
            <rect x="50" y="10" width="40" height="25" fill="#22c55e" opacity="0.2" stroke="#22c55e" strokeWidth="0.3"/>
            <text x="70" y="24" textAnchor="middle" fill="#22c55e" fontSize="3" opacity="0.6">Pastizal Norte</text>
            
            {/* Zona Central */}
            <rect x="30" y="35" width="45" height="30" fill="#3b82f6" opacity="0.15" stroke="#3b82f6" strokeWidth="0.3"/>
            <text x="52" y="52" textAnchor="middle" fill="#3b82f6" fontSize="3" opacity="0.6">Zona Central</text>
            
            {/* Zona Sur */}
            <rect x="40" y="68" width="35" height="22" fill="#f59e0b" opacity="0.15" stroke="#f59e0b" strokeWidth="0.3"/>
            <text x="57" y="80" textAnchor="middle" fill="#f59e0b" fontSize="3" opacity="0.6">Zona Sur</text>
          </svg>

          {/* Base/Hangar */}
          <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            <g transform="translate(10, 80)">
              {/* Hangar building */}
              <rect x="0" y="0" width="12" height="10" fill="#374151" stroke="#22c55e" strokeWidth="0.4"/>
              <path d="M0 0 L6 -4 L12 0" fill="#4b5563" stroke="#22c55e" strokeWidth="0.3"/>
              {/* Helipad/landing pad */}
              <circle cx="6" cy="5" r="4" fill="none" stroke="#22c55e" strokeWidth="0.3" strokeDasharray="1,0.5"/>
              <text x="6" y="6" textAnchor="middle" fill="#22c55e" fontSize="2" fontWeight="bold">H</text>
              {/* Label */}
              <text x="6" y="14" textAnchor="middle" fill="#22c55e" fontSize="2.5" fontWeight="bold">BASE</text>
              {/* Status light */}
              <circle cx="6" cy="-2" r="1" fill="#22c55e" className="animate-pulse"/>
            </g>
          </svg>

          {/* Drone 1 (AgroEye-01) - returning to base */}
          <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            <g style={{ 
              transform: `translate(${drone1Position.x}%, ${drone1Position.y}%)`,
              transition: 'transform 0.05s linear'
            }}>
              {/* Drone body */}
              <circle cx="0" cy="0" r="2.5" fill="#f59e0b" stroke="#fbbf24" strokeWidth="0.3"/>
              {/* Propellers */}
              <line x1="-3" y1="-3" x2="3" y2="3" stroke="#f59e0b" strokeWidth="0.4"/>
              <line x1="-3" y1="3" x2="3" y2="-3" stroke="#f59e0b" strokeWidth="0.4"/>
              {/* Blinking light */}
              <circle cx="0" cy="0" r="1" fill="#f59e0b" className="animate-pulse"/>
              {/* Label */}
              <text x="0" y="-5" textAnchor="middle" fill="#f59e0b" fontSize="2" fontWeight="bold">01</text>
              <text x="0" y="-3" textAnchor="middle" fill="#f59e0b" fontSize="1.5">{droneBattery}%</text>
            </g>

            {/* Path from drone to base (dashed line) */}
            {droneSwapInitiated && (
              <line 
                x1={drone1Position.x} y1={drone1Position.y} 
                x2="16" y2="85" 
                stroke="#f59e0b" 
                strokeWidth="0.3" 
                strokeDasharray="2,1"
                opacity="0.5"
              />
            )}
          </svg>

          {/* Drone 2 (AgroEye-02) - deploying from base */}
          <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            <g style={{ 
              transform: `translate(${drone2Position.x}%, ${drone2Position.y}%)`,
              transition: 'transform 0.05s linear'
            }}>
              {/* Drone body */}
              <circle cx="0" cy="0" r="2.5" fill="#22c55e" stroke="#4ade80" strokeWidth="0.3"/>
              {/* Propellers */}
              <line x1="-3" y1="-3" x2="3" y2="3" stroke="#22c55e" strokeWidth="0.4"/>
              <line x1="-3" y1="3" x2="3" y2="-3" stroke="#22c55e" strokeWidth="0.4"/>
              {/* Blinking light */}
              <circle cx="0" cy="0" r="1" fill="#22c55e" className="animate-pulse"/>
              {/* Label */}
              <text x="0" y="-5" textAnchor="middle" fill="#22c55e" fontSize="2" fontWeight="bold">02</text>
              <text x="0" y="-3" textAnchor="middle" fill="#22c55e" fontSize="1.5">100%</text>
            </g>

            {/* Path from base to field (dashed line) */}
            {droneSwapInitiated && (
              <line 
                x1={drone2Position.x} y1={drone2Position.y} 
                x2="70" y2="35" 
                stroke="#22c55e" 
                strokeWidth="0.3" 
                strokeDasharray="2,1"
                opacity="0.5"
              />
            )}
          </svg>

          {/* Status panels */}
          <div className="absolute bottom-4 left-4 right-4 flex gap-4">
            {/* Drone 01 status */}
            <div className={cn(
              "flex-1 p-3 rounded-lg border backdrop-blur",
              droneSwapInitiated ? "bg-amber-500/10 border-amber-500/50" : "bg-amber-500/20 border-amber-500"
            )}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-amber-400 font-mono text-xs font-bold">AgroEye-01</span>
                <span className={cn(
                  "text-xs px-2 py-0.5 rounded",
                  droneSwapInitiated ? "bg-amber-500/30 text-amber-300" : "bg-red-500/30 text-red-300"
                )}>
                  {droneSwapInitiated ? "RETORNANDO" : "BATERIA BAJA"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-2 bg-slate-700 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-amber-500 transition-all duration-300"
                    style={{ width: `${droneBattery}%` }}
                  />
                </div>
                <span className="text-amber-400 text-xs font-mono">{droneBattery}%</span>
              </div>
            </div>

            {/* Drone 02 status */}
            <div className={cn(
              "flex-1 p-3 rounded-lg border backdrop-blur",
              droneSwapInitiated ? "bg-emerald-500/20 border-emerald-500" : "bg-slate-500/10 border-slate-500/30"
            )}>
              <div className="flex items-center justify-between mb-2">
                <span className={cn(
                  "font-mono text-xs font-bold",
                  droneSwapInitiated ? "text-emerald-400" : "text-slate-400"
                )}>AgroEye-02</span>
                <span className={cn(
                  "text-xs px-2 py-0.5 rounded",
                  droneSwapInitiated ? "bg-emerald-500/30 text-emerald-300" : "bg-slate-500/30 text-slate-400"
                )}>
                  {droneSwapInitiated ? "DESPLEGANDO" : "EN ESPERA"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-2 bg-slate-700 rounded-full overflow-hidden">
                  <div 
                    className={cn(
                      "h-full transition-all duration-300",
                      droneSwapInitiated ? "bg-emerald-500" : "bg-slate-500"
                    )}
                    style={{ width: "100%" }}
                  />
                </div>
                <span className={cn(
                  "text-xs font-mono",
                  droneSwapInitiated ? "text-emerald-400" : "text-slate-400"
                )}>100%</span>
              </div>
            </div>
          </div>

          {/* Legend */}
          <div className="absolute top-4 right-4 bg-slate-800/90 backdrop-blur p-3 rounded-lg border border-slate-600/50">
            <div className="text-xs text-slate-400 mb-2 font-semibold">LEYENDA</div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-amber-500"/>
                <span className="text-amber-400 text-xs">Dron 01 (Baja bat.)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-emerald-500"/>
                <span className="text-emerald-400 text-xs">Dron 02 (Respaldo)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 border border-emerald-500 bg-slate-800"/>
                <span className="text-slate-400 text-xs">Base Operativa</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // SVG Gate component with animation
  const GateVisual = ({ angle, progress }: { angle: number; progress: number }) => {
    return (
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <svg width="300" height="200" viewBox="0 0 300 200" className="drop-shadow-xl">
          {/* Ground/path */}
          <rect x="0" y="160" width="300" height="40" fill="#3d2817" opacity="0.6"/>
          <rect x="120" y="160" width="60" height="40" fill="#5a4030" opacity="0.4"/>
          
          {/* Fence posts */}
          <rect x="40" y="60" width="15" height="110" fill="#654321"/>
          <rect x="245" y="60" width="15" height="110" fill="#654321"/>
          
          {/* Post tops */}
          <rect x="37" y="50" width="21" height="15" fill="#5a4030"/>
          <rect x="242" y="50" width="21" height="15" fill="#5a4030"/>
          
          {/* Gate - rotating from left post */}
          <g style={{ 
            transformOrigin: '55px 110px', 
            transform: `rotate(${-angle}deg)`,
            transition: 'transform 0.1s linear'
          }}>
            {/* Gate frame */}
            <rect x="55" y="70" width="190" height="8" fill="#8B4513"/>
            <rect x="55" y="140" width="190" height="8" fill="#8B4513"/>
            <rect x="55" y="70" width="8" height="78" fill="#8B4513"/>
            <rect x="237" y="70" width="8" height="78" fill="#8B4513"/>
            {/* Gate bars */}
            <rect x="85" y="78" width="6" height="62" fill="#A0522D"/>
            <rect x="115" y="78" width="6" height="62" fill="#A0522D"/>
            <rect x="145" y="78" width="6" height="62" fill="#A0522D"/>
            <rect x="175" y="78" width="6" height="62" fill="#A0522D"/>
            <rect x="205" y="78" width="6" height="62" fill="#A0522D"/>
            {/* Cross bar */}
            <rect x="55" y="100" width="190" height="6" fill="#8B4513"/>
            {/* Latch */}
            <circle cx="240" cy="110" r="6" fill="#444"/>
          </g>
          
          {/* Lock indicator */}
          {angle <= 10 && (
            <g className="animate-pulse">
              <circle cx="150" cy="110" r="20" fill="none" stroke="#22c55e" strokeWidth="3"/>
              <path d="M140 110 L148 118 L165 100" stroke="#22c55e" strokeWidth="4" fill="none"/>
            </g>
          )}
          
          {/* Status badge */}
          <g>
            <rect x="110" y="10" width="80" height="30" rx="5" fill={angle > 45 ? "#ef4444" : angle > 0 ? "#f59e0b" : "#22c55e"} opacity="0.9"/>
            <text x="150" y="30" textAnchor="middle" fill="white" fontSize="12" fontWeight="bold">
              {angle > 45 ? "ABIERTO" : angle > 0 ? "CERRANDO" : "CERRADO"}
            </text>
          </g>
        </svg>
      </div>
    )
  }

  return (
    <div 
      ref={containerRef}
      className={cn(
        "fixed inset-0 z-[100] bg-black flex flex-col",
        isExiting ? "animate-camera-zoom-out" : "animate-camera-zoom-in"
      )}
    >
      {/* MAP OVERVIEW PHASE - Shows live map before zooming to camera */}
      {(viewPhase === "map" || viewPhase === "transitioning") && (
        <div className="absolute inset-0 z-60">
          {/* Real Leaflet Map */}
          <MapContainer
            center={FARM_CENTER}
            zoom={14}
            className="h-full w-full"
            zoomControl={false}
            attributionControl={false}
          >
            <TileLayer
              url={SATELLITE_TILE_URL}
              maxZoom={19}
            />
            
            {/* Map zoom controller */}
            <MapZoomController 
              targetCoords={target.coordinates}
              phase={viewPhase}
              onTransitionComplete={() => {
                setViewPhase("camera")
                setIsLoading(false)
              }}
            />
            
            {/* Target marker with pulse */}
            <TargetMarker position={target.coordinates} type={target.type} />
            
            {/* Drone marker */}
            <DroneMarker position={[-34.602, -58.370]} />
            
            {/* Base marker */}
            <Circle 
              center={BASE_COORDS}
              radius={50}
              pathOptions={{
                color: "#22c55e",
                fillColor: "#22c55e",
                fillOpacity: 0.3,
                weight: 2
              }}
            />
          </MapContainer>

          {/* Map overlay info */}
          <div className="absolute top-4 left-4 z-[1000] bg-slate-900/90 backdrop-blur px-4 py-2 rounded-lg border border-emerald-500/30">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"/>
              <span className="text-emerald-400 font-mono text-sm font-bold">VISTA EN VIVO</span>
            </div>
            <p className="text-emerald-400/70 text-xs mt-1">Localizando objetivo...</p>
          </div>

          <div className="absolute top-4 right-4 z-[1000] bg-slate-900/90 backdrop-blur px-4 py-2 rounded-lg border border-amber-500/30">
            <div className="text-amber-400 font-mono text-sm">
              <span className="opacity-70">Objetivo: </span>
              <span className="font-bold">{target.name}</span>
            </div>
            <div className="text-amber-400/70 text-xs mt-1">
              GPS: {Math.abs(target.coordinates[0]).toFixed(4)}S, {Math.abs(target.coordinates[1]).toFixed(4)}W
            </div>
          </div>

          {viewPhase === "transitioning" && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-[1000] bg-slate-900/90 backdrop-blur px-6 py-3 rounded-lg border border-emerald-500/50">
              <div className="flex items-center gap-3">
                <RefreshCw className="h-4 w-4 text-emerald-500 animate-spin" />
                <span className="text-emerald-400 font-mono text-sm">Acercando camara al objetivo...</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* CAMERA VIEW PHASE */}
      {viewPhase === "camera" && (
        <>
      {/* Loading overlay */}
      {isLoading && (
        <div className="absolute inset-0 z-50 bg-black flex flex-col items-center justify-center">
          <div className="relative">
            <div className="w-48 h-48 border-2 border-emerald-500/50 rounded-lg relative overflow-hidden">
              <div 
                className="absolute inset-0 bg-gradient-to-b from-emerald-500/30 to-transparent animate-scan-line"
              />
              <div className="absolute inset-4 border border-emerald-500/30 rounded" />
              <Crosshair className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-12 w-12 text-emerald-500 animate-pulse" />
            </div>
          </div>
          <div className="mt-6 space-y-2 text-center">
            <p className="text-emerald-400 font-mono text-sm">
              {loadingStep === "connecting" && "Estableciendo enlace con dron..."}
              {loadingStep === "streaming" && "Iniciando transmision de video..."}
            </p>
            <div className="flex items-center gap-2 justify-center">
              <RefreshCw className="h-4 w-4 text-emerald-500 animate-spin" />
              <span className="text-emerald-500/70 text-xs font-mono">LATENCIA: 0.5s</span>
            </div>
          </div>
        </div>
      )}

      {/* Video feed background with terrain - Enhanced aerial perspective */}
      <div 
        className="absolute inset-0"
        style={{
          transform: `scale(${zoomLevel})`,
          transition: "transform 0.3s ease-out",
          filter: "contrast(1.1) saturate(0.9)",
          background: "linear-gradient(180deg, #0c1929 0%, #132a1e 40%, #1a3a25 100%)"
        }}
      >
        {/* Simulated terrain/field view with perspective (hidden for full-scene views like escape) */}
        {!(target.type === "animal" && isEscaped) && (
          <div className="absolute inset-0" style={{ perspective: "1000px" }}>
            {/* Sky gradient - cold digital tones */}
          <div 
            className="absolute inset-0 bg-gradient-to-b from-slate-900/80 via-cyan-950/30 to-transparent" 
            style={{ height: '35%' }}
          />
          
          {/* Field pattern with perspective depth */}
          <div 
            className="absolute inset-0"
            style={{
              backgroundImage: `
                linear-gradient(180deg, transparent 0%, rgba(34, 139, 34, 0.2) 25%, rgba(34, 139, 34, 0.35) 100%),
                linear-gradient(45deg, #0d2818 25%, transparent 25%),
                linear-gradient(-45deg, #0d2818 25%, transparent 25%),
                linear-gradient(45deg, transparent 75%, #0d2818 75%),
                linear-gradient(-45deg, transparent 75%, #0d2818 75%)
              `,
              backgroundSize: "100% 100%, 60px 60px, 60px 60px, 60px 60px, 60px 60px",
              backgroundPosition: "0 0, 0 0, 0 30px, 30px -30px, -30px 0px",
              opacity: 0.6,
              transform: "rotateX(15deg)",
              transformOrigin: "center bottom"
            }}
          />
          
          {/* Horizon line with glow */}
          <div className="absolute left-0 right-0 top-[30%] h-0.5 bg-gradient-to-r from-transparent via-emerald-500/40 to-transparent"/>
          
          {/* Additional terrain details - rows for field effect */}
          <svg className="absolute inset-0 w-full h-full opacity-20" preserveAspectRatio="none">
            {[...Array(12)].map((_, i) => (
              <line 
                key={i}
                x1="0" 
                y1={`${35 + i * 6}%`} 
                x2="100%" 
                y2={`${35 + i * 6}%`} 
                stroke="#22c55e" 
                strokeWidth="0.5"
                opacity={0.3 + (i * 0.05)}
              />
            ))}
          </svg>
        </div>
        )}
        
        {/* Digital color filter overlay - cold green/blue tones */}
        <div 
          className="absolute inset-0 pointer-events-none mix-blend-overlay"
          style={{
            background: "linear-gradient(180deg, rgba(6, 182, 212, 0.1) 0%, rgba(34, 197, 94, 0.15) 50%, rgba(6, 182, 212, 0.1) 100%)"
          }}
        />
        
        {/* Noise overlay - digital transmission effect */}
        <div 
          className="absolute inset-0 pointer-events-none"
          style={{
            opacity: noiseIntensity * 1.5,
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%' height='100%' filter='url(%23noise)' opacity='0.5'/%3E%3C/svg%3E")`,
            mixBlendMode: "overlay"
          }}
        />

        {/* Horizontal scan lines - enhanced */}
        <div 
          className="absolute inset-0 pointer-events-none"
          style={{
            opacity: 0.08,
            backgroundImage: "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,255,100,0.3) 2px, rgba(0,255,100,0.3) 4px)"
          }}
        />
        
        {/* Vignette effect */}
        <div 
          className="absolute inset-0 pointer-events-none"
          style={{
            background: "radial-gradient(ellipse at center, transparent 40%, rgba(0,0,0,0.6) 100%)"
          }}
        />

        {/* ANIMAL VISUAL - Cow rendering */}
        {target.type === "animal" && !isLoading && (
          <>
            {isEscaped ? (
              // If it's the V-003 escape scenario, render the full Gate + Cow scene
              <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-sky-900/40 via-transparent to-emerald-900/30">
                <svg width="700" height="450" viewBox="0 0 700 450" className="drop-shadow-xl">
                  {/* Sky gradient */}
                  <defs>
                    <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#1a2e1a"/>
                      <stop offset="60%" stopColor="#2d4a1e"/>
                      <stop offset="100%" stopColor="#3a5a28"/>
                    </linearGradient>
                    <linearGradient id="groundGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#4a7c3f"/>
                      <stop offset="100%" stopColor="#2d5a20"/>
                    </linearGradient>
                  </defs>

                  {/* Ground */}
                  <rect x="0" y="280" width="700" height="170" fill="url(#groundGrad)"/>
                  {/* Grass texture */}
                  <rect x="0" y="275" width="700" height="15" fill="#5a8a4a" opacity="0.6"/>

                  {/* Fence line — LEFT of gate */}
                  <rect x="30" y="220" width="8" height="80" fill="#5D4037" rx="2"/>
                  <rect x="100" y="225" width="8" height="75" fill="#5D4037" rx="2"/>
                  <rect x="170" y="225" width="8" height="75" fill="#5D4037" rx="2"/>
                  {/* Wire rails left */}
                  <line x1="30" y1="240" x2="176" y2="240" stroke="#888" strokeWidth="2" opacity="0.8"/>
                  <line x1="30" y1="260" x2="176" y2="260" stroke="#888" strokeWidth="2" opacity="0.8"/>
                  <line x1="30" y1="280" x2="176" y2="280" stroke="#888" strokeWidth="2" opacity="0.8"/>

                  {/* Gate post LEFT */}
                  <rect x="176" y="200" width="12" height="110" fill="#4E342E" rx="3"/>
                  <rect x="174" y="195" width="16" height="12" fill="#6D4C41" rx="2"/>
                  {/* Warning light on post */}
                  <circle cx="182" cy="210" r="6" fill={gateState === "closed" ? "#22c55e" : "#ef4444"} className="animate-pulse"/>

                  {/* GATE PANEL — open at angle */}
                  <g transform={`rotate(${-gateAngle}, 182, 250)`}>
                    <rect x="182" y="220" width="120" height="12" fill="#8D6E63" rx="2"/>
                    <rect x="182" y="245" width="120" height="12" fill="#8D6E63" rx="2"/>
                    <rect x="182" y="270" width="120" height="12" fill="#8D6E63" rx="2"/>
                    {/* Vertical bars */}
                    <rect x="220" y="220" width="6" height="62" fill="#795548" rx="1"/>
                    <rect x="250" y="220" width="6" height="62" fill="#795548" rx="1"/>
                    <rect x="280" y="220" width="6" height="62" fill="#795548" rx="1"/>
                  </g>

                  {/* Gate post RIGHT */}
                  <rect x="312" y="200" width="12" height="110" fill="#4E342E" rx="3"/>
                  <rect x="310" y="195" width="16" height="12" fill="#6D4C41" rx="2"/>

                  {/* ALERT tag on gate */}
                  <rect x="200" y="198" width="110" height="22" rx="4" fill="#ef4444" opacity="0.9"/>
                  <text x="255" y="213" textAnchor="middle" fill="white" fontSize="10" fontWeight="bold">{gateState === "closed" ? "CERRADO" : "ABIERTO ⚠"}</text>

                  {/* Fence line — RIGHT of gate */}
                  <rect x="324" y="225" width="8" height="75" fill="#5D4037" rx="2"/>
                  <rect x="394" y="225" width="8" height="75" fill="#5D4037" rx="2"/>
                  <rect x="464" y="225" width="8" height="75" fill="#5D4037" rx="2"/>
                  <rect x="534" y="220" width="8" height="80" fill="#5D4037" rx="2"/>
                  <rect x="604" y="220" width="8" height="80" fill="#5D4037" rx="2"/>
                  {/* Wire rails right */}
                  <line x1="324" y1="240" x2="612" y2="240" stroke="#888" strokeWidth="2" opacity="0.8"/>
                  <line x1="324" y1="260" x2="612" y2="260" stroke="#888" strokeWidth="2" opacity="0.8"/>
                  <line x1="324" y1="280" x2="612" y2="280" stroke="#888" strokeWidth="2" opacity="0.8"/>

                  {/* === V-003 COW — Actively passing through open gate === */}
                  {/* She's brown with white spots, half inside/half outside the gate */}
                  <g transform="translate(230, 295)">
                    {/* Shadow */}
                    <ellipse cx="30" cy="55" rx="45" ry="8" fill="rgba(0,0,0,0.3)"/>

                    {/* Body — brown with white patch */}
                    <ellipse cx="35" cy="30" rx="40" ry="22" fill="#6D3B1E"/>
                    <ellipse cx="20" cy="25" rx="20" ry="14" fill="#F5F5DC" opacity="0.9"/>
                    <ellipse cx="40" cy="35" rx="12" ry="8" fill="#5C3317" opacity="0.7"/>

                    {/* Neck */}
                    <ellipse cx="-8" cy="25" rx="12" ry="9" fill="#6D3B1E"/>

                    {/* Head — turning back slightly (aware of drone) */}
                    <ellipse cx="-22" cy="18" rx="16" ry="13" fill="#5C2E0E"/>
                    {/* Snout */}
                    <ellipse cx="-35" cy="22" rx="8" ry="6" fill="#8B5E3C"/>
                    {/* Nostril */}
                    <circle cx="-38" cy="23" r="2" fill="#4a2c10"/>
                    {/* Eye — looking up at drone */}
                    <circle cx="-20" cy="12" r="3" fill="#1a1a1a"/>
                    <circle cx="-19" cy="11" r="1" fill="white"/>
                    {/* Ear */}
                    <ellipse cx="-10" cy="7" rx="5" ry="4" fill="#8B5E3C" transform="rotate(-20, -10, 7)"/>
                    {/* Horn */}
                    <path d="M-14 6 Q-8 -4 -5 2" stroke="#D2B48C" strokeWidth="2.5" fill="none" strokeLinecap="round"/>

                    {/* Tail */}
                    <path d="M75 28 Q88 18 85 35" stroke="#5C3317" strokeWidth="3" fill="none"/>
                    <ellipse cx="85" cy="37" rx="5" ry="4" fill="#4a2910"/>

                    {/* Legs — mid stride */}
                    <rect x="5" y="48" width="8" height="22" fill="#5C3317" rx="2"/>
                    <rect x="18" y="50" width="8" height="20" fill="#4a2910" rx="2"/>
                    <rect x="42" y="49" width="8" height="21" fill="#5C3317" rx="2"/>
                    <rect x="55" y="46" width="8" height="24" fill="#4a2910" rx="2"/>
                    {/* Hooves */}
                    <ellipse cx="9" cy="70" rx="5" ry="3" fill="#2a1a0a"/>
                    <ellipse cx="22" cy="70" rx="5" ry="3" fill="#2a1a0a"/>
                    <ellipse cx="46" cy="70" rx="5" ry="3" fill="#2a1a0a"/>
                    <ellipse cx="59" cy="70" rx="5" ry="3" fill="#2a1a0a"/>

                    {/* Udder */}
                    <ellipse cx="30" cy="52" rx="12" ry="6" fill="#C68642" opacity="0.7"/>
                  </g>

                  {/* AI Bounding box around the cow */}
                  <rect x="186" y="280" width="160" height="115" fill="none" stroke="#ef4444" strokeWidth="2" strokeDasharray="6 3" opacity="0.9"/>
                  {/* Corner marks */}
                  <path d="M186 295 L186 280 L200 280" fill="none" stroke="#ef4444" strokeWidth="3"/>
                  <path d="M332 280 L346 280 L346 295" fill="none" stroke="#ef4444" strokeWidth="3"/>
                  <path d="M346 380 L346 395 L332 395" fill="none" stroke="#ef4444" strokeWidth="3"/>
                  <path d="M200 395 L186 395 L186 380" fill="none" stroke="#ef4444" strokeWidth="3"/>

                  {/* ID tag */}
                  <rect x="220" y="265" width="90" height="18" rx="3" fill="#ef4444" opacity="0.9"/>
                  <text x="265" y="278" textAnchor="middle" fill="white" fontSize="10" fontWeight="bold">V-003 • ESCAPE</text>

                  {/* Temperature readout — normal temp */}
                  <rect x="350" y="265" width="115" height="18" rx="3" fill="#1f2937" stroke="#22c55e" strokeWidth="1"/>
                  <text x="407" y="278" textAnchor="middle" fill="#22c55e" fontSize="10" fontFamily="monospace">🌡 38.2°C NORMAL</text>
                </svg>
              </div>
            ) : (
              // NORMAL ANIMAL VIEW (e.g. sick cow V-005)
              <CowSilhouette x={animalPosition.x} y={animalPosition.y} legPhase={animalLegPhase} isSick={biometricTemp > 39.5} />
            )}

            {/* Gate status overlay — shown when animal is escaping near a gate */}
            {isEscaped && (
              <div className="absolute bottom-24 right-6 z-20 pointer-events-none">
                <div className={cn(
                  "flex flex-col items-center gap-1 px-3 py-2 rounded-xl border-2 backdrop-blur-sm transition-all duration-700",
                  gateState === "closed"
                    ? "bg-emerald-900/70 border-emerald-400/80 shadow-lg shadow-emerald-500/30"
                    : gateState === "closing"
                    ? "bg-amber-900/70 border-amber-400/80 animate-pulse shadow-lg shadow-amber-500/30"
                    : "bg-rose-900/70 border-rose-400/80 shadow-lg shadow-rose-500/30 animate-pulse"
                )}>
                  {/* Gate SVG icon — matches map marker style */}
                  <svg width="48" height="36" viewBox="0 0 48 36">
                    {/* Posts */}
                    <rect x="1" y="0" width="5" height="36" fill={gateState === "closed" ? "#22c55e" : "#ef4444"} rx="1"/>
                    <rect x="42" y="0" width="5" height="36" fill={gateState === "closed" ? "#22c55e" : "#ef4444"} rx="1"/>
                    {/* Gate panel — rotated open or closed */}
                    {gateState === "closed" ? (
                      // Closed — panel is horizontal connecting the posts
                      <g>
                        <rect x="6" y="12" width="36" height="4" fill="#22c55e" rx="1"/>
                        <rect x="6" y="20" width="36" height="4" fill="#22c55e" rx="1"/>
                        <rect x="6" y="28" width="36" height="4" fill="#22c55e" rx="1"/>
                        {/* Vertical bars */}
                        <rect x="17" y="12" width="3" height="20" fill="#16a34a" rx="1"/>
                        <rect x="28" y="12" width="3" height="20" fill="#16a34a" rx="1"/>
                        {/* Lock icon */}
                        <rect x="21" y="15" width="6" height="5" rx="1" fill="#4ade80"/>
                        <path d="M22 15 L22 13 Q24 11 26 13 L26 15" fill="none" stroke="#4ade80" strokeWidth="1.5"/>
                      </g>
                    ) : gateState === "closing" ? (
                      // Closing — panel partially open
                      <g transform="rotate(-30, 6, 24)">
                        <rect x="6" y="12" width="36" height="4" fill="#f59e0b" rx="1"/>
                        <rect x="6" y="20" width="36" height="4" fill="#f59e0b" rx="1"/>
                        <rect x="6" y="28" width="36" height="4" fill="#f59e0b" rx="1"/>
                      </g>
                    ) : (
                      // Open — panel swings perpendicular
                      <g transform="rotate(-80, 6, 24)">
                        <rect x="6" y="12" width="36" height="4" fill="#ef4444" rx="1"/>
                        <rect x="6" y="20" width="36" height="4" fill="#ef4444" rx="1"/>
                        <rect x="6" y="28" width="36" height="4" fill="#ef4444" rx="1"/>
                        <rect x="17" y="12" width="3" height="20" fill="#dc2626" rx="1"/>
                        <rect x="28" y="12" width="3" height="20" fill="#dc2626" rx="1"/>
                      </g>
                    )}
                    {/* Status light on left post */}
                    <circle cx="3.5" cy="4" r="2.5" fill={gateState === "closed" ? "#4ade80" : "#f87171"} className="animate-pulse"/>
                  </svg>

                  {/* Label */}
                  <span className={cn(
                    "text-[9px] font-bold font-mono uppercase tracking-wider",
                    gateState === "closed" ? "text-emerald-300" : gateState === "closing" ? "text-amber-300" : "text-rose-300"
                  )}>
                    Portón Norte
                  </span>
                  <span className={cn(
                    "text-[8px] font-mono",
                    gateState === "closed" ? "text-emerald-400" : gateState === "closing" ? "text-amber-400" : "text-rose-400"
                  )}>
                    {gateState === "closed" ? "✓ CERRADO" : gateState === "closing" ? "⟳ CERRANDO..." : "⚠ ABIERTO"}
                  </span>

                  {/* Progress bar for closing */}
                  {gateState === "closing" && (
                    <div className="w-full h-1 bg-amber-900/50 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-400 rounded-full transition-all"
                        style={{ width: `${gateAnimationProgress}%` }}
                      />
                    </div>
                  )}
                </div>

                {/* Arrow pointing toward escaped cow */}
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 text-rose-400 text-xs font-mono opacity-70">
                  ↑ V-003
                </div>
              </div>
            )}
          </>
        )}


        {/* BASE/HANGAR VISUAL */}
        {target.type === "base" && !isLoading && (
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <svg width="400" height="280" viewBox="0 0 400 280" className="drop-shadow-xl">
              {/* Concrete pad */}
              <rect x="50" y="180" width="300" height="80" fill="#4a4a4a" opacity="0.8"/>
              <rect x="60" y="190" width="280" height="60" fill="#5a5a5a" opacity="0.6"/>
              
              {/* Hangar building */}
              <path d="M80 180 L200 80 L320 180 Z" fill="#3d4f5f"/>
              <rect x="80" y="180" width="240" height="80" fill="#2d3e4e"/>
              
              {/* Hangar door (open) */}
              <rect x="130" y="150" width="140" height="110" fill="#1a2530"/>
              
              {/* Interior lighting */}
              <rect x="140" y="160" width="120" height="90" fill="#2a3a4a" opacity="0.8"/>
              
              {/* Drone charging station 1 - Active */}
              <g>
                <rect x="160" y="200" width="30" height="5" fill="#333"/>
                <circle cx="175" cy="195" r="8" fill="#1a1a1a"/>
                <circle cx="175" cy="195" r="4" fill="#22c55e" className="animate-pulse"/>
                <text x="175" y="230" textAnchor="middle" fill="#22c55e" fontSize="8" fontFamily="monospace">01 - 87%</text>
              </g>
              
              {/* Drone charging station 2 - Charging */}
              <g>
                <rect x="210" y="200" width="30" height="5" fill="#333"/>
                <circle cx="225" cy="195" r="8" fill="#1a1a1a"/>
                <circle cx="225" cy="195" r="4" fill="#f59e0b" className="animate-pulse"/>
                <text x="225" y="230" textAnchor="middle" fill="#f59e0b" fontSize="8" fontFamily="monospace">02 - 45%</text>
              </g>
              
              {/* Status lights on building */}
              <circle cx="100" cy="140" r="4" fill="#22c55e" className="animate-pulse"/>
              <circle cx="300" cy="140" r="4" fill="#22c55e" className="animate-pulse"/>
              
              {/* Antenna */}
              <rect x="195" y="50" width="10" height="30" fill="#666"/>
              <circle cx="200" cy="45" r="5" fill="#ef4444" className="animate-pulse"/>
              
              {/* Label */}
              <rect x="140" y="20" width="120" height="24" rx="4" fill="#22c55e" opacity="0.9"/>
              <text x="200" y="37" textAnchor="middle" fill="white" fontSize="12" fontWeight="bold">BASE OPERATIVA</text>
            </svg>
          </div>
        )}

        {/* FIRE/DROUGHT VISUAL */}
        {target.type === "fire" && !isLoading && (
          <div className="absolute inset-0 flex items-center justify-center">
            <svg width="600" height="400" viewBox="0 0 600 400" className="drop-shadow-xl">
              {/* Dry ground */}
              <rect x="0" y="280" width="600" height="120" fill="#8B7355"/>
              {/* Cracked earth pattern */}
              <path d="M50 290 L100 320 L80 360 M150 285 L180 350 L140 380 M250 290 L230 340 M320 285 L350 330 L310 370 M420 290 L450 340 L400 380 M500 295 L520 350 L480 370" 
                stroke="#5D4E37" strokeWidth="2" fill="none"/>
              
              {/* Dry vegetation */}
              <g fill="#A0522D">
                <ellipse cx="100" cy="270" rx="30" ry="15"/>
                <ellipse cx="200" cy="275" rx="25" ry="12"/>
                <ellipse cx="400" cy="268" rx="35" ry="18"/>
                <ellipse cx="520" cy="273" rx="28" ry="14"/>
              </g>
              
              {/* Smoke/heat waves */}
              <g className="animate-pulse" opacity="0.6">
                <path d="M280 180 Q300 140 320 180 Q340 140 360 180" stroke="#ff6b35" strokeWidth="3" fill="none"/>
                <path d="M260 200 Q290 160 320 200 Q350 160 380 200" stroke="#ff8c42" strokeWidth="2" fill="none"/>
              </g>
              
              {/* Flames */}
              <g className="animate-pulse">
                <path d="M300 250 Q280 200 300 150 Q310 180 320 140 Q330 180 340 160 Q350 200 340 250 Z" fill="#ff4500" opacity="0.9"/>
                <path d="M305 250 Q290 210 305 170 Q315 200 325 180 Q330 210 325 250 Z" fill="#ff6b35" opacity="0.8"/>
                <path d="M310 250 Q300 220 310 190 Q318 210 325 200 Q320 225 318 250 Z" fill="#ffa500" opacity="0.7"/>
              </g>
              
              {/* Wind indicator */}
              <g transform="translate(480, 100)">
                <rect x="0" y="0" width="100" height="50" rx="4" fill="rgba(239,68,68,0.2)" stroke="#ef4444" strokeWidth="1"/>
                <text x="50" y="18" textAnchor="middle" fill="#ef4444" fontSize="10" fontWeight="bold">VIENTO</text>
                <text x="50" y="38" textAnchor="middle" fill="white" fontSize="14" fontWeight="bold">{target.windSpeed || 35} km/h</text>
              </g>
              
              {/* Risk level indicator */}
              <g transform="translate(480, 160)">
                <rect x="0" y="0" width="100" height="50" rx="4" fill="rgba(239,68,68,0.3)" stroke="#ef4444" strokeWidth="2"/>
                <text x="50" y="18" textAnchor="middle" fill="#ef4444" fontSize="10" fontWeight="bold">RIESGO</text>
                <text x="50" y="40" textAnchor="middle" fill="#ef4444" fontSize="16" fontWeight="bold" className="animate-pulse">CRITICO</text>
              </g>
              
              {/* Alert label */}
              <rect x="200" y="60" width="200" height="35" rx="4" fill="#ef4444" opacity="0.9"/>
              <text x="300" y="83" textAnchor="middle" fill="white" fontSize="14" fontWeight="bold">ALERTA DE INCENDIO</text>
            </svg>
          </div>
        )}

        {/* TEMPERATURE/HEAT STRESS VISUAL - Multiple cows grouped under tree */}
        {target.type === "temperature" && !isLoading && (
          <div className="absolute inset-0 flex items-center justify-center">
            <svg width="700" height="450" viewBox="0 0 700 450" className="drop-shadow-xl">
              {/* Ground */}
              <rect x="0" y="340" width="700" height="110" fill="#7a8c5a"/>
              
              {/* Tree trunk */}
              <rect x="340" y="180" width="30" height="160" fill="#5D4037"/>
              
              {/* Tree crown (shade) */}
              <ellipse cx="355" cy="140" rx="120" ry="80" fill="#2E7D32"/>
              <ellipse cx="320" cy="160" rx="80" ry="60" fill="#388E3C"/>
              <ellipse cx="390" cy="155" rx="75" ry="55" fill="#43A047"/>
              
              {/* Shade on ground */}
              <ellipse cx="355" cy="360" rx="140" ry="40" fill="rgba(0,0,0,0.3)"/>
              
              {/* Grouped cows under the tree (12 animals) */}
              {[
                { x: 280, y: 330, scale: 0.8 },
                { x: 320, y: 345, scale: 0.9 },
                { x: 360, y: 335, scale: 0.85 },
                { x: 400, y: 350, scale: 0.9 },
                { x: 440, y: 340, scale: 0.8 },
                { x: 260, y: 360, scale: 0.7 },
                { x: 300, y: 370, scale: 0.75 },
                { x: 340, y: 375, scale: 0.8 },
                { x: 380, y: 365, scale: 0.75 },
                { x: 420, y: 375, scale: 0.7 },
                { x: 460, y: 360, scale: 0.75 },
                { x: 340, y: 320, scale: 0.7 },
              ].map((cow, i) => (
                <g key={i} transform={`translate(${cow.x}, ${cow.y}) scale(${cow.scale})`}>
                  {/* Cow body */}
                  <ellipse cx="0" cy="0" rx="25" ry="15" fill="#f5f5f5"/>
                  {/* Head */}
                  <ellipse cx="-30" cy="-5" rx="12" ry="10" fill="#f5f5f5"/>
                  {/* Spots */}
                  <ellipse cx="5" cy="-3" rx="8" ry="5" fill="#1a1a1a"/>
                  <ellipse cx="-8" cy="3" rx="6" ry="4" fill="#1a1a1a"/>
                  {/* Legs */}
                  <rect x="-15" y="10" width="4" height="12" fill="#1a1a1a"/>
                  <rect x="5" y="10" width="4" height="12" fill="#1a1a1a"/>
                </g>
              ))}
              
              {/* Heat waves in sunny area */}
              <g opacity="0.4" className="animate-pulse">
                <path d="M100 300 Q110 280 120 300 Q130 280 140 300" stroke="#ff6b35" strokeWidth="2" fill="none"/>
                <path d="M550 290 Q560 270 570 290 Q580 270 590 290" stroke="#ff6b35" strokeWidth="2" fill="none"/>
                <path d="M600 310 Q610 290 620 310" stroke="#ff6b35" strokeWidth="2" fill="none"/>
              </g>
              
              {/* Sun indicator */}
              <g transform="translate(600, 60)">
                <circle cx="0" cy="0" r="35" fill="#FFA726" className="animate-pulse"/>
                <circle cx="0" cy="0" r="25" fill="#FFB74D"/>
              </g>
              
              {/* Temperature indicator */}
              <g transform="translate(30, 80)">
                <rect x="0" y="0" width="120" height="70" rx="6" fill="rgba(239,68,68,0.2)" stroke="#ef4444" strokeWidth="2"/>
                <text x="60" y="25" textAnchor="middle" fill="#ef4444" fontSize="12" fontWeight="bold">AMBIENTE</text>
                <text x="60" y="55" textAnchor="middle" fill="white" fontSize="22" fontWeight="bold">{target.temperature || 38}C</text>
              </g>
              
              {/* Animal count indicator */}
              <g transform="translate(30, 170)">
                <rect x="0" y="0" width="120" height="70" rx="6" fill="rgba(245,158,11,0.2)" stroke="#f59e0b" strokeWidth="2"/>
                <text x="60" y="25" textAnchor="middle" fill="#f59e0b" fontSize="12" fontWeight="bold">AGRUPADOS</text>
                <text x="60" y="55" textAnchor="middle" fill="white" fontSize="22" fontWeight="bold">{target.animalCount || 12}</text>
              </g>
              
              {/* Alert label */}
              <rect x="220" y="20" width="260" height="35" rx="4" fill="#f59e0b" opacity="0.9"/>
              <text x="350" y="44" textAnchor="middle" fill="white" fontSize="14" fontWeight="bold">ESTRES TERMICO DETECTADO</text>
            </svg>
          </div>
        )}

        {/* HUMIDITY VISUAL - Dry ground with sensors */}
        {target.type === "humidity" && !isLoading && (
          <div className="absolute inset-0 flex items-center justify-center">
            <svg width="600" height="400" viewBox="0 0 600 400" className="drop-shadow-xl">
              {/* Dry cracked ground */}
              <rect x="0" y="200" width="600" height="200" fill="#C4A574"/>
              
              {/* Crack patterns */}
              <g stroke="#8B7355" strokeWidth="2" fill="none">
                <path d="M50 220 L100 280 L60 350 L120 400"/>
                <path d="M150 200 L180 260 L140 320 L200 380"/>
                <path d="M250 210 L300 270 L260 340"/>
                <path d="M350 200 L380 250 L340 320 L400 380"/>
                <path d="M450 220 L500 280 L460 350"/>
                <path d="M520 200 L560 260 L530 340"/>
                <path d="M100 250 L180 250 M200 300 L280 310 M350 280 L430 270 M480 320 L550 310"/>
              </g>
              
              {/* Dry grass patches */}
              <g fill="#A0826D">
                <ellipse cx="120" cy="180" rx="40" ry="15"/>
                <ellipse cx="300" cy="175" rx="50" ry="18"/>
                <ellipse cx="480" cy="182" rx="45" ry="16"/>
              </g>
              
              {/* Humidity sensors */}
              <g transform="translate(200, 280)">
                <rect x="-15" y="-30" width="30" height="60" rx="4" fill="#374151" stroke="#06b6d4" strokeWidth="2"/>
                <rect x="-10" y="30" width="20" height="15" fill="#1f2937"/>
                <circle cx="0" cy="-10" r="8" fill="#ef4444" className="animate-pulse"/>
                <text x="0" y="60" textAnchor="middle" fill="#06b6d4" fontSize="10" fontWeight="bold">H-007</text>
              </g>
              
              <g transform="translate(400, 300)">
                <rect x="-15" y="-30" width="30" height="60" rx="4" fill="#374151" stroke="#06b6d4" strokeWidth="2"/>
                <rect x="-10" y="30" width="20" height="15" fill="#1f2937"/>
                <circle cx="0" cy="-10" r="8" fill="#f59e0b" className="animate-pulse"/>
                <text x="0" y="60" textAnchor="middle" fill="#06b6d4" fontSize="10" fontWeight="bold">H-008</text>
              </g>
              
              {/* Humidity level indicator */}
              <g transform="translate(30, 60)">
                <rect x="0" y="0" width="140" height="80" rx="6" fill="rgba(6,182,212,0.2)" stroke="#06b6d4" strokeWidth="2"/>
                <text x="70" y="25" textAnchor="middle" fill="#06b6d4" fontSize="12" fontWeight="bold">HUMEDAD SUELO</text>
                <text x="70" y="55" textAnchor="middle" fill="#ef4444" fontSize="28" fontWeight="bold">{target.humidityLevel || 18}%</text>
                <text x="70" y="72" textAnchor="middle" fill="#9ca3af" fontSize="10">Optimo: 30-40%</text>
              </g>
              
              {/* Risk indicator */}
              <g transform="translate(430, 60)">
                <rect x="0" y="0" width="140" height="80" rx="6" fill="rgba(239,68,68,0.2)" stroke="#ef4444" strokeWidth="2"/>
                <text x="70" y="25" textAnchor="middle" fill="#ef4444" fontSize="12" fontWeight="bold">DEFICIT</text>
                <text x="70" y="55" textAnchor="middle" fill="white" fontSize="20" fontWeight="bold">-12%</text>
                <text x="70" y="72" textAnchor="middle" fill="#f59e0b" fontSize="10">Riego Requerido</text>
              </g>
              
              {/* Alert label */}
              <rect x="200" y="10" width="200" height="35" rx="4" fill="#06b6d4" opacity="0.9"/>
              <text x="300" y="33" textAnchor="middle" fill="white" fontSize="14" fontWeight="bold">HUMEDAD CRITICA</text>
            </svg>
          </div>
        )}

        {/* DRONE STATUS VISUAL - Live Map View with animated drones */}
        {target.type === "drone" && !isLoading && (
          <DroneMapView 
            drone1Position={drone1Position}
            drone2Position={drone2Position}
            droneSwapInitiated={droneSwapInitiated}
            droneBattery={target.droneBattery || 23}
          />
        )}

        {/* IRRIGATION RAIN EFFECT */}
        {irrigationActive && !isLoading && (
          <div className="absolute inset-0 pointer-events-none overflow-hidden mix-blend-screen z-10">
            <svg width="100%" height="100%" className="opacity-50">
              <defs>
                <linearGradient id="rainDrop" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="transparent" />
                  <stop offset="100%" stopColor="#38bdf8" />
                </linearGradient>
                <pattern id="rainPattern" width="60" height="60" patternUnits="userSpaceOnUse" patternTransform="rotate(15)">
                  <rect width="2" height="20" fill="url(#rainDrop)" x="10" y="0">
                    <animate attributeName="y" from="-20" to="60" dur="0.4s" repeatCount="indefinite" />
                  </rect>
                  <rect width="1" height="15" fill="url(#rainDrop)" x="40" y="10">
                    <animate attributeName="y" from="-15" to="60" dur="0.3s" repeatCount="indefinite" />
                  </rect>
                  <rect width="2" height="25" fill="url(#rainDrop)" x="25" y="30">
                    <animate attributeName="y" from="-25" to="60" dur="0.5s" repeatCount="indefinite" />
                  </rect>
                  <rect width="1.5" height="18" fill="url(#rainDrop)" x="55" y="20">
                    <animate attributeName="y" from="-18" to="60" dur="0.35s" repeatCount="indefinite" />
                  </rect>
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#rainPattern)" />
            </svg>
            <div className="absolute top-20 left-1/2 -translate-x-1/2 bg-sky-900/80 border border-sky-400 text-sky-400 text-xs px-3 py-1 rounded flex items-center gap-2 animate-pulse">
              <Droplets className="h-4 w-4" />
              SISTEMA DE RIEGO ACTIVO
            </div>
          </div>
        )}
      </div>

      {/* HUD Frame - Military-Style */}
      <div className="absolute inset-0 pointer-events-none">
        {/* Corner brackets - Enhanced */}
        <div className="absolute top-4 left-4 w-20 h-20">
          <div className="absolute top-0 left-0 w-full h-0.5 bg-emerald-500/70" />
          <div className="absolute top-0 left-0 w-0.5 h-full bg-emerald-500/70" />
          <div className="absolute top-2 left-2 text-emerald-500/50 font-mono text-[8px]">TL</div>
        </div>
        <div className="absolute top-4 right-4 w-20 h-20">
          <div className="absolute top-0 right-0 w-full h-0.5 bg-emerald-500/70" />
          <div className="absolute top-0 right-0 w-0.5 h-full bg-emerald-500/70" />
          <div className="absolute top-2 right-2 text-emerald-500/50 font-mono text-[8px]">TR</div>
        </div>
        <div className="absolute bottom-4 left-4 w-20 h-20">
          <div className="absolute bottom-0 left-0 w-full h-0.5 bg-emerald-500/70" />
          <div className="absolute bottom-0 left-0 w-0.5 h-full bg-emerald-500/70" />
          <div className="absolute bottom-2 left-2 text-emerald-500/50 font-mono text-[8px]">BL</div>
        </div>
        <div className="absolute bottom-4 right-4 w-20 h-20">
          <div className="absolute bottom-0 right-0 w-full h-0.5 bg-emerald-500/70" />
          <div className="absolute bottom-0 right-0 w-0.5 h-full bg-emerald-500/70" />
          <div className="absolute bottom-2 right-2 text-emerald-500/50 font-mono text-[8px]">BR</div>
        </div>

        {/* Center HUD - Military Reticle */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="relative w-64 h-64">
            {/* Outer circle with tick marks */}
            <svg className="absolute inset-0 w-full h-full" viewBox="0 0 200 200">
              {/* Main outer circle */}
              <circle cx="100" cy="100" r="90" fill="none" stroke="#22c55e" strokeWidth="1" opacity="0.4" />
              
              {/* Tick marks around circle */}
              {[...Array(36)].map((_, i) => {
                const angle = i * 10 * (Math.PI / 180)
                const isMain = i % 9 === 0
                const r1 = 85
                const r2 = isMain ? 75 : 80
                return (
                  <line
                    key={i}
                    x1={100 + r1 * Math.sin(angle)}
                    y1={100 - r1 * Math.cos(angle)}
                    x2={100 + r2 * Math.sin(angle)}
                    y2={100 - r2 * Math.cos(angle)}
                    stroke="#22c55e"
                    strokeWidth={isMain ? "2" : "1"}
                    opacity={isMain ? "0.8" : "0.4"}
                  />
                )
              })}
              
              {/* Inner targeting elements */}
              <circle cx="100" cy="100" r="50" fill="none" stroke="#22c55e" strokeWidth="1" opacity="0.3" strokeDasharray="5 5" />
              <circle cx="100" cy="100" r="25" fill="none" stroke="#22c55e" strokeWidth="1" opacity="0.5" />
              
              {/* Crosshair lines */}
              <line x1="100" y1="10" x2="100" y2="40" stroke="#22c55e" strokeWidth="1.5" opacity="0.7" />
              <line x1="100" y1="160" x2="100" y2="190" stroke="#22c55e" strokeWidth="1.5" opacity="0.7" />
              <line x1="10" y1="100" x2="40" y2="100" stroke="#22c55e" strokeWidth="1.5" opacity="0.7" />
              <line x1="160" y1="100" x2="190" y2="100" stroke="#22c55e" strokeWidth="1.5" opacity="0.7" />
              
              {/* Center dot */}
              <circle cx="100" cy="100" r="3" fill="#22c55e" opacity="0.9" />
              
              {/* Cardinal labels */}
              <text x="100" y="8" textAnchor="middle" fill="#22c55e" fontSize="8" fontFamily="monospace" opacity="0.7">N</text>
              <text x="100" y="198" textAnchor="middle" fill="#22c55e" fontSize="8" fontFamily="monospace" opacity="0.7">S</text>
              <text x="6" y="103" textAnchor="middle" fill="#22c55e" fontSize="8" fontFamily="monospace" opacity="0.7">W</text>
              <text x="194" y="103" textAnchor="middle" fill="#22c55e" fontSize="8" fontFamily="monospace" opacity="0.7">E</text>
            </svg>
            
            {/* Central HUD data overlay */}
            <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-4">
              <div className="flex items-center gap-1 px-2 py-1 bg-black/70 rounded border border-emerald-500/30">
                <span className="text-emerald-400 font-mono text-[10px]">ALT:</span>
                <span className="text-white font-mono text-[10px] font-bold">{droneAltitude}m</span>
              </div>
              <div className="flex items-center gap-1 px-2 py-1 bg-black/70 rounded border border-sky-500/30">
                <span className="text-sky-400 font-mono text-[10px]">WIND:</span>
                <span className="text-white font-mono text-[10px] font-bold">{target.windSpeed || 12}km/h</span>
              </div>
              <div className="flex items-center gap-1 px-2 py-1 bg-black/70 rounded border border-cyan-500/30">
                <span className="text-cyan-400 font-mono text-[10px]">GIMBAL:</span>
                <span className="text-white font-mono text-[10px] font-bold">-45°</span>
              </div>
            </div>
          </div>
        </div>

        {/* Scanlines effect - horizontal */}
        <div 
          className="absolute inset-0 pointer-events-none opacity-[0.03]"
          style={{
            backgroundImage: "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,255,100,0.5) 2px, rgba(0,255,100,0.5) 4px)"
          }}
        />

        {/* Moving scan line */}
        <div 
          className="absolute left-0 right-0 h-px bg-gradient-to-r from-transparent via-emerald-500/50 to-transparent animate-scan-line"
          style={{ top: '30%' }}
        />
      </div>

      {/* Top HUD Bar - Enhanced */}
      <div className="relative z-10 flex items-center justify-between p-4 bg-gradient-to-b from-black/90 via-black/70 to-transparent pointer-events-auto">
        {/* Left: Drone Info */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-500/20 border border-emerald-500/50 rounded-lg">
            <Plane className="h-4 w-4 text-emerald-400" />
            <span className="text-emerald-400 font-mono text-sm font-bold">{droneId}</span>
          </div>
          
          <div className="flex items-center gap-3 text-xs font-mono">
            <div className="flex items-center gap-1.5 px-2 py-1 bg-black/50 rounded">
              <Battery className={cn(
                "h-4 w-4",
                droneBattery > 50 ? "text-emerald-400" : droneBattery > 20 ? "text-amber-400" : "text-rose-400"
              )} />
              <span className="text-white">{droneBattery}%</span>
            </div>
            <div className="flex items-center gap-1.5 px-2 py-1 bg-black/50 rounded">
              <Signal className={cn(
                "h-4 w-4",
                signalStrength > 85 ? "text-emerald-400" : "text-amber-400"
              )} />
              <span className="text-white">{signalStrength.toFixed(0)}%</span>
            </div>
            <div className="flex items-center gap-1.5 px-2 py-1 bg-black/50 rounded">
              <Gauge className="h-4 w-4 text-sky-400" />
              <span className="text-white">{droneAltitude}m</span>
            </div>
          </div>
        </div>

        {/* Center: Recording indicator + Latency */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-rose-500/20 border border-rose-500/50 rounded-lg animate-pulse">
            <div className="w-2.5 h-2.5 bg-rose-500 rounded-full" />
            <span className="text-rose-400 font-mono text-xs font-bold">REC</span>
            <Video className="h-3.5 w-3.5 text-rose-400" />
          </div>
          <div className="px-3 py-1.5 bg-cyan-500/20 border border-cyan-500/50 rounded-lg">
            <span className="text-cyan-400 font-mono text-xs">LAT: <span className="text-white font-bold">120ms</span></span>
          </div>
          <div className="px-3 py-1.5 bg-amber-500/20 border border-amber-500/50 rounded-lg">
            <span className="text-amber-400 font-mono text-xs">BW: {bandwidth}</span>
          </div>
        </div>

        {/* Right: Time and Close */}
        <div className="flex items-center gap-4">
          <div className="text-right font-mono">
            <div className="text-emerald-400 text-sm">
              {currentTime.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
            </div>
            <div className="text-emerald-400/60 text-[10px]">
              {currentTime.toLocaleDateString("es-ES")}
            </div>
          </div>
          <button
            onClick={handleClose}
            className="flex items-center gap-2 px-4 py-2 bg-rose-500/20 hover:bg-rose-500/40 border border-rose-500/50 rounded-lg transition-colors"
          >
            <X className="h-4 w-4 text-rose-400" />
            <span className="text-rose-400 font-medium text-sm">Salir de Camara</span>
          </button>
        </div>
      </div>

      {/* Left Sidebar: Telemetry */}
      <div className="absolute left-4 top-24 bottom-24 w-48 flex flex-col gap-3 pointer-events-auto">
        {/* Target Info */}
        <div className="bg-black/60 backdrop-blur border border-emerald-500/30 rounded-lg p-3">
          <div className="flex items-center gap-2 mb-2">
            <Target className="h-4 w-4 text-emerald-400" />
            <span className="text-emerald-400 font-mono text-xs font-bold">OBJETIVO</span>
          </div>
          <div className="space-y-1.5 text-xs font-mono">
            <div className="flex justify-between">
              <span className="text-gray-400">ID:</span>
              <span className="text-white font-bold">{target.id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Tipo:</span>
              <span className={cn(
                "capitalize",
                target.type === "fire" ? "text-rose-400" :
                target.type === "temperature" ? "text-amber-400" :
                target.type === "humidity" ? "text-cyan-400" :
                target.type === "drone" ? "text-amber-400" :
                "text-emerald-400"
              )}>
                {target.type === "animal" ? "Animal" : 
                 target.type === "gate" ? "Porton" : 
                 target.type === "drone" ? "Dron" : 
                 target.type === "fire" ? "Incendio" :
                 target.type === "temperature" ? "Termico" :
                 target.type === "humidity" ? "Humedad" :
                 target.type === "base" ? "Base" :
                 "Zona"}
              </span>
            </div>
            {target.name && (
              <div className="flex justify-between">
                <span className="text-gray-400">Nombre:</span>
                <span className="text-white">{target.name}</span>
              </div>
            )}
          </div>
        </div>

        {/* Coordinates */}
        <div className="bg-black/60 backdrop-blur border border-sky-500/30 rounded-lg p-3">
          <div className="flex items-center gap-2 mb-2">
            <Navigation className="h-4 w-4 text-sky-400" />
            <span className="text-sky-400 font-mono text-xs font-bold">GPS</span>
          </div>
          <div className="text-sky-300 font-mono text-[10px] leading-relaxed">
            {formatCoordinates(target.coordinates)}
          </div>
        </div>

        {/* Camera Controls Panel - Enhanced */}
        <div className="bg-black/70 backdrop-blur border border-violet-500/30 rounded-lg p-3">
          <div className="flex items-center gap-2 mb-3">
            <Compass className="h-4 w-4 text-violet-400" />
            <span className="text-violet-400 font-mono text-xs font-bold">CONTROL CAMARA</span>
          </div>
          
          {/* Zoom Control */}
          <div className="space-y-2 mb-3">
            <div className="flex justify-between items-center">
              <span className="text-gray-400 text-xs">Zoom</span>
              <span className="text-white font-mono text-xs font-bold">{zoomLevel.toFixed(1)}x</span>
            </div>
            <div className="flex gap-1">
              <button
                onClick={handleZoomOut}
                disabled={zoomLevel <= 1}
                className="flex-1 flex items-center justify-center py-1.5 bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/30 rounded transition-colors disabled:opacity-30"
              >
                <ZoomOut className="h-3.5 w-3.5 text-violet-400" />
              </button>
              <div className="flex-[2] bg-gray-800 rounded overflow-hidden">
                <div 
                  className="h-full bg-violet-500/50 transition-all"
                  style={{ width: `${((zoomLevel - 1) / 3) * 100}%` }}
                />
              </div>
              <button
                onClick={handleZoomIn}
                disabled={zoomLevel >= 4}
                className="flex-1 flex items-center justify-center py-1.5 bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/30 rounded transition-colors disabled:opacity-30"
              >
                <ZoomIn className="h-3.5 w-3.5 text-violet-400" />
              </button>
            </div>
          </div>

          {/* Gimbal Angle */}
          <div className="space-y-2 mb-3">
            <div className="flex justify-between items-center">
              <span className="text-gray-400 text-xs">Gimbal</span>
              <span className="text-white font-mono text-xs font-bold">-45°</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1 h-1.5 bg-gray-800 rounded-full relative">
                <div 
                  className="absolute w-3 h-3 bg-violet-500 rounded-full -top-0.5 border border-violet-300"
                  style={{ left: '65%' }}
                />
              </div>
            </div>
          </div>

          {/* Thermal Mode Toggle */}
          <div className="flex items-center justify-between p-2 bg-black/50 rounded border border-gray-700">
            <div className="flex items-center gap-2">
              <Thermometer className="h-3.5 w-3.5 text-orange-400" />
              <span className="text-gray-300 text-xs">Modo Termico</span>
            </div>
            <div className="w-8 h-4 bg-gray-700 rounded-full relative cursor-not-allowed opacity-50">
              <div className="absolute left-0.5 top-0.5 w-3 h-3 bg-gray-500 rounded-full" />
            </div>
          </div>
        </div>

        {/* Base View Button */}
        <button
          onClick={() => onSwitchTarget?.("base")}
          className="flex items-center justify-center gap-2 py-2 bg-black/60 hover:bg-black/80 border border-amber-500/30 rounded-lg transition-colors"
        >
          <Home className="h-4 w-4 text-amber-400" />
          <span className="text-amber-400 text-xs font-medium">Ver Base</span>
        </button>
      </div>

      {/* Right Sidebar: Actions */}
      <div className="absolute right-4 top-24 bottom-24 w-52 flex flex-col gap-3 pointer-events-auto">
        {/* Animal Tracking Box */}
        {target.type === "animal" && (
          <>
            {/* Enhanced Animal Telemetry Panel */}
            <div className="bg-black/70 backdrop-blur border border-violet-500/40 rounded-lg p-3">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-violet-400" />
                  <span className="text-violet-400 font-mono text-xs font-bold">TELEMETRIA</span>
                </div>
                <div className={cn(
                  "flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono",
                  isTracking ? "bg-emerald-500/20 text-emerald-400" : "bg-gray-700 text-gray-400"
                )}>
                  <div className={cn("w-1.5 h-1.5 rounded-full", isTracking ? "bg-emerald-500 animate-pulse" : "bg-gray-500")} />
                  {isTracking ? "TRACKING" : "STANDBY"}
                </div>
              </div>
              
              {/* Health Status - Critical */}
              <div className="p-2 mb-2 rounded border border-rose-500/30 bg-rose-500/10">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-rose-400 text-[10px] font-bold">SALUD</span>
                  <span className={cn(
                    "text-xs font-bold px-1.5 py-0.5 rounded",
                    biometricTemp > 39.5 ? "bg-rose-500/30 text-rose-400 animate-pulse" : "bg-emerald-500/30 text-emerald-400"
                  )}>
                    {biometricTemp > 39.5 ? "CRITICA" : "NORMAL"}
                  </span>
                </div>
                <div className="text-rose-300 text-[10px]">
                  {biometricTemp > 39.5 ? "Fiebre detectada" : "Sin anomalias"}
                </div>
              </div>

              {/* Temperature Display - Large */}
              <div className="flex items-center justify-between p-2 mb-2 bg-black/50 rounded">
                <span className="text-gray-400 text-xs">Temp Corporal:</span>
                <span className={cn(
                  "font-mono text-xl font-bold transition-opacity",
                  biometricTemp > 39.5 ? "text-rose-400" : "text-emerald-400",
                  tempBlinking && biometricTemp > 39.5 ? "opacity-50" : "opacity-100"
                )}>
                  {biometricTemp.toFixed(1)}°C
                </span>
              </div>

              {/* Last Movement */}
              <div className="flex items-center justify-between p-2 mb-2 bg-black/50 rounded">
                <span className="text-gray-400 text-xs">Ultimo Mov:</span>
                <span className="text-amber-400 font-mono text-xs font-bold">hace 2 min</span>
              </div>

              {/* Traceability Code */}
              <div className="p-2 bg-slate-800/80 rounded border border-slate-600">
                <div className="text-gray-500 text-[9px] mb-1">CODIGO TRAZABILIDAD</div>
                <div className="font-mono text-emerald-400 text-sm font-bold tracking-wider">
                  AR-{target.id?.replace("V-", "") || "002"}-2024-QX7
                </div>
              </div>
            </div>

            <button
              onClick={() => setIsTracking(!isTracking)}
              className={cn(
                "flex items-center justify-center gap-2 py-3 rounded-lg transition-colors border",
                isTracking 
                  ? "bg-violet-500/20 border-violet-500/50 text-violet-400" 
                  : "bg-black/60 border-white/20 text-white hover:bg-black/80"
              )}
            >
              {isTracking ? <Eye className="h-4 w-4" /> : <Crosshair className="h-4 w-4" />}
              <span className="font-medium text-sm">
                {isTracking ? "Tracking Activo" : "Activar Tracking"}
              </span>
            </button>

            {/* Cerrar Portón Norte — shown for V-003 escape */}
            {isEscaped && (
              <div className="space-y-2">
                <div className="bg-black/60 backdrop-blur border border-rose-500/30 rounded-lg p-2.5">
                  <div className="flex items-center gap-2 mb-2">
                    <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
                    <span className="text-rose-400 font-mono text-[10px] font-bold">PORTÓN NORTE</span>
                    <span className={cn(
                      "ml-auto text-[10px] font-bold uppercase px-1.5 py-0.5 rounded",
                      gateState === "closed" ? "bg-emerald-500/30 text-emerald-400" :
                      gateState === "closing" ? "bg-amber-500/30 text-amber-400 animate-pulse" :
                      "bg-rose-500/30 text-rose-400 animate-pulse"
                    )}>
                      {gateState === "closed" ? "Cerrado" : gateState === "closing" ? "Cerrando..." : "Abierto ⚠"}
                    </span>
                  </div>
                  {gateState === "closing" && (
                    <div className="mb-2">
                      <div className="h-1.5 bg-gray-700 rounded-full overflow-hidden">
                        <div className="h-full bg-amber-500 transition-all duration-100" style={{ width: `${gateAnimationProgress}%` }} />
                      </div>
                      <span className="text-amber-400 text-[9px] font-mono">{gateAnimationProgress.toFixed(0)}% completado</span>
                    </div>
                  )}
                </div>
                {gateState === "open" && (
                  <button
                    onClick={handleGateAction}
                    disabled={actionExecuting}
                    className="w-full flex items-center justify-center gap-2 py-3 bg-rose-500/20 hover:bg-rose-500/40 border border-rose-500/50 rounded-lg transition-colors disabled:opacity-50"
                  >
                    <Lock className="h-4 w-4 text-rose-400" />
                    <span className="text-rose-400 font-bold text-sm">Cerrar Portón Norte</span>
                  </button>
                )}
                {gateState === "closed" && actionSuccess && (
                  <div className="flex items-center justify-center gap-2 py-3 bg-emerald-500/20 border border-emerald-500/50 rounded-lg">
                    <CheckCircle className="h-4 w-4 text-emerald-400" />
                    <span className="text-emerald-400 font-bold text-sm">Portón Cerrado ✓</span>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* Gate Controls */}
        {target.type === "gate" && (
          <>
            <div className="bg-black/60 backdrop-blur border border-orange-500/30 rounded-lg p-3">
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle className="h-4 w-4 text-orange-400" />
                <span className="text-orange-400 font-mono text-xs font-bold">ESTADO PORTON</span>
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-gray-400 text-xs">Estado:</span>
                  <span className={cn(
                    "text-sm font-bold uppercase",
                    gateState === "open" ? "text-rose-400" : gateState === "closing" ? "text-amber-400" : "text-emerald-400"
                  )}>
                    {gateState === "open" ? "Abierto" : gateState === "closing" ? "Cerrando..." : "Cerrado"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-400 text-xs">Angulo:</span>
                  <span className="text-white text-sm font-mono">{gateAngle.toFixed(0)}°</span>
                </div>
                {gateState === "closing" && (
                  <div className="space-y-1">
                    <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-amber-500 transition-all duration-100"
                        style={{ width: `${gateAnimationProgress}%` }}
                      />
                    </div>
                    <span className="text-amber-400 text-[10px] font-mono">{gateAnimationProgress.toFixed(0)}% completado</span>
                  </div>
                )}
              </div>
            </div>

            {gateState === "open" && (
              <button
                onClick={handleGateAction}
                disabled={actionExecuting}
                className="flex items-center justify-center gap-2 py-4 bg-orange-500/20 hover:bg-orange-500/40 border border-orange-500/50 rounded-lg transition-colors disabled:opacity-50"
              >
                <Lock className="h-5 w-5 text-orange-400" />
                <span className="text-orange-400 font-bold">Ejecutar Cierre</span>
              </button>
            )}

            {gateState === "closed" && actionSuccess && (
              <div className="flex items-center justify-center gap-2 py-4 bg-emerald-500/20 border border-emerald-500/50 rounded-lg">
                <CheckCircle className="h-5 w-5 text-emerald-400" />
                <span className="text-emerald-400 font-bold">Cierre Confirmado</span>
              </div>
            )}
          </>
        )}

        {/* DRONE Actions */}
        {target.type === "drone" && (
          <>
            <div className="p-3 bg-slate-800/80 rounded-lg border border-amber-500/30 space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-amber-500 animate-pulse" />
                <span className="text-amber-400 font-semibold text-sm">Estado del Dron</span>
              </div>
              
              {!droneSwapInitiated ? (
                <div className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-400">Bateria:</span>
                    <span className="text-amber-400 font-mono">{target.droneBattery || 23}%</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-400">Mision:</span>
                    <span className="text-emerald-400 font-mono">65%</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-400">Distancia a Base:</span>
                    <span className="text-cyan-400 font-mono">2.3 km</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-400">Estado 01:</span>
                    <span className="text-amber-400 font-mono">RETORNANDO</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-400">Estado 02:</span>
                    <span className="text-emerald-400 font-mono">DESPLEGANDO</span>
                  </div>
                </div>
              )}
            </div>

            {!droneSwapInitiated ? (
              <>
                <button
                  onClick={() => {
                    setDroneSwapInitiated(true)
                    if (onExecuteAction) {
                      onExecuteAction("swap_drone", "AgroEye-01")
                    }
                  }}
                  className="flex items-center justify-center gap-2 py-4 bg-emerald-500/20 hover:bg-emerald-500/40 border border-emerald-500/50 rounded-lg transition-colors"
                >
                  <ArrowLeftRight className="h-5 w-5 text-emerald-400" />
                  <span className="text-emerald-400 font-bold">Relevar Dron</span>
                </button>
                
                <button
                  onClick={() => {
                    setDroneSwapInitiated(true)
                    setDrone2Position({ x: 15, y: 85 }) // Keep drone 2 at base
                    if (onExecuteAction) {
                      onExecuteAction("return_drone", "AgroEye-01")
                    }
                  }}
                  className="flex items-center justify-center gap-2 py-3 bg-amber-500/20 hover:bg-amber-500/40 border border-amber-500/50 rounded-lg transition-colors"
                >
                  <Home className="h-4 w-4 text-amber-400" />
                  <span className="text-amber-400 font-bold text-sm">Solo Retornar</span>
                </button>
              </>
            ) : (
              <div className="flex items-center justify-center gap-2 py-4 bg-emerald-500/20 border border-emerald-500/50 rounded-lg">
                <CheckCircle className="h-5 w-5 text-emerald-400" />
                <span className="text-emerald-400 font-bold">Relevo Iniciado</span>
              </div>
            )}
          </>
        )}

        {/* IRRIGATION Actions (Fire, Temperature, Humidity) */}
        {(target.type === "fire" || target.type === "temperature" || target.type === "humidity") && (
          <>
            <div className="p-3 bg-black/60 backdrop-blur border border-sky-500/30 rounded-lg space-y-3">
              <div className="flex items-center gap-2">
                <Droplets className="h-4 w-4 text-sky-400" />
                <span className="text-sky-400 font-mono text-xs font-bold">CONTROL DE RIEGO</span>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-gray-400">Estado:</span>
                  <span className={irrigationActive ? "text-emerald-400 font-bold" : "text-gray-500"}>
                    {irrigationActive ? "ACTIVO" : "INACTIVO"}
                  </span>
                </div>
              </div>
            </div>

            {!irrigationActive ? (
              <button
                onClick={() => {
                  if (onExecuteAction) {
                    onExecuteAction("irrigation", target.id)
                  }
                }}
                disabled={actionExecuting}
                className="w-full flex items-center justify-center gap-2 py-4 bg-sky-500/20 hover:bg-sky-500/40 border border-sky-500/50 rounded-lg transition-colors disabled:opacity-50"
              >
                <Droplets className="h-5 w-5 text-sky-400" />
                <span className="text-sky-400 font-bold text-sm">Activar Riego / Aspersores</span>
              </button>
            ) : (
              <div className="flex items-center justify-center gap-2 py-4 bg-emerald-500/20 border border-emerald-500/50 rounded-lg">
                <CheckCircle className="h-5 w-5 text-emerald-400" />
                <span className="text-emerald-400 font-bold text-sm">Riego Activado ✓</span>
              </div>
            )}
          </>
        )}

        {/* LIVESTOCK Actions */}
        {target.type === "animal" && (
          <>
            <div className="p-3 bg-amber-500/10 backdrop-blur border border-amber-500/30 rounded-lg space-y-3">
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4 text-amber-400" />
                <span className="text-amber-400 font-mono text-xs font-bold">CONTROL ANIMAL</span>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-gray-400">ID Animal:</span>
                  <span className="text-amber-400 font-mono">{target.id}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-gray-400">Estado:</span>
                  <span className={observationActive ? "text-amber-400 font-bold" : "text-rose-400 font-bold"}>
                    {observationActive ? "EN OBSERVACIÓN" : "ALERTA ACTIVA"}
                  </span>
                </div>
              </div>
            </div>

            {!observationActive ? (
              <button
                onClick={() => {
                  setObservationActive(true)
                  if (onExecuteAction) {
                    onExecuteAction("mark_observation", target.id)
                  }
                }}
                disabled={actionExecuting}
                className="w-full flex flex-col items-center justify-center gap-1 py-3 bg-amber-500/20 hover:bg-amber-500/40 border border-amber-500/50 rounded-lg transition-all duration-200 disabled:opacity-50"
              >
                <div className="flex items-center gap-2">
                  <Eye className="h-5 w-5 text-amber-400" />
                  <span className="text-amber-400 font-bold text-sm">Marcar en Observación</span>
                </div>
                <span className="text-amber-300/70 text-[10px]">Registrar para auditoría médica</span>
              </button>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-2 py-2 px-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
                  <Eye className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span className="text-amber-400 text-xs font-medium">Animal en observación registrado</span>
                </div>
                <button
                  onClick={() => {
                    if (onExecuteAction) {
                      onExecuteAction("go_to_audit", target.id)
                    }
                  }}
                  className="w-full flex items-center justify-center gap-2 py-3 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 rounded-lg transition-all duration-200 group"
                >
                  <Activity className="h-4 w-4 text-emerald-400" />
                  <span className="text-emerald-400 font-bold text-sm">Revisar en Auditoría</span>
                  <span className="text-emerald-400 group-hover:translate-x-1 transition-transform">→</span>
                </button>
              </div>
            )}
          </>
        )}

        {/* Video Controls */}
        <div className="mt-auto space-y-2">
          <button className="w-full flex items-center justify-center gap-2 py-2 bg-black/60 hover:bg-black/80 border border-white/20 rounded-lg transition-colors">
            <Video className="h-4 w-4 text-white" />
            <span className="text-white text-sm">Capturar Frame</span>
          </button>
        </div>
      </div>

      {/* Animal Tracking Box Overlay */}
      {target.type === "animal" && isTracking && !isLoading && (
        <div 
          className="absolute pointer-events-none transition-all duration-300 ease-out"
          style={{
            left: `${trackingBoxPosition.x}%`,
            top: `${trackingBoxPosition.y}%`,
            transform: "translate(-50%, -50%)"
          }}
        >
          <div className="relative">
            <div className="w-36 h-28 border-2 border-violet-500 rounded-lg relative animate-pulse">
              <div className="absolute -top-1 -left-1 w-4 h-4 border-t-2 border-l-2 border-violet-400" />
              <div className="absolute -top-1 -right-1 w-4 h-4 border-t-2 border-r-2 border-violet-400" />
              <div className="absolute -bottom-1 -left-1 w-4 h-4 border-b-2 border-l-2 border-violet-400" />
              <div className="absolute -bottom-1 -right-1 w-4 h-4 border-b-2 border-r-2 border-violet-400" />
            </div>
            
            <div className={cn(
              "absolute -top-10 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded text-xs font-mono font-bold whitespace-nowrap flex items-center gap-1.5",
              biometricTemp > 39.5 
                ? "bg-rose-500/90 text-white" 
                : "bg-emerald-500/90 text-white",
              tempBlinking && biometricTemp > 39.5 ? "animate-pulse" : ""
            )}>
              <Thermometer className="h-3.5 w-3.5" />
              {biometricTemp.toFixed(1)}°C
              {biometricTemp > 39.5 && <AlertTriangle className="h-3 w-3 ml-1" />}
            </div>

            <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 px-3 py-1 bg-violet-500/90 rounded text-[11px] font-mono font-bold text-white whitespace-nowrap">
              {target.id} • {target.name}
            </div>
          </div>
        </div>
      )}
      </>
      )}

      {/* Bottom Info Bar */}
      <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent pointer-events-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4 text-xs font-mono text-gray-400">
            <span>MODO: INSPECCION ACTIVA</span>
            <span>|</span>
            <span>RESOLUCION: 4K</span>
            <span>|</span>
            <span>FPS: 30</span>
          </div>
          <div className="flex items-center gap-2">
            <span className={cn(
              "text-xs font-mono",
              gateState === "closing" ? "text-amber-400" : actionSuccess ? "text-emerald-400" : "text-emerald-400"
            )}>
              {gateState === "closing" ? "ACTUADOR ACTIVO" : actionSuccess ? "ACCION COMPLETADA" : "SISTEMA ESTABLE"}
            </span>
            <div className={cn(
              "w-2 h-2 rounded-full animate-pulse",
              gateState === "closing" ? "bg-amber-500" : actionSuccess ? "bg-emerald-500" : "bg-emerald-500"
            )} />
          </div>
        </div>
      </div>


    </div>
  )
}
