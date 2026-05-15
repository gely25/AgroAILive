"use client"

import { useState, useEffect, useCallback } from "react"
import { 
  X, MapPin, ChevronRight, Flame, Thermometer, Droplets, AlertTriangle, 
  History, Navigation, Copy, Check, Home, RefreshCw, Battery, 
  Syringe, Eye, DoorClosed, Droplet, Plane, Shield, Zap, Pause, Play
} from "lucide-react"
import { cn } from "@/lib/utils"

export type NotificationType = "fire" | "temperature" | "humidity" | "animal" | "drone" | "perimeter"
export type NotificationPriority = "low" | "medium" | "high" | "critical"

export interface FloatingNotification {
  id: string
  type: NotificationType
  priority: NotificationPriority
  title: string
  message: string
  location?: string
  coordinates?: [number, number]
  animalId?: string
  zoneId?: string
  timestamp: Date
  scenarioStep?: number
}

// Tipos de acciones bidireccionales
export interface SystemAction {
  type: "sprinklers" | "emergency" | "vet" | "inspect" | "irrigation" | "close_gate" | "return_drone" | "swap_drone"
  targetId?: string
  zone?: string
  coordinates?: [number, number]
}

interface FloatingNotificationsProps {
  onNavigateToMap?: (coordinates?: [number, number], animalId?: string) => void
  onNavigateToAlerts?: () => void
  onViewAnimalHistory?: (animalId: string) => void
  onSystemAction?: (action: SystemAction) => void
  simulationPaused?: boolean
  onToggleSimulation?: () => void
  gatesClosed?: string[]
  irrigationActive?: boolean
  livestockResolvedId?: string | null
}

const notificationConfig: Record<NotificationType, { icon: typeof Flame; gradient: string; border: string }> = {
  fire: { 
    icon: Flame, 
    gradient: "from-rose-100 to-orange-50",
    border: "border-l-rose-400"
  },
  temperature: { 
    icon: Thermometer, 
    gradient: "from-amber-100 to-yellow-50",
    border: "border-l-amber-400"
  },
  humidity: { 
    icon: Droplets, 
    gradient: "from-sky-100 to-cyan-50",
    border: "border-l-sky-400"
  },
  animal: { 
    icon: AlertTriangle, 
    gradient: "from-violet-100 to-purple-50",
    border: "border-l-violet-400"
  },
  drone: { 
    icon: Plane, 
    gradient: "from-emerald-100 to-green-50",
    border: "border-l-emerald-400"
  },
  perimeter: { 
    icon: DoorClosed, 
    gradient: "from-orange-100 to-amber-50",
    border: "border-l-orange-400"
  },
}

const priorityStyles: Record<NotificationPriority, string> = {
  low: "",
  medium: "",
  high: "shadow-lg shadow-rose-200/50",
  critical: "shadow-xl shadow-rose-300/60 animate-pulse",
}

