"use client"

import { useEffect, useState, useCallback, useRef } from "react"
import { StatsCard } from "@/components/stats-card"
import { AlertCard, type AlertType, type AlertSeverity } from "@/components/alert-card"
import { DroneMap, type DroneMapRef } from "@/components/drone-map"
import { EnvironmentChart } from "@/components/environment-chart"
import { LivestockChart } from "@/components/livestock-chart"
import { MobileNav } from "@/components/mobile-nav"
import { SystemStatus } from "@/components/system-status"
import { HistoryView } from "@/components/history-view"
import { SettingsView } from "@/components/settings-view"
import { LivestockManagement } from "@/components/livestock-management"
import { FloatingNotifications, type SystemAction } from "@/components/floating-notifications"
import { InspectionCameraView, type InspectionTarget } from "@/components/inspection-camera-view"
import { Badge } from "@/components/ui/badge"
import {
  Thermometer,
  Droplets,
  Activity,
  Flame,
  Satellite,
  RefreshCw,
  PawPrint,
  History,
} from "lucide-react"

interface EnvData {
  temperature: number
  humidity: number
  livestockCount: number
  fireRisk: "Bajo" | "Medio" | "Alto" | "Crítico"
}

interface Alert {
  id: string
  type: AlertType
  severity: AlertSeverity
  title: string
  description: string
  timestamp: string
  isNew: boolean
}

const initialAlerts: Alert[] = [
  {
    id: "a1",
    type: "fire",
    severity: "high",
    title: "Riesgo de incendio elevado",
    description: "Zona este presenta condiciones de sequedad extrema. Monitoreo intensificado.",
    timestamp: "Hace 3 minutos",
    isNew: true,
  },
  {
    id: "a2",
    type: "temperature",
    severity: "medium",
    title: "Temperatura en aumento",
    description: "La temperatura ha superado los 35°C en la zona de pastoreo principal.",
    timestamp: "Hace 15 minutos",
    isNew: true,
  },
  {
    id: "a3",
    type: "animal",
    severity: "low",
    title: "Animal fuera de zona",
    description: "Se detectó movimiento de ganado hacia el perímetro norte.",
    timestamp: "Hace 28 minutos",
    isNew: false,
  },
  {
    id: "a4",
    type: "humidity",
    severity: "medium",
    title: "Humedad crítica",
    description: "Nivel de humedad por debajo del 25% en sector bosque sur.",
    timestamp: "Hace 45 minutos",
    isNew: false,
  },
]

type Tab = "dashboard" | "map" | "alerts" | "livestock" | "settings"

