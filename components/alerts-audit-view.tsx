"use client"

import { useState } from "react"
import { 
  Search, 
  Calendar, 
  ChevronDown, 
  Settings2, 
  Zap, 
  ChevronLeft, 
  ChevronRight,
  RefreshCw,
  Flame,
  Thermometer,
  Droplets,
  Activity,
  AlertTriangle
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { type AlertType, type AlertSeverity } from "@/components/alert-card"

interface Alert {
  id: string
  type: AlertType
  severity: AlertSeverity
  title: string
  description: string
  timestamp: string
  date: string
  status: "PENDIENTE" | "ATENDIDA"
}

interface AlertsAuditViewProps {
  alerts: any[]
  onAction?: (action: string, alertId: string) => void
}

const alertIcons: Record<AlertType, any> = {
  fire: Flame,
  temperature: Thermometer,
  humidity: Droplets,
  animal: Activity,
  general: AlertTriangle,
}

export function AlertsAuditView({ alerts: initialAlerts }: AlertsAuditViewProps) {
  const [searchTerm, setSearchTerm] = useState("")

  // Map incoming alerts to our extended format if needed
  const displayAlerts: Alert[] = initialAlerts.map(a => ({
    ...a,
    date: "2025-05-13", // Static for demo as in the image
    status: a.isNew ? "PENDIENTE" : "ATENDIDA"
  }))

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground tracking-tight">
            Registro de Auditoría de Alertas
          </h2>
          <p className="text-muted-foreground text-sm">
            Monitoreo y trazabilidad de eventos críticos en tiempo real.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge className="bg-rose-500 hover:bg-rose-600 text-white border-none px-3 py-1.5 text-xs font-bold rounded-full shadow-lg shadow-rose-500/20">
            {displayAlerts.length} Eventos Totales
          </Badge>
          <button className="p-2 rounded-xl bg-secondary/50 hover:bg-secondary transition-all border border-border/50">
            <RefreshCw className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3 p-2 bg-card/30 backdrop-blur-sm border border-border/50 rounded-2xl">
        <div className="relative group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-emerald-500 transition-colors" />
          <input 
            type="text" 
            placeholder="ID / Evento..." 
            className="w-full bg-background/50 border border-border/50 rounded-xl py-2.5 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 transition-all"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        
        <div className="relative">
          <select className="w-full appearance-none bg-background/50 border border-border/50 rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 transition-all cursor-pointer">
            <option>Todos los Estados</option>
            <option>Pendiente</option>
            <option>Atendida</option>
          </select>
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        </div>

        <div className="relative group">
          <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-emerald-500 transition-colors" />
          <input 
            type="text" 
            placeholder="dd/mm/aaaa" 
            className="w-full bg-background/50 border border-border/50 rounded-xl py-2.5 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 transition-all"
          />
        </div>

        <div className="relative">
          <select className="w-full appearance-none bg-background/50 border border-border/50 rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 transition-all cursor-pointer">
            <option>Todas las Categorías</option>
            <option>Incendio</option>
            <option>Temperatura</option>
            <option>Humedad</option>
            <option>Ganado</option>
          </select>
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        </div>

        <div className="relative">
          <select className="w-full appearance-none bg-background/50 border border-border/50 rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 transition-all cursor-pointer">
            <option>Prioridades</option>
            <option>Alta</option>
            <option>Media</option>
            <option>Baja</option>
          </select>
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden border border-border/50 rounded-2xl bg-card/20 backdrop-blur-md">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-secondary/30 text-[10px] uppercase tracking-widest font-bold text-muted-foreground">
              <th className="px-6 py-4">Timestamp / ID</th>
              <th className="px-6 py-4">Evento</th>
              <th className="px-6 py-4 text-center">Severidad</th>
              <th className="px-6 py-4 text-center">Estado</th>
              <th className="px-6 py-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {displayAlerts.map((alert) => {
              const Icon = alertIcons[alert.type] || AlertTriangle
              return (
                <tr key={alert.id} className="group hover:bg-emerald-500/5 transition-colors">
                  <td className="px-6 py-5">
                    <div className="flex flex-col">
                      <span className="text-sm font-bold text-foreground">{alert.timestamp.replace("Hace ", "") === "Ahora" ? new Date().toLocaleTimeString() : alert.timestamp}</span>
                      <span className="text-[10px] text-muted-foreground">{alert.date}</span>
                    </div>
                  </td>
                  <td className="px-6 py-5">
                    <div className="flex items-start gap-4">
                      <div className={`p-2 rounded-xl bg-background border border-border/50 shadow-sm transition-transform group-hover:scale-110 ${
                        alert.type === 'fire' ? 'text-rose-500' : 
                        alert.type === 'temperature' ? 'text-amber-500' : 
                        alert.type === 'humidity' ? 'text-sky-500' : 
                        'text-emerald-500'
                      }`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-foreground">{alert.title}</span>
                        <span className="text-xs text-muted-foreground line-clamp-1 max-w-md">{alert.description}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-5 text-center">
                    <span className={`inline-flex px-3 py-1 rounded-full text-[10px] font-bold border ${
                      alert.severity === 'high' || alert.severity === 'critical' 
                        ? 'bg-rose-500/10 text-rose-500 border-rose-500/20' 
                        : alert.severity === 'medium'
                        ? 'bg-amber-500/10 text-amber-500 border-amber-500/20'
                        : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                    }`}>
                      {alert.severity.toUpperCase()}
                    </span>
                  </td>
                  <td className="px-6 py-5 text-center">
                    <span className={`inline-flex px-3 py-1 rounded-full text-[10px] font-bold border ${
                      alert.status === 'PENDIENTE' 
                        ? 'bg-amber-500/10 text-amber-500 border-amber-500/20' 
                        : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                    }`}>
                      {alert.status}
                    </span>
                  </td>
                  <td className="px-6 py-5 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button className="p-2 rounded-lg bg-emerald-100 text-emerald-600 hover:bg-emerald-200 transition-colors shadow-sm">
                        <Settings2 className="h-4 w-4" />
                      </button>
                      <button className="p-2 rounded-lg bg-sky-100 text-sky-600 hover:bg-sky-200 transition-colors shadow-sm">
                        <Zap className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-2">
        <p className="text-xs text-muted-foreground">
          Mostrando 1-10 de {displayAlerts.length} registros
        </p>
        <div className="flex items-center gap-1">
          <button className="p-2 rounded-lg hover:bg-secondary transition-colors text-muted-foreground">
            <ChevronLeft className="h-4 w-4" />
            <span className="sr-only">Anterior</span>
          </button>
          <button className="w-8 h-8 flex items-center justify-center rounded-lg bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-500/20">
            1
          </button>
          <button className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-secondary text-xs font-medium transition-colors">
            2
          </button>
          <button className="p-2 rounded-lg hover:bg-secondary transition-colors text-muted-foreground">
            <ChevronRight className="h-4 w-4" />
            <span className="sr-only">Siguiente</span>
          </button>
        </div>
      </div>
    </div>
  )
}