// ============================================================
// ESCENARIOS PREDEFINIDOS - Secuencia de 6 pasos para demo
// Incluye TODOS los tipos de alertas posibles
// ============================================================
const DEMO_SCENARIOS: Omit<FloatingNotification, "id" | "timestamp">[] = [
  // PASO 1: Vaca enferma con FIEBRE (V-005) — temperatura crítica, sin escape
  {
    type: "animal",
    priority: "critical",
    title: "⚠ Fiebre Detectada: V-005",
    message: "Temperatura corporal 39.8°C (+1.4°C sobre normal). Animal en reposo prolongado. Intervención veterinaria requerida.",
    location: "Pastizal Sur - Lote 2",
    coordinates: [-34.610, -58.385],
    animalId: "V-005",
    scenarioStep: 1,
  },
  // PASO 2: V-003 queriendo escapar por el Portón Norte — temperatura normal
  {
    type: "perimeter",
    priority: "high",
    title: "🚨 Animal Cruzando Perímetro",
    message: "V-003 detectada cruzando límite norte. Portón Norte abierto — riesgo de fuga inminente. Temp. normal 38.2°C.",
    location: "Perímetro Norte — Portón Norte",
    coordinates: [-34.5943, -58.3782],
    animalId: "V-003",
    scenarioStep: 2,
  },
  // PASO 3: Alerta de Incendio/Sequia
  {
    type: "fire",
    priority: "critical",
    title: "Riesgo de Incendio Detectado",
    message: "Indice de sequia critico en Zona Sur. Vegetacion seca + viento 35km/h.",
    location: "Zona Sur - Sector 4",
    coordinates: [-34.612, -58.375],
    zoneId: "zona-sur-4",
    scenarioStep: 3,
  },
  // PASO 4: Alerta de Estres Termico
  {
    type: "temperature",
    priority: "high",
    title: "Estres Termico - Lote 3",
    message: "Temperatura ambiente 38C. 12 animales agrupados bajo unico arbol.",
    location: "Lote 3 - Zona de Sombra",
    coordinates: [-34.605, -58.382],
    zoneId: "lote-3",
    scenarioStep: 4,
  },
  // PASO 5: Alerta de Humedad Critica
  {
    type: "humidity",
    priority: "medium",
    title: "Humedad Suelo Critica",
    message: "Sensor H-007: Humedad 18% (-12% bajo optimo). Riesgo para pastizal.",
    location: "Pastizal Este - Sector 2",
    coordinates: [-34.600, -58.370],
    zoneId: "pastizal-este-2",
    scenarioStep: 5,
  },
  // PASO 6: Alerta de Dron (Bateria Baja)
  {
    type: "drone",
    priority: "medium",
    title: "Dron: Bateria 23%",
    message: "AgroEye-01 requiere decision inmediata. Mision al 65% completada.",
    location: "Sector Norte - 2.3km de base",
    coordinates: [-34.595, -58.380],
    scenarioStep: 6,
  },
]

// Configuracion de acciones resolutivas por tipo
const RESOLVE_ACTIONS: Record<NotificationType, { action: SystemAction["type"]; label: string; icon: typeof Zap }> = {
  animal: { action: "vet", label: "Llamar Veterinario", icon: Syringe },
  perimeter: { action: "close_gate", label: "Cerrar Porton", icon: DoorClosed },
  drone: { action: "return_drone", label: "Retornar a Base", icon: Home },
  fire: { action: "sprinklers", label: "Activar Aspersores", icon: Droplet },
  temperature: { action: "irrigation", label: "Activar Riego", icon: Droplets },
  humidity: { action: "irrigation", label: "Riego Puntual", icon: Droplet },
}