export default function AgroEyeApp() {
  const [activeTab, setActiveTab] = useState<Tab>("dashboard")
  const [targetCoordinates, setTargetCoordinates] = useState<[number, number] | null>(null)
  const [highlightedAnimalId, setHighlightedAnimalId] = useState<string | null>(null)
  const [historyFilter, setHistoryFilter] = useState<string | null>(null)
  const droneMapRef = useRef<DroneMapRef>(null)
  const [auditFilter, setAuditFilter] = useState<string | null>(null)
  const [envData, setEnvData] = useState<EnvData>({
    temperature: 35,
    humidity: 22,
    livestockCount: 51,
    fireRisk: "Alto",
  })
  const [alerts, setAlerts] = useState<Alert[]>(initialAlerts)
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)
  const [isUpdating, setIsUpdating] = useState(false)
  const [systemStatus, setSystemStatus] = useState({
    irrigationActive: false,
    irrigationZone: null as string | null,
    emergencyMode: false,
    droneDeployed: null as string | null,
    gatesClosed: [] as string[],
  })

  // State to sync Audit resolutions with Simulation notifications
  const [livestockResolvedId, setLivestockResolvedId] = useState<string | null>(null)

  // Inspection mode state
  const [inspectionMode, setInspectionMode] = useState<{
    active: boolean
    target: InspectionTarget | null
  }>({
    active: false,
    target: null,
  })

  // Navigation state for post-camera transition
  const [pendingNavigation, setPendingNavigation] = useState<InspectionTarget | null>(null)

  // Simulation control state
  const [simulationPaused, setSimulationPaused] = useState(false)

  // Real Hardware Simulation Settings
  const [globalSettings, setGlobalSettings] = useState({
    flightAltitude: 120,
    tempThreshold: 39.2,
    returnHomeBattery: 20,
    smartIrrigation: true,
  })

  const updateData = useCallback(() => {
    setIsUpdating(true)

    setTimeout(() => {
      setEnvData((prev) => {
        const newTemp = Math.max(
          15,
          Math.min(45, prev.temperature + (Math.random() - 0.5) * 4)
        )
        const newHumidity = Math.max(
          10,
          Math.min(80, prev.humidity + (Math.random() - 0.5) * 6)
        )
        const livestockChange = Math.floor(Math.random() * 3) - 1
        const newLivestock = Math.max(40, Math.min(60, prev.livestockCount + livestockChange))

        let fireRisk: EnvData["fireRisk"] = "Bajo"
        if (newTemp > 38 && newHumidity < 20) {
          fireRisk = "Crítico"
        } else if (newTemp > 35 && newHumidity < 30) {
          fireRisk = "Alto"
        } else if (newTemp > 30 && newHumidity < 40) {
          fireRisk = "Medio"
        }

        return {
          temperature: Math.round(newTemp),
          humidity: Math.round(newHumidity),
          livestockCount: newLivestock,
          fireRisk,
        }
      })

      // Occasionally add a new alert
      if (Math.random() < 0.1) {
        const alertTypes: AlertType[] = ["fire", "temperature", "humidity", "animal"]
        const severities: AlertSeverity[] = ["low", "medium", "high"]
        const type = alertTypes[Math.floor(Math.random() * alertTypes.length)]
        const severity = severities[Math.floor(Math.random() * severities.length)]

        const newAlert: Alert = {
          id: `a${Date.now()}`,
          type,
          severity,
          title: getAlertTitle(type),
          description: getAlertDescription(type),
          timestamp: "Ahora",
          isNew: true,
        }

        setAlerts((prev) => [newAlert, ...prev.slice(0, 9)])
      }

      setLastUpdate(new Date())
      setIsUpdating(false)
    }, 300)
  }, [])

  useEffect(() => {
    const interval = setInterval(updateData, 5000)
    return () => clearInterval(interval)
  }, [updateData])

  const newAlertsCount = alerts.filter((a) => a.isNew).length

  const getFireRiskStatus = (risk: EnvData["fireRisk"]) => {
    switch (risk) {
      case "Crítico":
        return "danger"
      case "Alto":
        return "warning"
      case "Medio":
        return "warning"
      default:
        return "normal"
    }
  }

  const getTempStatus = (temp: number) => {
    if (temp >= 38) return "danger"
    if (temp >= 35) return "warning"
    return "normal"
  }

  const getHumidityStatus = (humidity: number) => {
    if (humidity <= 20) return "danger"
    if (humidity <= 30) return "warning"
    return "normal"
  }

  const handleNavigateToMap = useCallback((coordinates?: [number, number], animalId?: string) => {
    setActiveTab("map")
    if (coordinates) {
      setTargetCoordinates(coordinates)
      // Send drone to investigate after map renders
      setTimeout(() => {
        droneMapRef.current?.sendDroneToCoordinates(coordinates)
      }, 800)
    }
    if (animalId) {
      setHighlightedAnimalId(animalId)
      setTimeout(() => {
        droneMapRef.current?.highlightAnimal(animalId)
      }, 800)
    }
  }, [])

  const handleNavigateToAlerts = useCallback(() => {
    setActiveTab("alerts")
  }, [])

  const handleViewAnimalHistory = useCallback((animalId: string) => {
    setHistoryFilter(animalId)
    setActiveTab("alerts")
  }, [])

  // Sistema bidireccional: Respuesta a acciones de notificaciones
  const handleSystemAction = useCallback((action: SystemAction) => {
    switch (action.type) {
      case "sprinklers":
      case "irrigation":
        // Activar riego - reduce temperatura gradualmente y aumenta humedad
        setSystemStatus(prev => ({
          ...prev,
          irrigationActive: true,
          irrigationZone: action.zone || "Sistema general",
        }))
        // Trigger irrigation visualization on map
        setTimeout(() => {
          droneMapRef.current?.activateIrrigation(action.zone || "z1")
        }, 100)
        // Efecto gradual en telemetria
        const irrigationInterval = setInterval(() => {
          setEnvData(prev => {
            const newTemp = Math.max(25, prev.temperature - 1)
            const newHumidity = Math.min(65, prev.humidity + 3)
            const newFireRisk = newTemp < 30 ? "Bajo" : newTemp < 35 ? "Medio" : prev.fireRisk
            return { ...prev, temperature: newTemp, humidity: newHumidity, fireRisk: newFireRisk }
          })
        }, 2000)
        // Desactivar despues de 20 segundos
        setTimeout(() => {
          clearInterval(irrigationInterval)
          setSystemStatus(prev => ({ ...prev, irrigationActive: false, irrigationZone: null }))
        }, 20000)
        break

      case "emergency":
        // Modo emergencia - reduce todo rapidamente
        setSystemStatus(prev => ({ ...prev, emergencyMode: true, irrigationActive: true }))
        setEnvData(prev => ({
          ...prev,
          temperature: Math.max(28, prev.temperature - 5),
          humidity: Math.min(55, prev.humidity + 10),
          fireRisk: "Medio",
        }))
        setTimeout(() => {
          setSystemStatus(prev => ({ ...prev, emergencyMode: false, irrigationActive: false }))
          setEnvData(prev => ({ ...prev, fireRisk: "Bajo" }))
        }, 30000)
        break

      case "vet":
        // Veterinario llamado - mejora health score del animal (simulado)
        // En un sistema real actualizaria la base de datos
        break

      case "inspect":
        // Desplegar dron a inspeccionar y activar modo camara
        setSystemStatus(prev => ({ ...prev, droneDeployed: action.targetId || null }))
        if (action.coordinates) {
          // Determine target type based on action data and zone info
          const zoneLower = action.zone?.toLowerCase() || ""
          const targetIdLower = action.targetId?.toLowerCase() || ""
          
          // Check for specific alert types
          const isAnimal = action.targetId?.startsWith("V-") || action.targetId?.startsWith("O-")
          const isGate = zoneLower.includes("porton") || zoneLower.includes("perimetro") || targetIdLower.includes("gate") || action.type === "perimeter"
          const isFire = zoneLower.includes("incendio") || zoneLower.includes("sequia") || zoneLower.includes("fuego") || action.zone?.includes("Sur")
          const isTemperature = zoneLower.includes("termico") || zoneLower.includes("sombra") || zoneLower.includes("lote")
          const isHumidity = zoneLower.includes("humedad") || zoneLower.includes("pastizal este")
          const isDrone = zoneLower.includes("dron") || zoneLower.includes("bateria") || zoneLower.includes("base")
          
          // Determine type with priority
          let targetType: "animal" | "gate" | "fire" | "temperature" | "humidity" | "drone" | "zone" = "zone"
          if (isAnimal) targetType = "animal"
          else if (isGate) targetType = "gate"
          else if (isFire) targetType = "fire"
          else if (isTemperature) targetType = "temperature"
          else if (isHumidity) targetType = "humidity"
          else if (isDrone) targetType = "drone"
          
          // Generate appropriate name based on type
          let targetName = action.targetId || action.zone || "Objetivo"
          if (targetType === "gate") targetName = "Porton Norte"
          else if (targetType === "fire") targetName = "Zona de Riesgo - Incendio"
          else if (targetType === "temperature") targetName = "Estres Termico - Lote 3"
          else if (targetType === "humidity") targetName = "Sensor Humedad - Pastizal Este"
          else if (targetType === "drone") targetName = "AgroEye-01 - Estado"
          
          // Create inspection target with type-specific data
          const inspectionTarget: InspectionTarget = {
            id: action.targetId || targetType,
            type: targetType,
            name: targetName,
            coordinates: action.coordinates,
            // Type-specific data
            temperature: targetType === "animal" && action.targetId === "V-003" ? 38.2 : targetType === "animal" ? 39.8 : targetType === "temperature" ? 38 : undefined,
            gateState: targetType === "gate" ? "open" : undefined,
            animalCount: targetType === "temperature" ? 12 : undefined,
            humidityLevel: targetType === "humidity" ? 18 : undefined,
            fireRiskLevel: targetType === "fire" ? "critical" : undefined,
            windSpeed: targetType === "fire" ? 35 : undefined,
            droneBattery: targetType === "drone" ? 23 : undefined,
          }
          
          // First move drone to position
          setTimeout(() => {
            droneMapRef.current?.sendDroneToCoordinates(action.coordinates!)
            if (action.targetId && isAnimal) {
              droneMapRef.current?.highlightAnimal(action.targetId)
            }
          }, 500)
          
          // Then activate camera mode with smooth transition
          setTimeout(() => {
            setInspectionMode({
              active: true,
              target: inspectionTarget,
            })
          }, 1500)
        }
        setTimeout(() => {
          setSystemStatus(prev => ({ ...prev, droneDeployed: null }))
        }, 15000)
        break

      case "close_gate":
        // Cerrar porton - now triggers map animation
        setSystemStatus(prev => ({
          ...prev,
          gatesClosed: [...prev.gatesClosed, action.zone || "Norte"],
        }))
        // Trigger gate closing animation on map
        setTimeout(() => {
          droneMapRef.current?.closeGate(action.zone || "gate-north")
        }, 100)
        // Reabrir despues de 60 segundos (simulacion)
        setTimeout(() => {
          setSystemStatus(prev => ({
            ...prev,
            gatesClosed: prev.gatesClosed.filter(g => g !== (action.zone || "Norte")),
          }))
        }, 60000)
        break

      case "return_drone":
      case "swap_drone":
        // Trigger drone swap animation on map (return to base and deploy new drone)
        setTimeout(() => {
          droneMapRef.current?.triggerDroneSwap()
        }, 100)
        break
    }
  }, [])

  // Clear target coordinates after navigation
  useEffect(() => {
    if (targetCoordinates && activeTab === "map") {
      const timer = setTimeout(() => {
        setTargetCoordinates(null)
        setHighlightedAnimalId(null)
      }, 3000)
      return () => clearTimeout(timer)
    }
  }, [targetCoordinates, activeTab])

  // Handle closing inspection mode with zoom-out effect
  const handleCloseInspection = useCallback(() => {
    // 1. Capture the target for the pending navigation
    const target = inspectionMode.target;
    
    // 2. Close the camera view
    setInspectionMode({ active: false, target: null });
    
    // 3. Queue the navigation to happen in the next render cycle
    if (target) {
      setPendingNavigation(target);
    } else {
      // If no target, just go to map
      setActiveTab("map");
    }
  }, [inspectionMode.target]);

  // Effect to handle the navigation after camera closes
  useEffect(() => {
    if (pendingNavigation) {
      // 1. Switch to map tab
      setActiveTab("map");
      
      // 2. Set coordinates and highlight
      setTargetCoordinates(pendingNavigation.coordinates);
      if (pendingNavigation.type === "animal") {
        setHighlightedAnimalId(pendingNavigation.id);
      }
      
      // 3. Center map with a delay to ensure mount
      const timer = setTimeout(() => {
        if (pendingNavigation.coordinates && droneMapRef.current) {
          droneMapRef.current.centerOnCoordinates(pendingNavigation.coordinates);
          if (pendingNavigation.type === "animal") {
            droneMapRef.current.highlightAnimal(pendingNavigation.id);
          }
        }
        // 4. Clear pending state
        setPendingNavigation(null);
      }, 1000);
      
      return () => clearTimeout(timer);
    }
  }, [pendingNavigation]);

  // Handle inspection camera actions (e.g., close gate from camera view)
  const handleInspectionAction = useCallback((action: string, targetId: string) => {
    if (action === "close_gate") {
      // Update system status
      setSystemStatus(prev => ({
        ...prev,
        gatesClosed: [...prev.gatesClosed, targetId],
      }))
      // Update the map gate visual
      droneMapRef.current?.closeGate(targetId)
      // Update the inspection target to show closed state
      setInspectionMode(prev => {
        if (prev.target && prev.target.id === targetId) {
          return {
            ...prev,
            target: { ...prev.target, gateState: "closed" }
          }
        }
        return prev
      })
    } else if (action === "irrigation") {
      setSystemStatus(prev => ({ ...prev, irrigationActive: true }))
      // Update the map to show irrigation zones
      droneMapRef.current?.activateIrrigation(targetId || "zone-sur")
    } else if (action === "swap_drone" || action === "return_drone") {
      droneMapRef.current?.triggerDroneSwap()
    } else if (action === "herd_animal" && targetId) {
      droneMapRef.current?.herdAnimal(targetId)
    } else if (action === "go_to_audit" && targetId) {
      // Close camera and navigate to Auditoría filtered by this animal
      setInspectionMode({ active: false, target: null })
      setAuditFilter(targetId)
      setActiveTab("alerts")
    }
  }, [])

  // Handle switching inspection target (e.g., view base)
  const handleSwitchInspectionTarget = useCallback((targetId: string) => {
    if (targetId === "base") {
      setInspectionMode({
        active: true,
        target: {
          id: "hangar-base",
          type: "base",
          name: "Base de Operaciones",
          coordinates: [-34.603, -58.390],
        }
      })
      droneMapRef.current?.sendDroneToCoordinates([-34.603, -58.390])
    }
  }, [])

  return (
    <div className="min-h-screen bg-background pb-20 lg:pb-0">
      {/* Inspection Camera View */}
      {inspectionMode.active && inspectionMode.target && (
        <InspectionCameraView
          target={inspectionMode.target}
          droneId="AgroEye-01"
          droneBattery={87}
          droneAltitude={120}
          onClose={handleCloseInspection}
          onExecuteAction={handleInspectionAction}
          onSwitchTarget={handleSwitchInspectionTarget}
          irrigationActive={systemStatus.irrigationActive}
        />
      )}

      {/* Floating Notifications */}
      <FloatingNotifications 
        onNavigateToMap={handleNavigateToMap}
        onNavigateToAlerts={handleNavigateToAlerts}
        onViewAnimalHistory={handleViewAnimalHistory}
        onSystemAction={handleSystemAction}
        simulationPaused={simulationPaused}
        onToggleSimulation={() => setSimulationPaused(prev => !prev)}
        gatesClosed={systemStatus.gatesClosed}
        irrigationActive={systemStatus.irrigationActive}
        livestockResolvedId={livestockResolvedId}
      />

      {/* Header */}
      <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-lg border-b border-border/50">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-emerald-100">
                <Satellite className="h-5 w-5 text-emerald-500" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-foreground">AgroEye Live AI</h1>
                <p className="text-[10px] text-muted-foreground">
                  Sistema de Monitoreo Inteligente
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {/* Status Indicators */}
              {systemStatus.emergencyMode && (
                <Badge className="text-[10px] bg-rose-500 text-white border-rose-600 animate-pulse">
                  <Flame className="h-3 w-3 mr-1" />
                  EMERGENCIA
                </Badge>
              )}
              {systemStatus.irrigationActive && !systemStatus.emergencyMode && (
                <Badge className="text-[10px] bg-sky-500 text-white border-sky-600">
                  <Droplets className="h-3 w-3 mr-1 animate-pulse" />
                  Riego Activo
                </Badge>
              )}
              {systemStatus.droneDeployed && (
                <Badge className="text-[10px] bg-emerald-500 text-white border-emerald-600">
                  <Satellite className="h-3 w-3 mr-1" />
                  Dron: {systemStatus.droneDeployed}
                </Badge>
              )}
              <Badge
                variant="outline"
                className="text-[10px] bg-emerald-100 text-emerald-600 border-emerald-200 hidden sm:flex"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5 animate-pulse" />
                EN VIVO
              </Badge>
              <button
                onClick={updateData}
                disabled={isUpdating}
                className="p-2 rounded-lg bg-secondary/50 hover:bg-secondary transition-colors"
              >
                <RefreshCw
                  className={`h-4 w-4 text-muted-foreground ${isUpdating ? "animate-spin" : ""}`}
                />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Desktop Sidebar Navigation */}
      <div className="hidden lg:fixed lg:left-0 lg:top-[65px] lg:bottom-0 lg:w-64 lg:flex lg:flex-col lg:border-r lg:border-border/50 lg:bg-card/30 lg:backdrop-blur-lg">
        <nav className="flex-1 p-4 space-y-1">
          {[
            { id: "dashboard" as Tab, label: "Panel Principal", icon: Activity },
            { id: "map" as Tab, label: "Mapa en Vivo", icon: Satellite },
            { id: "alerts" as Tab, label: "Auditoría de Alertas", icon: Flame, badge: newAlertsCount },
            { id: "livestock" as Tab, label: "Mi Ganado", icon: PawPrint },
            { id: "settings" as Tab, label: "Configuracion", icon: Thermometer },
          ].map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg transition-colors ${
                  activeTab === item.id
                    ? "bg-emerald-100 text-emerald-600"
                    : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className="h-4 w-4" />
                  <span className="text-sm font-medium">{item.label}</span>
                </div>
                {item.badge ? (
                  <Badge className="bg-rose-400 text-white text-[10px] px-1.5">
                    {item.badge}
                  </Badge>
                ) : null}
              </button>
            )
          })}
        </nav>
        <div className="p-4 border-t border-border/50">
          <p className="text-[10px] text-muted-foreground text-center" suppressHydrationWarning>
            Ultima actualizacion: {lastUpdate ? lastUpdate.toLocaleTimeString("es-ES") : "Cargando..."}
          </p>
        </div>
      </div>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-4 lg:ml-64 lg:max-w-[calc(100%-16rem)]">
        {activeTab === "dashboard" && (
          <div className="space-y-4">
            {/* Stats Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <StatsCard
                title="Temperatura"
                value={envData.temperature}
                unit="°C"
                icon={Thermometer}
                status={getTempStatus(envData.temperature)}
                trend={envData.temperature > 35 ? "up" : "stable"}
                trendValue={envData.temperature > 35 ? "+2°C/h" : "estable"}
              />
              <StatsCard
                title="Humedad"
                value={envData.humidity}
                unit="%"
                icon={Droplets}
                status={getHumidityStatus(envData.humidity)}
                trend={envData.humidity < 30 ? "down" : "stable"}
                trendValue={envData.humidity < 30 ? "-3%/h" : "estable"}
              />
              <StatsCard
                title="Ganado"
                value={envData.livestockCount}
                unit="cabezas"
                icon={Activity}
                status="normal"
              />
              <StatsCard
                title="Riesgo Incendio"
                value={envData.fireRisk}
                icon={Flame}
                status={getFireRiskStatus(envData.fireRisk)}
              />
            </div>

            {/* Map and Alerts Row */}
            <div className="grid lg:grid-cols-2 gap-4">
              <DroneMap 
                ref={droneMapRef}
                onViewHistory={handleViewAnimalHistory}
                targetCoordinates={targetCoordinates}
                highlightedAnimalId={highlightedAnimalId}
                irrigationActive={systemStatus.irrigationActive}
                irrigationZone={systemStatus.irrigationZone}
                gatesClosed={systemStatus.gatesClosed}
                isPreview={true}
                onExpand={() => setActiveTab("map")}
              />
              <div className="flex flex-col gap-4">
                <div className="flex-1 bg-card/40 backdrop-blur-md border border-border/50 rounded-xl p-6 flex flex-col justify-center items-center text-center gap-4 group transition-all hover:bg-card/60">
                  <div className="relative">
                    <div className="p-5 rounded-2xl bg-rose-100 text-rose-500 transition-transform group-hover:scale-110 duration-300">
                      <Flame className="h-10 w-10" />
                    </div>
                    {newAlertsCount > 0 && (
                      <span className="absolute -top-1 -right-1 w-6 h-6 bg-rose-500 text-white text-xs font-bold rounded-full flex items-center justify-center border-2 border-background animate-bounce">
                        {newAlertsCount}
                      </span>
                    )}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-foreground">Gestión de Alertas</h3>
                    <p className="text-sm text-muted-foreground mt-1 max-w-[240px]">
                      {newAlertsCount > 0 
                        ? `Hay ${newAlertsCount} alertas activas que requieren revisión en el panel de administración.`
                        : "No hay alertas críticas en este momento. Puede revisar el historial completo."}
                    </p>
                  </div>
                  <button 
                    onClick={() => setActiveTab("alerts")}
                    className="w-full mt-2 py-3 px-6 bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-xl transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 active:scale-[0.98]"
                  >
                    <Activity className="h-4 w-4" />
                    Ir al Centro de Alertas
                  </button>
                </div>
                
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-secondary/20 border border-border/30 rounded-xl p-4 flex flex-col gap-1">
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">Estado</span>
                    <span className="text-sm font-semibold flex items-center gap-1.5 text-emerald-500">
                      <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      Sistema Activo
                    </span>
                  </div>
                  <div className="bg-secondary/20 border border-border/30 rounded-xl p-4 flex flex-col gap-1">
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">Respuesta</span>
                    <span className="text-sm font-semibold text-foreground">Inmediata</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Charts Row */}
            <div className="grid lg:grid-cols-2 gap-4">
              <EnvironmentChart />
              <div className="grid gap-4">
                <LivestockChart />
                <SystemStatus />
              </div>
            </div>
          </div>
        )}

        {activeTab === "map" && (
          <div className="h-[calc(100vh-180px)] lg:h-[calc(100vh-100px)]">
            <DroneMap 
              ref={droneMapRef}
              onViewHistory={handleViewAnimalHistory}
              targetCoordinates={targetCoordinates}
              highlightedAnimalId={highlightedAnimalId}
              irrigationActive={globalSettings.smartIrrigation}
              irrigationZone={systemStatus.irrigationZone}
              gatesClosed={systemStatus.gatesClosed}
              flightAltitude={globalSettings.flightAltitude}
              tempThreshold={globalSettings.tempThreshold}
              simulationPaused={simulationPaused}
            />
          </div>
        )}

        {activeTab === "alerts" && (
          <HistoryView 
            filterAnimalId={auditFilter || historyFilter}
            onClearFilter={() => {
              setAuditFilter(null)
              setHistoryFilter(null)
            }}
            onResolveAlert={(animalId) => {
              setLivestockResolvedId(animalId)
              // Reset after a delay so it can be triggered again if needed
              setTimeout(() => setLivestockResolvedId(null), 1000)
            }}
          />
        )}

        {activeTab === "livestock" && (
          <LivestockManagement
            onLocateAnimal={(coords, animalId) => {
              handleNavigateToMap(coords, animalId)
            }}
            onViewHistory={handleViewAnimalHistory}
          />
        )}

        {activeTab === "settings" && (
          <SettingsView 
            simulationPaused={simulationPaused}
            onToggleSimulation={() => setSimulationPaused(prev => !prev)}
            onResetSimulation={() => window.location.reload()}
            settings={globalSettings}
            onUpdateSettings={(newSettings) => setGlobalSettings(prev => ({ ...prev, ...newSettings }))}
          />
        )}
      </main>

      {/* Mobile Navigation */}
      <MobileNav
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab)
          if (tab === "history") setHistoryFilter(null)
        }}
        alertCount={newAlertsCount}
      />
    </div>
  )
}

function getAlertTitle(type: AlertType): string {
  const titles: Record<AlertType, string> = {
    fire: "Alerta de condiciones de fuego",
    temperature: "Variación de temperatura detectada",
    humidity: "Nivel de humedad anormal",
    animal: "Movimiento de ganado detectado",
    general: "Alerta del sistema",
  }
  return titles[type]
}

function getAlertDescription(type: AlertType): string {
  const descriptions: Record<AlertType, string> = {
    fire: "Se detectaron condiciones propicias para incendio en el área monitoreada.",
    temperature: "Cambio significativo de temperatura en la zona de pastoreo.",
    humidity: "Niveles de humedad fuera del rango óptimo detectados.",
    animal: "Desplazamiento de ganado hacia área no designada.",
    general: "El sistema detectó una anomalía que requiere atención.",
  }
  return descriptions[type]
}
