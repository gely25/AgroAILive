"use client"

import { useState, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import {
  Search,
  MapPin,
  History,
  Thermometer,
  Activity,
  Calendar,
  Weight,
  Syringe,
  ChevronRight,
  X,
  Eye,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Filter,
} from "lucide-react"

interface AnimalRecord {
  id: string
  type: "cow" | "sheep"
  name: string
  age: string
  weight: string
  lastVaccine: string
  nextVaccine: string
  zone: string
  coordinates: [number, number]
  temperature: number
  tempTrend: "up" | "down" | "stable"
  tempDiff: number
  healthScore: number
  status: "healthy" | "attention" | "critical"
  lastMovement: string
  dailyDistance: string
  alerts: number
}

const livestockData: AnimalRecord[] = [
  {
    id: "V-001",
    type: "cow",
    name: "Luna",
    age: "4 anios",
    weight: "485 kg",
    lastVaccine: "15 Mar 2026",
    nextVaccine: "15 Sep 2026",
    zone: "Pastizal Norte",
    coordinates: [-34.595, -58.380],
    temperature: 38.4,
    tempTrend: "stable",
    tempDiff: 0.1,
    healthScore: 92,
    status: "healthy",
    lastMovement: "Hace 12 min",
    dailyDistance: "2.3 km",
    alerts: 0,
  },
  {
    id: "V-002",
    type: "cow",
    name: "Estrella",
    age: "3 anios",
    weight: "420 kg",
    lastVaccine: "20 Feb 2026",
    nextVaccine: "20 Ago 2026",
    zone: "Pastizal Norte",
    coordinates: [-34.598, -58.385],
    temperature: 39.2,
    tempTrend: "up",
    tempDiff: 1.1,
    healthScore: 78,
    status: "attention",
    lastMovement: "Hace 25 min",
    dailyDistance: "1.8 km",
    alerts: 1,
  },
  {
    id: "V-003",
    type: "cow",
    name: "Mancha",
    age: "5 anios",
    weight: "510 kg",
    lastVaccine: "10 Ene 2026",
    nextVaccine: "10 Jul 2026",
    zone: "Zona Central",
    coordinates: [-34.600, -58.378],
    temperature: 38.6,
    tempTrend: "stable",
    tempDiff: 0.2,
    healthScore: 88,
    status: "healthy",
    lastMovement: "Hace 8 min",
    dailyDistance: "2.7 km",
    alerts: 0,
  },
  {
    id: "V-004",
    type: "cow",
    name: "Nube",
    age: "2 anios",
    weight: "380 kg",
    lastVaccine: "05 Abr 2026",
    nextVaccine: "05 Oct 2026",
    zone: "Pastizal Sur",
    coordinates: [-34.608, -58.382],
    temperature: 38.3,
    tempTrend: "down",
    tempDiff: -0.3,
    healthScore: 95,
    status: "healthy",
    lastMovement: "Hace 5 min",
    dailyDistance: "3.1 km",
    alerts: 0,
  },
  {
    id: "V-005",
    type: "cow",
    name: "Tormenta",
    age: "6 anios",
    weight: "530 kg",
    lastVaccine: "12 Dic 2025",
    nextVaccine: "12 Jun 2026",
    zone: "Zona Oeste",
    coordinates: [-34.605, -58.392],
    temperature: 39.8,
    tempTrend: "up",
    tempDiff: 1.6,
    healthScore: 62,
    status: "critical",
    lastMovement: "Hace 47 min",
    dailyDistance: "0.4 km",
    alerts: 3,
  },
  {
    id: "V-006",
    type: "cow",
    name: "Flor",
    age: "3 anios",
    weight: "445 kg",
    lastVaccine: "28 Mar 2026",
    nextVaccine: "28 Sep 2026",
    zone: "Pastizal Norte",
    coordinates: [-34.596, -58.376],
    temperature: 38.5,
    tempTrend: "stable",
    tempDiff: 0.0,
    healthScore: 90,
    status: "healthy",
    lastMovement: "Hace 15 min",
    dailyDistance: "2.0 km",
    alerts: 0,
  },
  {
    id: "O-001",
    type: "sheep",
    name: "Copo",
    age: "2 anios",
    weight: "65 kg",
    lastVaccine: "01 Abr 2026",
    nextVaccine: "01 Oct 2026",
    zone: "Colina Este",
    coordinates: [-34.597, -58.365],
    temperature: 39.0,
    tempTrend: "stable",
    tempDiff: 0.1,
    healthScore: 94,
    status: "healthy",
    lastMovement: "Hace 3 min",
    dailyDistance: "1.5 km",
    alerts: 0,
  },
  {
    id: "O-002",
    type: "sheep",
    name: "Algondon",
    age: "1 anio",
    weight: "52 kg",
    lastVaccine: "15 Mar 2026",
    nextVaccine: "15 Sep 2026",
    zone: "Colina Este",
    coordinates: [-34.599, -58.368],
    temperature: 39.1,
    tempTrend: "stable",
    tempDiff: 0.0,
    healthScore: 96,
    status: "healthy",
    lastMovement: "Hace 7 min",
    dailyDistance: "1.2 km",
    alerts: 0,
  },
]

interface LivestockManagementProps {
  onLocateAnimal?: (coordinates: [number, number], animalId: string) => void
  onViewHistory?: (animalId: string) => void
}

// Extraer zonas unicas de los datos
const availableZones = Array.from(new Set(livestockData.map(a => a.zone))).sort()

export function LivestockManagement({ onLocateAnimal, onViewHistory }: LivestockManagementProps) {
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedAnimal, setSelectedAnimal] = useState<AnimalRecord | null>(null)
  const [statusFilter, setStatusFilter] = useState<"all" | "healthy" | "attention" | "critical">("all")
  const [zoneFilter, setZoneFilter] = useState<string>("all")

  const filteredAnimals = useMemo(() => {
    return livestockData.filter((animal) => {
      const matchesSearch = 
        animal.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        animal.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        animal.zone.toLowerCase().includes(searchQuery.toLowerCase())
      
      const matchesStatus = statusFilter === "all" || animal.status === statusFilter
      const matchesZone = zoneFilter === "all" || animal.zone === zoneFilter
      
      return matchesSearch && matchesStatus && matchesZone
    })
  }, [searchQuery, statusFilter, zoneFilter])

  const stats = useMemo(() => ({
    total: livestockData.length,
    healthy: livestockData.filter(a => a.status === "healthy").length,
    attention: livestockData.filter(a => a.status === "attention").length,
    critical: livestockData.filter(a => a.status === "critical").length,
  }), [])

  const statusColors = {
    healthy: "bg-emerald-100 text-emerald-700 border-emerald-200",
    attention: "bg-amber-100 text-amber-700 border-amber-200",
    critical: "bg-rose-100 text-rose-700 border-rose-200",
  }

  const statusIcons = {
    healthy: CheckCircle2,
    attention: AlertTriangle,
    critical: AlertTriangle,
  }

  return (
    <div className="space-y-4">
      {/* Header con Stats */}
      <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Activity className="h-4 w-4 text-emerald-500" />
            Mi Ganado
          </CardTitle>
        </CardHeader>
        <CardContent className="pb-4">
          <div className="grid grid-cols-4 gap-2 mb-4">
            <button
              onClick={() => setStatusFilter("all")}
              className={cn(
                "p-2 rounded-lg text-center transition-all",
                statusFilter === "all" 
                  ? "bg-emerald-100 ring-2 ring-emerald-500" 
                  : "bg-secondary/50 hover:bg-secondary"
              )}
            >
              <p className="text-lg font-bold text-foreground">{stats.total}</p>
              <p className="text-[10px] text-muted-foreground">Total</p>
            </button>
            <button
              onClick={() => setStatusFilter("healthy")}
              className={cn(
                "p-2 rounded-lg text-center transition-all",
                statusFilter === "healthy" 
                  ? "bg-emerald-100 ring-2 ring-emerald-500" 
                  : "bg-secondary/50 hover:bg-secondary"
              )}
            >
              <p className="text-lg font-bold text-emerald-600">{stats.healthy}</p>
              <p className="text-[10px] text-muted-foreground">Sanos</p>
            </button>
            <button
              onClick={() => setStatusFilter("attention")}
              className={cn(
                "p-2 rounded-lg text-center transition-all",
                statusFilter === "attention" 
                  ? "bg-amber-100 ring-2 ring-amber-500" 
                  : "bg-secondary/50 hover:bg-secondary"
              )}
            >
              <p className="text-lg font-bold text-amber-600">{stats.attention}</p>
              <p className="text-[10px] text-muted-foreground">Atencion</p>
            </button>
            <button
              onClick={() => setStatusFilter("critical")}
              className={cn(
                "p-2 rounded-lg text-center transition-all",
                statusFilter === "critical" 
                  ? "bg-rose-100 ring-2 ring-rose-500" 
                  : "bg-secondary/50 hover:bg-secondary"
              )}
            >
              <p className="text-lg font-bold text-rose-600">{stats.critical}</p>
              <p className="text-[10px] text-muted-foreground">Critico</p>
            </button>
          </div>

          {/* Filtros */}
          <div className="flex gap-2">
            {/* Buscador */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por ID o nombre..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 bg-secondary/30 border-border/50"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                >
                  <X className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                </button>
              )}
            </div>

            {/* Selector de Zona */}
            <div className="relative min-w-[140px]">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <select
                value={zoneFilter}
                onChange={(e) => setZoneFilter(e.target.value)}
                className={cn(
                  "w-full h-9 pl-9 pr-3 rounded-md text-sm",
                  "bg-secondary/30 border border-border/50",
                  "focus:outline-none focus:ring-2 focus:ring-emerald-500",
                  "appearance-none cursor-pointer",
                  zoneFilter !== "all" && "bg-emerald-50 border-emerald-200 text-emerald-700"
                )}
              >
                <option value="all">Todas las zonas</option>
                {availableZones.map((zone) => (
                  <option key={zone} value={zone}>
                    {zone}
                  </option>
                ))}
              </select>
              <ChevronRight className="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground rotate-90 pointer-events-none" />
            </div>
          </div>

          {/* Filtros activos */}
          {(zoneFilter !== "all" || statusFilter !== "all") && (
            <div className="flex items-center gap-2 mt-3 flex-wrap">
              <span className="text-xs text-muted-foreground">Filtros:</span>
              {zoneFilter !== "all" && (
                <Badge 
                  variant="outline" 
                  className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs cursor-pointer hover:bg-emerald-100"
                  onClick={() => setZoneFilter("all")}
                >
                  <MapPin className="h-3 w-3 mr-1" />
                  {zoneFilter}
                  <X className="h-3 w-3 ml-1" />
                </Badge>
              )}
              {statusFilter !== "all" && (
                <Badge 
                  variant="outline" 
                  className={cn(
                    "text-xs cursor-pointer",
                    statusFilter === "healthy" && "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100",
                    statusFilter === "attention" && "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100",
                    statusFilter === "critical" && "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                  )}
                  onClick={() => setStatusFilter("all")}
                >
                  {statusFilter === "healthy" ? "Sanos" : statusFilter === "attention" ? "Atencion" : "Criticos"}
                  <X className="h-3 w-3 ml-1" />
                </Badge>
              )}
              <button
                onClick={() => {
                  setZoneFilter("all")
                  setStatusFilter("all")
                  setSearchQuery("")
                }}
                className="text-xs text-muted-foreground hover:text-foreground underline"
              >
                Limpiar todo
              </button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Lista de Animales */}
      <div className="space-y-2">
        {filteredAnimals.map((animal) => {
          const StatusIcon = statusIcons[animal.status]
          return (
            <Card
              key={animal.id}
              className={cn(
                "border-border/50 bg-card/30 backdrop-blur-sm cursor-pointer transition-all hover:bg-card/50",
                selectedAnimal?.id === animal.id && "ring-2 ring-emerald-500"
              )}
              onClick={() => setSelectedAnimal(selectedAnimal?.id === animal.id ? null : animal)}
            >
              <CardContent className="p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {/* Icono Animal */}
                    <div className={cn(
                      "w-10 h-10 rounded-full flex items-center justify-center",
                      animal.status === "healthy" && "bg-emerald-100",
                      animal.status === "attention" && "bg-amber-100",
                      animal.status === "critical" && "bg-rose-100 animate-pulse"
                    )}>
                      {animal.type === "cow" ? (
                        <svg viewBox="0 0 24 24" className="w-6 h-6">
                          <ellipse cx="12" cy="14" rx="7" ry="5" fill="#8B4513"/>
                          <circle cx="17" cy="10" r="3.5" fill="#8B4513"/>
                          <ellipse cx="19" cy="12" rx="1.5" ry="1.2" fill="#FFB6C1"/>
                          <circle cx="16" cy="9.5" r="0.7" fill="#1a1a1a"/>
                          <path d="M14 7 Q12 4 13 2" stroke="#F5DEB3" strokeWidth="1.2" fill="none"/>
                          <path d="M19 7 Q21 4 20 2" stroke="#F5DEB3" strokeWidth="1.2" fill="none"/>
                        </svg>
                      ) : (
                        <svg viewBox="0 0 24 24" className="w-6 h-6">
                          <circle cx="10" cy="14" r="3" fill="#F5F5DC"/>
                          <circle cx="13" cy="12" r="3" fill="#FFFAF0"/>
                          <circle cx="8" cy="12" r="2.5" fill="#F5F5DC"/>
                          <ellipse cx="17" cy="12" rx="3" ry="4" fill="#2F2F2F"/>
                          <circle cx="16" cy="11" r="0.6" fill="#1a1a1a"/>
                        </svg>
                      )}
                    </div>

                    {/* Info Principal */}
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sm">{animal.id}</span>
                        <span className="text-sm text-muted-foreground">- {animal.name}</span>
                        {animal.alerts > 0 && (
                          <Badge className="bg-rose-400 text-white text-[9px] px-1">
                            {animal.alerts}
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <MapPin className="h-3 w-3" />
                        <span>{animal.zone}</span>
                        <span className="text-muted-foreground/50">|</span>
                        <Clock className="h-3 w-3" />
                        <span>{animal.lastMovement}</span>
                      </div>
                    </div>
                  </div>

                  {/* Estado y Temperatura */}
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="flex items-center gap-1 justify-end">
                        <Thermometer className="h-3 w-3 text-muted-foreground" />
                        <span className={cn(
                          "text-sm font-mono font-medium",
                          animal.temperature > 39.5 ? "text-rose-500" : 
                          animal.temperature > 39 ? "text-amber-500" : "text-foreground"
                        )}>
                          {animal.temperature}C
                        </span>
                        {animal.tempTrend === "up" && (
                          <span className="text-[10px] text-rose-500">+{animal.tempDiff}</span>
                        )}
                        {animal.tempTrend === "down" && (
                          <span className="text-[10px] text-emerald-500">{animal.tempDiff}</span>
                        )}
                      </div>
                      <Badge variant="outline" className={cn("text-[9px]", statusColors[animal.status])}>
                        <StatusIcon className="h-2.5 w-2.5 mr-1" />
                        {animal.status === "healthy" ? "Sano" : animal.status === "attention" ? "Atencion" : "Critico"}
                      </Badge>
                    </div>
                    <ChevronRight className={cn(
                      "h-4 w-4 text-muted-foreground transition-transform",
                      selectedAnimal?.id === animal.id && "rotate-90"
                    )} />
                  </div>
                </div>

                {/* Panel Expandido */}
                {selectedAnimal?.id === animal.id && (
                  <div className="mt-4 pt-4 border-t border-border/50 space-y-4">
                    {/* Ficha del Animal */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="bg-secondary/30 rounded-lg p-2">
                        <div className="flex items-center gap-1 text-muted-foreground mb-1">
                          <Calendar className="h-3 w-3" />
                          <span className="text-[10px]">Edad</span>
                        </div>
                        <p className="text-sm font-medium">{animal.age}</p>
                      </div>
                      <div className="bg-secondary/30 rounded-lg p-2">
                        <div className="flex items-center gap-1 text-muted-foreground mb-1">
                          <Weight className="h-3 w-3" />
                          <span className="text-[10px]">Peso</span>
                        </div>
                        <p className="text-sm font-medium">{animal.weight}</p>
                      </div>
                      <div className="bg-secondary/30 rounded-lg p-2">
                        <div className="flex items-center gap-1 text-muted-foreground mb-1">
                          <Syringe className="h-3 w-3" />
                          <span className="text-[10px]">Ult. Vacuna</span>
                        </div>
                        <p className="text-sm font-medium">{animal.lastVaccine}</p>
                      </div>
                      <div className="bg-secondary/30 rounded-lg p-2">
                        <div className="flex items-center gap-1 text-muted-foreground mb-1">
                          <Syringe className="h-3 w-3" />
                          <span className="text-[10px]">Prox. Vacuna</span>
                        </div>
                        <p className="text-sm font-medium">{animal.nextVaccine}</p>
                      </div>
                    </div>

                    {/* Metricas de Salud */}
                    <div className="bg-secondary/20 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs text-muted-foreground">Score de Salud</span>
                        <span className={cn(
                          "text-sm font-bold",
                          animal.healthScore >= 85 ? "text-emerald-600" :
                          animal.healthScore >= 70 ? "text-amber-600" : "text-rose-600"
                        )}>
                          {animal.healthScore}/100
                        </span>
                      </div>
                      <div className="w-full h-2 bg-secondary rounded-full overflow-hidden">
                        <div 
                          className={cn(
                            "h-full rounded-full transition-all",
                            animal.healthScore >= 85 ? "bg-emerald-400" :
                            animal.healthScore >= 70 ? "bg-amber-400" : "bg-rose-400"
                          )}
                          style={{ width: `${animal.healthScore}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between mt-2 text-[10px] text-muted-foreground">
                        <span>Distancia hoy: {animal.dailyDistance}</span>
                        <span>Coord: {animal.coordinates[0].toFixed(3)}, {animal.coordinates[1].toFixed(3)}</span>
                      </div>
                    </div>

                    {/* Botones de Accion */}
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white"
                        onClick={(e) => {
                          e.stopPropagation()
                          onLocateAnimal?.(animal.coordinates, animal.id)
                        }}
                      >
                        <MapPin className="h-3.5 w-3.5 mr-1.5" />
                        Localizar Ahora
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1 border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                        onClick={(e) => {
                          e.stopPropagation()
                          onViewHistory?.(animal.id)
                        }}
                      >
                        <History className="h-3.5 w-3.5 mr-1.5" />
                        Ver Historial
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-sky-200 text-sky-700 hover:bg-sky-50"
                        onClick={(e) => {
                          e.stopPropagation()
                          onLocateAnimal?.(animal.coordinates, animal.id)
                        }}
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )
        })}

        {filteredAnimals.length === 0 && (
          <Card className="border-border/50 bg-card/30">
            <CardContent className="p-8 text-center">
              <Search className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">No se encontraron animales</p>
              <p className="text-xs text-muted-foreground/70">Intenta con otro termino de busqueda</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