export function FloatingNotifications({ 
  onNavigateToMap, 
  onNavigateToAlerts,
  onViewAnimalHistory,
  onSystemAction,
  simulationPaused = false,
  onToggleSimulation,
  gatesClosed = [],
  irrigationActive = false,
  livestockResolvedId = null
}: FloatingNotificationsProps) {
  const [notifications, setNotifications] = useState<FloatingNotification[]>([])
  const [isHovered, setIsHovered] = useState<string | null>(null)
  const [copiedCoord, setCopiedCoord] = useState<string | null>(null)
  const [executingAction, setExecutingAction] = useState<{ 
    id: string
    action: string
    step: "sending" | "executing" | "confirming"
    progress: number
    stepMessage: string
  } | null>(null)
  
  // Sistema de escenarios secuenciales
  const [currentScenarioStep, setCurrentScenarioStep] = useState(0)
  const [isWaitingForResolution, setIsWaitingForResolution] = useState(false)
  const [calmDelayActive, setCalmDelayActive] = useState(false)
  const [calmCountdown, setCalmCountdown] = useState(0)

  // Marcar notificacion como resuelta y activar delay de calma
  const markAsResolved = useCallback((notificationId: string) => {
    setNotifications(prev => prev.filter(n => n.id !== notificationId))
    setIsWaitingForResolution(false)
    
    // Activar delay de calma antes de la siguiente alerta
    if (currentScenarioStep < DEMO_SCENARIOS.length) {
      setCalmDelayActive(true)
    }
  }, [currentScenarioStep])

  // Escuchar cierres de portones externos para resolver alertas de perímetro
  useEffect(() => {
    if (gatesClosed.length > 0) {
      const perimeterAlert = notifications.find(n => n.type === "perimeter")
      if (perimeterAlert) {
        // Un portón se cerró externamente (ej: desde la cámara), resolver la alerta
        markAsResolved(perimeterAlert.id)
      }
    }
  }, [gatesClosed, notifications, markAsResolved])

  // Escuchar activación de riego para resolver alertas ambientales
  useEffect(() => {
    if (irrigationActive) {
      const envAlert = notifications.find(n => n.type === "temperature" || n.type === "humidity" || n.type === "fire")
      if (envAlert) {
        markAsResolved(envAlert.id)
      }
    }
  }, [irrigationActive, notifications, markAsResolved])

  // Escuchar resolución externa de ganado (desde Auditoría)
  useEffect(() => {
    if (livestockResolvedId) {
      const animalAlert = notifications.find(n => n.type === "animal" && n.animalId === livestockResolvedId)
      if (animalAlert) {
        markAsResolved(animalAlert.id)
      }
    }
  }, [livestockResolvedId, notifications, markAsResolved])


  // Lanzar primer escenario al montar
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!simulationPaused) {
        launchNextScenario()
      }
    }, 2000)
    return () => clearTimeout(timer)
  }, [])

  // Funcion para lanzar el siguiente escenario
  const launchNextScenario = useCallback(() => {
    if (currentScenarioStep >= DEMO_SCENARIOS.length) {
      return // Ya se completaron todos los escenarios
    }

    const template = DEMO_SCENARIOS[currentScenarioStep]
    const newNotification: FloatingNotification = {
      ...template,
      id: `scenario-${currentScenarioStep}-${Date.now()}`,
      timestamp: new Date(),
    }

    setNotifications([newNotification]) // Solo una notificacion a la vez
    setIsWaitingForResolution(true)
    setCurrentScenarioStep(prev => prev + 1)
  }, [currentScenarioStep])

  // Delay de calma entre escenarios (2 segundos)
  useEffect(() => {
    if (calmDelayActive && !simulationPaused) {
      setCalmCountdown(2)
      const interval = setInterval(() => {
        setCalmCountdown(prev => {
          if (prev <= 1) {
            clearInterval(interval)
            setCalmDelayActive(false)
            launchNextScenario()
            return 0
          }
          return prev - 1
        })
      }, 1000)
      return () => clearInterval(interval)
    }
  }, [calmDelayActive, simulationPaused, launchNextScenario])



  const handleNavigateToMap = useCallback((notification: FloatingNotification) => {
    if (onNavigateToMap) {
      onNavigateToMap(notification.coordinates, notification.animalId)
    }
  }, [onNavigateToMap])

  const handleViewHistory = useCallback((notification: FloatingNotification) => {
    if (notification.animalId && onViewAnimalHistory) {
      onViewAnimalHistory(notification.animalId)
    }
  }, [onViewAnimalHistory])

  const copyCoordinates = useCallback((notification: FloatingNotification) => {
    if (notification.coordinates) {
      const coordText = `${notification.coordinates[0].toFixed(4)}, ${notification.coordinates[1].toFixed(4)}`
      navigator.clipboard.writeText(coordText)
      setCopiedCoord(notification.id)
      setTimeout(() => setCopiedCoord(null), 2000)
    }
  }, [])

  // Ejecutar accion del sistema con animacion de progreso
  const executeAction = useCallback((
    notification: FloatingNotification, 
    actionType: SystemAction["type"], 
    actionLabel: string
  ) => {
    const actionId = `${notification.id}-${actionType}`
    
    // Iniciar animacion de ejecucion
    setExecutingAction({
      id: notification.id,
      action: actionLabel,
      step: "sending",
      progress: 0,
      stepMessage: "Enviando comando al sistema..."
    })

    // Simular progreso de 3 pasos
    setTimeout(() => {
      setExecutingAction(prev => prev ? {
        ...prev,
        step: "executing",
        progress: 33,
        stepMessage: actionType === "inspect" 
          ? "Posicionando dron..." 
          : actionType === "close_gate"
            ? "Activando motor del porton..."
            : actionType === "vet"
              ? "Notificando al veterinario..."
              : actionType === "return_drone"
                ? "Calculando ruta de retorno..."
                : "Procesando solicitud..."
      } : null)
    }, 800)

    setTimeout(() => {
      setExecutingAction(prev => prev ? {
        ...prev,
        step: "confirming",
        progress: 66,
        stepMessage: actionType === "inspect"
          ? "Iniciando transmision de camara..."
          : actionType === "close_gate"
            ? "Verificando cierre..."
            : actionType === "vet"
              ? "Confirmando disponibilidad..."
              : actionType === "return_drone"
                ? "Iniciando retorno..."
                : "Confirmando accion..."
      } : null)
    }, 1800)

    // Completado
    setTimeout(() => {
      // Notificar al sistema padre
      if (onSystemAction) {
        const action: SystemAction = {
          type: actionType,
          targetId: notification.animalId,
          zone: notification.zoneId || notification.location,
          coordinates: notification.coordinates,
        }
        onSystemAction(action)
      }

      setExecutingAction(null)

      // Si es una accion de resolucion (no inspect), marcar como resuelta
      if (actionType !== "inspect") {
        setTimeout(() => {
          markAsResolved(notification.id)
        }, 500)
      }
    }, 3000)
  }, [onSystemAction, markAsResolved])

  const dismissNotification = useCallback((id: string) => {
    markAsResolved(id)
  }, [markAsResolved])

  // Si hay delay de calma activo, mostrar indicador
  if (calmDelayActive && !simulationPaused) {
    return (
      <div className="fixed top-4 right-4 z-50">
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center">
              <Check className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-emerald-800">Alerta Resuelta</p>
              <p className="text-xs text-emerald-600">
                Siguiente escenario en {calmCountdown}s...
              </p>
            </div>
          </div>
          <div className="mt-3 h-1.5 bg-emerald-200 rounded-full overflow-hidden">
            <div 
              className="h-full bg-emerald-500 transition-all duration-1000"
              style={{ width: `${((5 - calmCountdown) / 5) * 100}%` }}
            />
          </div>
        </div>
      </div>
    )
  }

  // Si no hay notificaciones y no hay delay, mostrar estado completado o pausado
  if (notifications.length === 0 && !calmDelayActive) {
    if (simulationPaused) {
      return (
        <div className="fixed top-4 right-4 z-50">
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 shadow-lg">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center">
                <Pause className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-amber-800">Simulacion Pausada</p>
                <p className="text-xs text-amber-600">
                  Reanude desde Configuracion
                </p>
              </div>
            </div>
          </div>
        </div>
      )
    }

    if (currentScenarioStep >= DEMO_SCENARIOS.length) {
      return (
        <div className="fixed top-4 right-4 z-50">
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 shadow-lg">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center">
                <Shield className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-emerald-800">Demo Completada</p>
                <p className="text-xs text-emerald-600">
                  {DEMO_SCENARIOS.length}/{DEMO_SCENARIOS.length} escenarios resueltos exitosamente
                </p>
              </div>
            </div>
          </div>
        </div>
      )
    }

    return null
  }

  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-3 max-w-sm w-full">
      {/* Indicador de progreso de escenarios */}
      <div className="bg-white/90 backdrop-blur-sm rounded-lg px-3 py-2 shadow-sm border border-gray-200">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-medium text-gray-500 uppercase tracking-wide">
            Escenario {Math.min(currentScenarioStep, DEMO_SCENARIOS.length)}/{DEMO_SCENARIOS.length}
          </span>
          <div className="flex gap-1">
            {DEMO_SCENARIOS.map((_, idx) => (
              <div 
                key={idx}
                className={cn(
                  "w-2 h-2 rounded-full transition-colors",
                  idx < currentScenarioStep - 1 ? "bg-emerald-500" :
                  idx === currentScenarioStep - 1 ? "bg-amber-500 animate-pulse" :
                  "bg-gray-200"
                )}
              />
            ))}
          </div>
        </div>
      </div>

      {notifications.map((notification) => {
        const config = notificationConfig[notification.type]
        const Icon = config.icon
        const isExecuting = executingAction?.id === notification.id
        const resolveConfig = RESOLVE_ACTIONS[notification.type]
        const ResolveIcon = resolveConfig.icon

        return (
          <div
            key={notification.id}
            className={cn(
              "transform transition-all duration-500 ease-out",
              isHovered === notification.id ? "scale-[1.02]" : ""
            )}
            onMouseEnter={() => setIsHovered(notification.id)}
            onMouseLeave={() => setIsHovered(null)}
          >
            <div
              className={cn(
                "relative rounded-2xl overflow-hidden border-l-4 shadow-lg",
                "bg-gradient-to-br",
                config.gradient,
                config.border,
                priorityStyles[notification.priority]
              )}
            >
              {/* Header con titulo y dismiss */}
              <div className="p-4 pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className={cn(
                      "p-2 rounded-xl",
                      notification.type === "fire" && "bg-rose-200/60",
                      notification.type === "animal" && "bg-violet-200/60",
                      notification.type === "temperature" && "bg-amber-200/60",
                      notification.type === "perimeter" && "bg-orange-200/60",
                      notification.type === "humidity" && "bg-sky-200/60",
                      notification.type === "drone" && "bg-emerald-200/60",
                    )}>
                      <Icon className={cn(
                        "h-4 w-4",
                        notification.type === "fire" && "text-rose-600",
                        notification.type === "animal" && "text-violet-600",
                        notification.type === "temperature" && "text-amber-600",
                        notification.type === "perimeter" && "text-orange-600",
                        notification.type === "humidity" && "text-sky-600",
                        notification.type === "drone" && "text-emerald-600",
                      )} />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-gray-900">
                        {notification.title}
                      </h4>
                      {notification.location && (
                        <div className="flex items-center gap-1 mt-0.5">
                          <MapPin className="h-3 w-3 text-gray-400" />
                          <span className="text-[10px] text-gray-500">{notification.location}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => dismissNotification(notification.id)}
                    className="p-1.5 rounded-lg hover:bg-black/5 transition-colors"
                    title="Descartar"
                  >
                    <X className="h-4 w-4 text-gray-400" />
                  </button>
                </div>

                {/* Mensaje */}
                <p className="text-xs text-gray-600 mt-2 leading-relaxed">
                  {notification.message}
                </p>

                {/* Coordenadas copiables */}
                {notification.coordinates && (
                  <button
                    onClick={() => copyCoordinates(notification)}
                    className="flex items-center gap-1.5 mt-2 text-[10px] text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    {copiedCoord === notification.id ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-500" />
                        <span className="text-emerald-600">Copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span className="font-mono">
                          {notification.coordinates[0].toFixed(4)}, {notification.coordinates[1].toFixed(4)}
                        </span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Separador */}
              <div className="mx-4 border-t border-black/5" />

              {/* Botones de Accion Dual */}
              <div className="p-4 pt-3">
                {isExecuting ? (
                  /* Estado de ejecucion */
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-gray-700">
                        {executingAction.action}
                      </span>
                      <span className="text-[10px] text-gray-500">
                        {executingAction.step === "sending" && "1/3"}
                        {executingAction.step === "executing" && "2/3"}
                        {executingAction.step === "confirming" && "3/3"}
                      </span>
                    </div>
                    <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-violet-500 to-emerald-500 transition-all duration-500"
                        style={{ width: `${executingAction.progress + 33}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-gray-500">{executingAction.stepMessage}</p>
                  </div>
                ) : (
                  /* Botones Duales: Inspeccionar + Resolver */
                  <div className="flex gap-2">
                    {/* Boton Izquierdo: INSPECCIONAR (abre camara/HUD) */}
                    {notification.type !== "drone" && notification.coordinates && (
                      <button
                        onClick={() => executeAction(notification, "inspect", "Inspeccionar")}
                        className={cn(
                          "flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl",
                          "text-sm font-semibold text-white shadow-md transition-all",
                          "hover:shadow-lg hover:scale-[1.02] active:scale-[0.98]",
                          notification.type === "animal" && "bg-gradient-to-r from-violet-500 to-violet-600",
                          notification.type === "perimeter" && "bg-gradient-to-r from-orange-500 to-orange-600",
                          notification.type === "fire" && "bg-gradient-to-r from-rose-500 to-rose-600",
                          notification.type === "temperature" && "bg-gradient-to-r from-amber-500 to-amber-600",
                          notification.type === "humidity" && "bg-gradient-to-r from-sky-500 to-sky-600",
                        )}
                      >
                        <Eye className="h-4 w-4" />
                        Inspeccionar
                      </button>
                    )}

                    {/* Boton Derecho: RESOLVER (accion directa) - Oculto para perimeter, ambientales y animal (usa flujo de auditoría) */}
                    {notification.type !== "perimeter" && notification.type !== "temperature" && notification.type !== "humidity" && notification.type !== "fire" && notification.type !== "animal" && (
                      <button
                        onClick={() => executeAction(notification, resolveConfig.action, resolveConfig.label)}
                        className={cn(
                          "flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl",
                          "text-sm font-semibold shadow-md transition-all",
                          "hover:shadow-lg hover:scale-[1.02] active:scale-[0.98]",
                          notification.type === "drone" 
                            ? "bg-gradient-to-r from-emerald-500 to-emerald-600 text-white"
                            : "bg-white text-gray-700 border border-gray-200 hover:border-gray-300"
                        )}
                      >
                        <ResolveIcon className="h-4 w-4" />
                        <span className="hidden sm:inline">Resolver</span>
                        <span className="sm:hidden">OK</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Links secundarios */}
                <div className="flex items-center justify-center gap-4 mt-3 pt-2 border-t border-black/5">
                  {notification.coordinates && (
                    <button
                      onClick={() => handleNavigateToMap(notification)}
                      className="flex items-center gap-1 text-[10px] text-gray-500 hover:text-gray-700 transition-colors"
                    >
                      <MapPin className="h-3 w-3" />
                      Ver en Mapa
                    </button>
                  )}
                  {notification.animalId && (
                    <button
                      onClick={() => handleViewHistory(notification)}
                      className="flex items-center gap-1 text-[10px] text-gray-500 hover:text-gray-700 transition-colors"
                    >
                      <History className="h-3 w-3" />
                      Historial
                    </button>
                  )}
                </div>
              </div>

              {/* Timestamp */}
              <div className="px-4 pb-3 flex items-center justify-between">
                <span className="text-[10px] text-gray-400">
                  {notification.timestamp.toLocaleTimeString("es-ES", { 
                    hour: "2-digit", 
                    minute: "2-digit",
                    second: "2-digit"
                  })}
                </span>
                {notification.priority === "critical" && (
                  <span className="text-[10px] font-bold text-rose-600 uppercase tracking-wide animate-pulse">
                    Accion requerida
                  </span>
                )}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
