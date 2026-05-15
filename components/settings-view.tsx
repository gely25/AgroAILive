"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import {
  Bell,
  Cpu,
  Plane,
  Activity,
  CloudRain,
  Database,
  Wifi,
  Shield,
  Zap,
  Pause,
  Play,
  RotateCcw,
  Gauge,
  Thermometer,
  Eye,
  Settings2,
  Lock,
  Radio,
} from "lucide-react"

interface ConfigToggleProps {
  icon: any
  title: string
  description: string
  defaultChecked?: boolean
}

function ConfigToggle({
  icon: Icon,
  title,
  description,
  defaultChecked = false,
}: ConfigToggleProps) {
  return (
    <div className="flex items-center justify-between p-3 rounded-xl bg-secondary/20 hover:bg-secondary/40 transition-all border border-border/50">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-background shadow-sm">
          <Icon className="h-4 w-4 text-emerald-500" />
        </div>
        <div>
          <p className="text-sm font-semibold">{title}</p>
          <p className="text-[11px] text-muted-foreground">{description}</p>
        </div>
      </div>
      <Switch defaultChecked={defaultChecked} />
    </div>
  )
}

interface SettingsViewProps {
  simulationPaused?: boolean
  onToggleSimulation?: () => void
  onResetSimulation?: () => void
  settings: {
    flightAltitude: number
    tempThreshold: number
    returnHomeBattery: number
    smartIrrigation: boolean
  }
  onUpdateSettings: (settings: Partial<SettingsViewProps["settings"]>) => void
}

