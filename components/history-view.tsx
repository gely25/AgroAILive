"use client"

import React, { useState, useEffect, useRef } from "react"
import { 
  Search, Calendar, ChevronDown, ChevronUp, Settings2, Zap, 
  ChevronLeft, ChevronRight, RefreshCw, Flame, Thermometer, 
  Droplets, Activity, AlertTriangle, CheckCircle2, X, MessageSquare,
  Cpu, MapPin, Radio, Plane, Syringe, Shield
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type SensorSource = 
  | { type: "biometric"; animalId: string; sensorId: string }
  | { type: "environmental"; zone: string; sensorId: string }
  | { type: "drone"; droneId: string }
  | null

interface HistoryRecord {
  id: string
  date: string
  time: string
  type: "temperature" | "humidity" | "fire" | "livestock"
  event: string
  value?: string
  severity: "info" | "warning" | "critical"
  animalId?: string
  animalHealthStatus?: "healthy" | "observation" | "sick"
  sensorSource?: SensorSource
  resolved?: boolean
  resolution?: string
  resolvedBy?: string
  resolvedAt?: string
}

interface HistoryViewProps {
  filterAnimalId?: string | null
  onClearFilter?: () => void
  onResolveAlert?: (animalId: string) => void
}

const initialHistoryData: HistoryRecord[] = [
  {
    id: "h1",
    date: "13 May 2026",
    time: "14:32",
    type: "temperature",
    event: "Temperatura ambiental critica",
    value: "42C",
    severity: "warning",
    sensorSource: { type: "environmental", zone: "Sector Norte - Pastizal", sensorId: "ENV-T-003" },
    resolved: true,
    resolution: "Temperatura normalizada tras activación de riego",
    resolvedBy: "Sistema Automático",
    resolvedAt: "15:00",
  },
  {
    id: "h1b",
    date: "13 May 2026",
    time: "13:50",
    type: "temperature",
    event: "Fiebre detectada en animal",
    value: "39.8C",
    severity: "critical",
    animalId: "V-002",
    sensorSource: { type: "biometric", animalId: "V-002", sensorId: "BIO-002" },
    resolved: true,
    resolution: "Antibiótico administrado - Animal estable",
    resolvedBy: "Dr. Martinez",
    resolvedAt: "14:30",
    animalHealthStatus: "sick",
  },
  {
    id: "h2",
    date: "13 May 2026",
    time: "12:15",
    type: "livestock",
    event: "Ganado reubicado a zona norte",
    value: "23 cabezas",
    severity: "info",
    animalId: "V-003",
    sensorSource: { type: "drone", droneId: "AgroEye-01" },
    resolved: true,
    resolution: "Reubicación completada exitosamente",
    resolvedBy: "Drone-Manager",
    resolvedAt: "12:45",
  },
  {
    id: "h3",
    date: "13 May 2026",
    time: "09:45",
    type: "humidity",
    event: "Humedad critica - riesgo de sequia",
    value: "18%",
    severity: "critical",
    sensorSource: { type: "environmental", zone: "Zona Este - Cultivo", sensorId: "ENV-H-001" },
    resolved: true,
    resolution: "Riego de emergencia activado",
    resolvedBy: "Sistema Automático",
    resolvedAt: "10:15",
  },
  {
    id: "h4",
    date: "12 May 2026",
    time: "18:20",
    type: "fire",
    event: "Alerta de incendio despejada",
    severity: "info",
    sensorSource: { type: "environmental", zone: "Limite Noreste", sensorId: "ENV-IR-002" },
    resolved: true,
    resolution: "Falsa alarma - sensor recalibrado",
    resolvedBy: "Operador Juan",
    resolvedAt: "18:45",
  },
  {
    id: "h5",
    date: "12 May 2026",
    time: "16:05",
    type: "fire",
    event: "Riesgo de incendio alto",
    severity: "critical",
    sensorSource: { type: "environmental", zone: "Zona Este - Sector 4", sensorId: "ENV-IR-001" },
    resolved: true,
    resolution: "Se activo sistema de riego preventivo en Zona Este",
    resolvedBy: "Sistema Automatico",
    resolvedAt: "16:15",
  },
  {
    id: "h6",
    date: "12 May 2026",
    time: "11:30",
    type: "livestock",
    event: "Animal inmovil detectado",
    severity: "warning",
    animalId: "V-005",
    sensorSource: { type: "biometric", animalId: "V-005", sensorId: "BIO-005" },
    resolved: true,
    resolution: "Animal inmovilizado detectado - Falsa alarma, descansando normal",
    resolvedBy: "Dr. Martinez",
    resolvedAt: "12:00",
    animalHealthStatus: "healthy",
  },
  {
    id: "h7",
    date: "13 May 2026",
    time: "20:31",
    type: "livestock",
    event: "Animal en observación — Requiere diagnóstico",
    severity: "warning",
    animalId: "V-005",
    sensorSource: { type: "biometric", animalId: "V-005", sensorId: "BIO-005" },
    resolved: false,
  },
]

const typeIcons: Record<string, any> = {
  temperature: Thermometer,
  humidity: Droplets,
  fire: Flame,
  livestock: Activity,
}

const biometricResolutionOptions = [
  { label: "Administrar medicamento en campo", status: "sick" },
  { label: "Aislar en corral médico", status: "sick" },
  { label: "Falsa alarma — Animal sano", status: "healthy" },
  { label: "Bajo observación continua", status: "observation" },
]

const environmentalResolutionOptions = [
  { label: "Se activó sistema de riego", status: null },
  { label: "Se evacuó ganado de la zona", status: null },
  { label: "Se verificó in situ — Sin problemas", status: null },
]

const droneResolutionOptions = [
  { label: "Dron retornado a base", status: null },
  { label: "Se cambió a dron de respaldo", status: null },
  { label: "Misión reprogramada", status: null },
]

const getResolutionOptions = (sensorSource: SensorSource) => {
  if (!sensorSource) return biometricResolutionOptions
  switch (sensorSource.type) {
    case "biometric": return biometricResolutionOptions
    case "environmental": return environmentalResolutionOptions
    case "drone": return droneResolutionOptions
    default: return biometricResolutionOptions
  }
}

export function HistoryView({ filterAnimalId, onClearFilter, onResolveAlert }: HistoryViewProps) {
  const [historyData, setHistoryData] = useState(initialHistoryData)
  const [expandedRecord, setExpandedRecord] = useState<string | null>(null)
  const [resolvingRecord, setResolvingRecord] = useState<string | null>(null)
  const [selectedResolution, setSelectedResolution] = useState("")
  const [customResolution, setCustomResolution] = useState("")
  const [lastResolvedId, setLastResolvedId] = useState<string | null>(null)
  const autoAdvanceRef = useRef<string | null>(null)

  // Filtros
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("Todos los Estados")
  const [categoryFilter, setCategoryFilter] = useState("Todas las Categorías")

  // Auto-highlight pending record when arriving with animal filter from camera
  useEffect(() => {
    if (filterAnimalId) {
      const pendingRecord = historyData.find(
        r => r.animalId === filterAnimalId && !r.resolved && (r.severity === "warning" || r.severity === "critical")
      )
      if (pendingRecord) {
        setExpandedRecord(pendingRecord.id)
        setResolvingRecord(pendingRecord.id)
        setStatusFilter("Todos los Estados")
      }
    } else if (autoAdvanceRef.current) {
      const targetId = autoAdvanceRef.current
      autoAdvanceRef.current = null
      setExpandedRecord(targetId)
      setResolvingRecord(targetId)
    } else {
      setExpandedRecord(null)
      setResolvingRecord(null)
    }
  }, [filterAnimalId])

  // AUTO-ADVANCE after resolve — uses fresh state, no closure staleness
  useEffect(() => {
    if (!lastResolvedId) return

    const nextPending = historyData.find(
      r => r.id !== lastResolvedId && !r.resolved && (r.severity === "warning" || r.severity === "critical")
    )

    if (nextPending) {
      if (filterAnimalId && nextPending.animalId !== filterAnimalId) {
        autoAdvanceRef.current = nextPending.id
        onClearFilter?.()
      } else {
        setExpandedRecord(nextPending.id)
        setResolvingRecord(nextPending.id)
      }
    } else if (filterAnimalId) {
      onClearFilter?.()
    }

    setLastResolvedId(null)
  }, [lastResolvedId, historyData])

  const handleResolve = (recordId: string, healthStatus?: string | null) => {
    const resolution = selectedResolution || customResolution
    if (!resolution) return

    const resolvedAt = new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })

    setHistoryData(prev => prev.map(record =>
      record.id === recordId
        ? {
            ...record,
            resolved: true,
            resolution,
            resolvedBy: "Operador",
            resolvedAt,
            ...(healthStatus ? { animalHealthStatus: healthStatus as "healthy" | "observation" | "sick" } : {})
          }
        : record
    ))

    setResolvingRecord(null)
    setExpandedRecord(null)
    setSelectedResolution("")
    setCustomResolution("")
    setLastResolvedId(recordId) // triggers auto-advance useEffect with fresh state

    // Notify parent if it was an animal-related alert to sync with simulation
    const record = historyData.find(r => r.id === recordId)
    if (record?.animalId && onResolveAlert) {
      onResolveAlert(record.animalId)
    }
  }

  const categoryMap: Record<string, string> = {
    "Incendio": "fire",
    "Temperatura": "temperature",
    "Humedad": "humidity",
    "Ganado": "livestock"
  }

  const filteredData = historyData.filter(record => {
    // 1. Animal Filter from Props
    if (filterAnimalId && record.animalId !== filterAnimalId) return false
    
    // 2. Text Search
    if (searchTerm && !record.event.toLowerCase().includes(searchTerm.toLowerCase()) && !record.id.toLowerCase().includes(searchTerm.toLowerCase())) return false

    // 3. Status Filter
    if (statusFilter === "Pendiente" && (record.resolved || record.severity === "info")) return false
    if (statusFilter === "Resuelta" && (!record.resolved && record.severity !== "info")) return false

    // 4. Category Filter
    if (categoryFilter !== "Todas las Categorías" && record.type !== categoryMap[categoryFilter]) return false

    return true
  })

  const pendingCount = historyData.filter(r => !r.resolved && (r.severity === "warning" || r.severity === "critical")).length

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground tracking-tight">
            Auditoría de Alertas y Eventos
          </h2>
          <p className="text-muted-foreground text-sm">
            Monitoreo y trazabilidad de eventos críticos en tiempo real.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {pendingCount > 0 && (
            <Badge className="bg-rose-500 hover:bg-rose-600 text-white border-none px-3 py-1.5 text-xs font-bold rounded-full shadow-lg shadow-rose-500/20 animate-pulse">
              {pendingCount} Pendientes
            </Badge>
          )}
          <Badge className="bg-secondary text-foreground border-none px-3 py-1.5 text-xs font-bold rounded-full shadow-sm">
            {historyData.length} Eventos Totales
          </Badge>
        </div>
      </div>

      {/* Animal Filter Banner */}
      {filterAnimalId && (
        <div className="flex items-center justify-between p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-emerald-600" />
            <span className="text-sm font-medium text-emerald-800">
              Filtrando historial de: {filterAnimalId}
            </span>
            <Badge className="bg-emerald-200 text-emerald-700 text-[10px]">
              {filteredData.length} eventos
            </Badge>
          </div>
          <button
            onClick={onClearFilter}
            className="text-xs text-emerald-600 hover:text-emerald-800 flex items-center gap-1 font-bold"
          >
            <X className="h-3 w-3" /> Quitar Filtro
          </button>
        </div>
      )}

      {/* Filters Bar */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 p-2 bg-card/30 backdrop-blur-sm border border-border/50 rounded-2xl">
        <div className="relative group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-emerald-500 transition-colors" />
          <input 
            type="text" 
            placeholder="Buscar por ID o Evento..." 
            className="w-full bg-background/50 border border-border/50 rounded-xl py-2.5 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 transition-all"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        
        <div className="relative">
          <select 
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full appearance-none bg-background/50 border border-border/50 rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 transition-all cursor-pointer"
          >
            <option>Todos los Estados</option>
            <option>Pendiente</option>
            <option>Resuelta</option>
          </select>
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        </div>

        <div className="relative">
          <select 
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full appearance-none bg-background/50 border border-border/50 rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 transition-all cursor-pointer"
          >
            <option>Todas las Categorías</option>
            <option>Incendio</option>
            <option>Temperatura</option>
            <option>Humedad</option>
            <option>Ganado</option>
          </select>
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        </div>

        <button className="flex items-center justify-center gap-2 w-full bg-background/50 border border-border/50 rounded-xl py-2.5 px-4 text-sm hover:bg-secondary/50 transition-all">
          <Calendar className="h-4 w-4 text-muted-foreground" />
          <span>Filtrar por Fecha</span>
        </button>
      </div>

      {/* Table */}
      <div className="overflow-hidden border border-border/50 rounded-2xl bg-card/20 backdrop-blur-md">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-secondary/30 text-[10px] uppercase tracking-widest font-bold text-muted-foreground">
              <th className="px-6 py-4">Fecha / Hora</th>
              <th className="px-6 py-4">Evento</th>
              <th className="px-6 py-4 text-center">Severidad</th>
              <th className="px-6 py-4 text-center">Estado</th>
              <th className="px-6 py-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {filteredData.length === 0 && (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-muted-foreground">
                  No se encontraron registros que coincidan con los filtros.
                </td>
              </tr>
            )}
            
            {filteredData.map((record) => {
              const Icon = typeIcons[record.type] || AlertTriangle
              const isPending = !record.resolved && (record.severity === "warning" || record.severity === "critical")
              const isExpanded = expandedRecord === record.id

              return (
                <React.Fragment key={record.id}>
                  <tr 
                    className={cn(
                      "group transition-colors cursor-pointer",
                      isExpanded ? "bg-emerald-500/5" : "hover:bg-emerald-500/5",
                      isPending && !isExpanded && "border-l-2 border-l-rose-500"
                    )}
                    onClick={() => {
                      if (isExpanded) {
                        setExpandedRecord(null)
                        setResolvingRecord(null)
                      } else {
                        setExpandedRecord(record.id)
                      }
                    }}
                  >
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-foreground">{record.time}</span>
                        <span className="text-[10px] text-muted-foreground">{record.date}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-start gap-4">
                        <div className={`p-2 rounded-xl bg-background border border-border/50 shadow-sm transition-transform group-hover:scale-110 ${
                          record.type === 'fire' ? 'text-rose-500' : 
                          record.type === 'temperature' ? 'text-amber-500' : 
                          record.type === 'humidity' ? 'text-sky-500' : 
                          'text-emerald-500'
                        }`}>
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm font-bold text-foreground flex items-center gap-2">
                            {record.event}
                            {record.value && (
                              <Badge className="bg-secondary/50 text-foreground border-border text-[9px] px-1.5 h-4 font-mono">
                                {record.value}
                              </Badge>
                            )}
                          </span>
                          <div className="flex items-center gap-2 mt-1">
                            {record.animalId && (
                              <span className="text-[10px] font-bold text-violet-500 bg-violet-50 px-1.5 py-0.5 rounded">
                                {record.animalId}
                              </span>
                            )}
                            {record.animalHealthStatus && (
                              <span className={cn(
                                "text-[10px] font-bold px-1.5 py-0.5 rounded border",
                                record.animalHealthStatus === "healthy" && "text-emerald-600 bg-emerald-50 border-emerald-200",
                                record.animalHealthStatus === "observation" && "text-amber-600 bg-amber-50 border-amber-200",
                                record.animalHealthStatus === "sick" && "text-rose-600 bg-rose-50 border-rose-200",
                              )}>
                                {record.animalHealthStatus === "healthy" && "SANA"}
                                {record.animalHealthStatus === "observation" && "EN OBSERVACIÓN"}
                                {record.animalHealthStatus === "sick" && "ENFERMA"}
                              </span>
                            )}
                            <span className="text-xs text-muted-foreground">
                              {record.sensorSource?.type === 'environmental' ? record.sensorSource.zone : 'Sistema General'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className={`inline-flex px-3 py-1 rounded-full text-[10px] font-bold border ${
                        record.severity === 'critical' 
                          ? 'bg-rose-500/10 text-rose-500 border-rose-500/20' 
                          : record.severity === 'warning'
                          ? 'bg-amber-500/10 text-amber-500 border-amber-500/20'
                          : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                      }`}>
                        {record.severity.toUpperCase()}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[10px] font-bold border ${
                        isPending 
                          ? 'bg-rose-500/10 text-rose-500 border-rose-500/20' 
                          : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                      }`}>
                        {!isPending && <CheckCircle2 className="h-3 w-3" />}
                        {isPending ? 'PENDIENTE' : 'RESUELTA'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {isPending && (
                          <Button 
                            size="sm" 
                            variant="default"
                            className="h-8 text-xs bg-rose-500 hover:bg-rose-600 text-white shadow-md shadow-rose-500/20"
                            onClick={(e) => {
                              e.stopPropagation()
                              setExpandedRecord(record.id)
                              setResolvingRecord(record.id)
                            }}
                          >
                            <Settings2 className="h-3 w-3 mr-1" />
                            Resolver
                          </Button>
                        )}
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground">
                          {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        </Button>
                      </div>
                    </td>
                  </tr>

                  {/* Fila Expandida de Detalles y Resolucion */}
                  {isExpanded && (
                    <tr className="bg-card/40 border-b border-border/50">
                      <td colSpan={5} className="px-6 py-4">
                        <div className="p-4 rounded-xl bg-background/50 border border-border/50 space-y-4">
                          
                          {/* Historial de Resolucion */}
                          {record.resolved && record.resolution && (
                            <div className="flex items-start gap-3 p-3 bg-emerald-500/10 rounded-lg border border-emerald-500/20">
                              <CheckCircle2 className="h-5 w-5 text-emerald-500 mt-0.5" />
                              <div>
                                <p className="text-sm font-medium text-emerald-700">{record.resolution}</p>
                                <p className="text-xs text-emerald-600 mt-1">
                                  Resuelto por: <span className="font-bold">{record.resolvedBy}</span> a las {record.resolvedAt}
                                </p>
                              </div>
                            </div>
                          )}

                          {/* Formulario de Resolucion */}
                          {resolvingRecord === record.id && !record.resolved && (
                            <div className="space-y-4" onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                                <MessageSquare className="h-4 w-4 text-emerald-500" />
                                Registrar Acción Tomada
                              </div>
                              
                              <div className="flex flex-wrap gap-2">
                                {getResolutionOptions(record.sensorSource || null).map((option) => (
                                  <button
                                    key={option.label}
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      setSelectedResolution(option.label)
                                    }}
                                    className={cn(
                                      "px-3 py-1.5 text-xs font-medium rounded-full transition-all border",
                                      selectedResolution === option.label
                                        ? "bg-emerald-500 text-white border-emerald-500 shadow-md shadow-emerald-500/20"
                                        : "bg-background text-foreground hover:bg-secondary border-border"
                                    )}
                                  >
                                    {option.label}
                                  </button>
                                ))}
                              </div>

                              <div className="flex gap-2">
                                <input
                                  type="text"
                                  placeholder="O escribe una acción personalizada..."
                                  value={customResolution}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={(e) => {
                                    e.stopPropagation()
                                    setCustomResolution(e.target.value)
                                    setSelectedResolution("")
                                  }}
                                  className="flex-1 bg-background border border-border rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/50 transition-all"
                                />
                                <Button 
                                  className="bg-emerald-500 hover:bg-emerald-600 text-white shadow-md shadow-emerald-500/20"
                                  disabled={!selectedResolution && !customResolution}
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    const options = getResolutionOptions(record.sensorSource || null)
                                    const matched = options.find(o => o.label === selectedResolution)
                                    handleResolve(record.id, matched?.status)
                                  }}
                                >
                                  Guardar Registro
                                </Button>
                              </div>
                            </div>
                          )}

                          {/* Detalles Técnicos */}
                          {!resolvingRecord && !record.resolved && (
                            <div className="text-sm text-muted-foreground flex items-center gap-2">
                              <Zap className="h-4 w-4 text-amber-500" />
                              Esta alerta requiere intervención. Haz clic en "Resolver" para registrar una acción.
                            </div>
                          )}

                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Footer Paginacion */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-2">
        <p className="text-xs text-muted-foreground font-medium">
          Mostrando {filteredData.length} registros
        </p>
        <div className="flex items-center gap-1">
          <button className="p-2 rounded-lg hover:bg-secondary transition-colors text-muted-foreground" disabled>
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button className="w-8 h-8 flex items-center justify-center rounded-lg bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-500/20">
            1
          </button>
          <button className="p-2 rounded-lg hover:bg-secondary transition-colors text-muted-foreground" disabled>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