export function SettingsView({ 
  simulationPaused = false, 
  onToggleSimulation,
  onResetSimulation,
  settings,
  onUpdateSettings
}: SettingsViewProps) {
  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Configuración de Infraestructura</h1>
          <p className="text-muted-foreground">Gestión de flota de drones, sensores IoT y parámetros biométricos.</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="px-3 py-1 bg-emerald-500/10 text-emerald-600 border-emerald-200">
            <Radio className="h-3 w-3 mr-2 animate-pulse" />
            Enlace SAT-LINK Activo
          </Badge>
          <Badge variant="outline" className="px-3 py-1 bg-blue-500/10 text-blue-600 border-blue-200">
            Firmware v4.2.0-LORA
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* COLUMNA IZQUIERDA: FLOTA Y HARDWARE */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* DRONE FLEET MANAGEMENT */}
          <Card className="border-border/50 shadow-sm overflow-hidden">
            <CardHeader className="bg-secondary/10 border-b border-border/50">
              <div className="flex items-center gap-2">
                <Plane className="h-5 w-5 text-primary" />
                <div>
                  <CardTitle className="text-lg">Gestión de Flota UAV</CardTitle>
                  <CardDescription>Parámetros de vuelo y escaneo térmico para AgroEye-01</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-6 space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <label className="text-sm font-medium flex items-center gap-2">
                      <Gauge className="h-4 w-4 text-muted-foreground" />
                      Altitud de Patrullaje
                    </label>
                    <span className="text-sm font-mono font-bold text-primary">{settings.flightAltitude}m</span>
                  </div>
                  <Slider 
                    value={[settings.flightAltitude]} 
                    onValueChange={(val) => onUpdateSettings({ flightAltitude: val[0] })} 
                    max={300} 
                    min={50} 
                    step={10}
                    className="py-4"
                  />
                  <p className="text-[10px] text-muted-foreground italic">Altitud recomendada para visión multiespectral: 120m-150m</p>
                </div>

                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <label className="text-sm font-medium flex items-center gap-2">
                      <Zap className="h-4 w-4 text-muted-foreground" />
                      Umbral RTH (Return to Home)
                    </label>
                    <span className="text-sm font-mono font-bold text-amber-600">{settings.returnHomeBattery}%</span>
                  </div>
                  <Slider 
                    value={[settings.returnHomeBattery]} 
                    onValueChange={(val) => onUpdateSettings({ returnHomeBattery: val[0] })} 
                    max={40} 
                    min={10} 
                    step={1}
                    className="py-4"
                  />
                  <p className="text-[10px] text-muted-foreground italic">El dron regresará automáticamente al hangar al alcanzar este nivel</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <ConfigToggle 
                  icon={Eye} 
                  title="Escaneo Multiespectral" 
                  description="Activar sensores para análisis de vegetación NDVI"
                  defaultChecked
                />
                <ConfigToggle 
                  icon={Shield} 
                  title="Geofencing de Seguridad" 
                  description="Restringir vuelo a perímetros autorizados"
                  defaultChecked
                />
              </div>
            </CardContent>
          </Card>

          {/* LIVESTOCK & SENSOR THRESHOLDS */}
          <Card className="border-border/50 shadow-sm">
            <CardHeader className="bg-secondary/10 border-b border-border/50">
              <div className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-emerald-600" />
                <div>
                  <CardTitle className="text-lg">Umbrales de Monitoreo Biométrico</CardTitle>
                  <CardDescription>Configuración de alertas para collares inteligentes y sensores de suelo</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <div className="p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/20 space-y-4">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <Thermometer className="h-5 w-5 text-emerald-600" />
                    <div>
                      <p className="text-sm font-bold">Temperatura Crítica de Alerta</p>
                      <p className="text-xs text-muted-foreground text-emerald-800/70">Umbral para detección de estrés térmico o fiebre</p>
                    </div>
                  </div>
                  <span className="text-lg font-mono font-black text-emerald-600">{settings.tempThreshold}°C</span>
                </div>
                <Slider 
                  value={[settings.tempThreshold]} 
                  onValueChange={(val) => onUpdateSettings({ tempThreshold: val[0] })} 
                  max={42} 
                  min={37} 
                  step={0.1}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="flex items-center justify-between p-3 rounded-xl bg-secondary/20 hover:bg-secondary/40 transition-all border border-border/50">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-background shadow-sm">
                      <CloudRain className="h-4 w-4 text-blue-500" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">Riego Inteligente</p>
                      <p className="text-[11px] text-muted-foreground">Activar aspersores automáticos</p>
                    </div>
                  </div>
                  <Switch 
                    checked={settings.smartIrrigation} 
                    onCheckedChange={(val) => onUpdateSettings({ smartIrrigation: val })} 
                  />
                </div>
                <ConfigToggle 
                  icon={Settings2} 
                  title="Auto-Triage AI" 
                  description="Priorización automática de casos críticos"
                  defaultChecked
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* COLUMNA DERECHA: ESTADO Y SIMULACION */}
        <div className="space-y-6">
          
          {/* MASTER CONTROL - Simulation Ops */}
          <Card className="border-amber-500/30 bg-amber-50/30 backdrop-blur-sm shadow-md">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-bold text-amber-900 uppercase tracking-wider flex items-center gap-2">
                  <Cpu className="h-4 w-4" />
                  Operación de Sistema
                </CardTitle>
                <Badge className={simulationPaused 
                  ? "bg-amber-500 hover:bg-amber-500 text-white border-none" 
                  : "bg-emerald-500 hover:bg-emerald-500 text-white border-none"
                }>
                  {simulationPaused ? "Motor en Pausa" : "Simulación en Vivo"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Button
                  onClick={onToggleSimulation}
                  className={simulationPaused 
                    ? "flex-1 bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-200" 
                    : "flex-1 bg-amber-600 hover:bg-amber-700 text-white shadow-lg shadow-amber-200"
                  }
                >
                  {simulationPaused ? (
                    <>
                      <Play className="h-4 w-4 mr-2" />
                      Reanudar Sistema
                    </>
                  ) : (
                    <>
                      <Pause className="h-4 w-4 mr-2" />
                      Pausar Motor
                    </>
                  )}
                </Button>
                <Button
                  onClick={onResetSimulation}
                  variant="outline"
                  className="border-amber-200 text-amber-700 hover:bg-amber-100"
                  title="Reiniciar Simulación"
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              </div>
              <div className="text-[10px] bg-white/60 p-2 rounded border border-amber-200/50 text-amber-800 leading-relaxed">
                <strong>Nota de Simulación:</strong> El motor está configurado para generar eventos críticos basados en los umbrales definidos en este panel.
              </div>
            </CardContent>
          </Card>

          {/* DEVICE STATUS GRID */}
          <Card className="border-border/50 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold">Estado de Dispositivos</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                { label: "Drones Activos", value: "01/01", status: "online" },
                { label: "Collares LoRa", value: "51/51", status: "online" },
                { label: "Estaciones Suelo", value: "08/08", status: "online" },
                { label: "Gateway Satelital", value: "Conectado", status: "online" },
              ].map((device, i) => (
                <div key={i} className="flex justify-between items-center p-2 rounded-lg bg-secondary/20 border border-border/50">
                  <span className="text-xs text-muted-foreground">{device.label}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold">{device.value}</span>
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* SECURITY & CONNECTIVITY */}
          <Card className="border-border/50 shadow-sm">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Lock className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="text-xs font-bold">Encriptación AES-256</p>
                  <p className="text-[10px] text-muted-foreground">Túnel de datos securizado</p>
                </div>
                <div className="ml-auto">
                  <Badge variant="outline" className="text-[9px] h-5">Certificado</Badge>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-blue-500/10">
                  <Wifi className="h-4 w-4 text-blue-600" />
                </div>
                <div>
                  <p className="text-xs font-bold">Red Privada Virtual</p>
                  <p className="text-[10px] text-muted-foreground">VPN Agrícola Activa</p>
                </div>
                <div className="ml-auto">
                  <Badge variant="outline" className="text-[9px] h-5">v4.2</Badge>
                </div>
              </div>
            </CardContent>
          </Card>

        </div>
      </div>
    </div>
  )
}
