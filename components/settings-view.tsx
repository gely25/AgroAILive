"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Bell,
  Smartphone,
  Moon,
  Wifi,
  MapPin,
  Volume2,
  Shield,
  Zap,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react"

interface SettingItemProps {
  icon: typeof Bell
  title: string
  description: string
  defaultChecked?: boolean
}

function SettingItem({
  icon: Icon,
  title,
  description,
  defaultChecked = false,
}: SettingItemProps) {
  return (
    <div className="flex items-center justify-between p-3 rounded-lg bg-secondary/30 hover:bg-secondary/50 transition-colors">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-primary/10">
          <Icon className="h-4 w-4 text-primary" />
        </div>
        <div>
          <p className="text-sm font-medium">{title}</p>
          <p className="text-xs text-muted-foreground">{description}</p>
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
}

export function SettingsView({ 
  simulationPaused = false, 
  onToggleSimulation,
  onResetSimulation
}: SettingsViewProps) {
  return (
    <div className="space-y-4">
      {/* CONTROL DE SIMULACION - Admin Demo */}
      <Card className="border-amber-500/50 bg-amber-50/50 backdrop-blur-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold text-amber-900">
              Control de Demo
            </CardTitle>
            <Badge className={simulationPaused 
              ? "bg-amber-500 text-white border-amber-600" 
              : "bg-emerald-500 text-white border-emerald-600"
            }>
              {simulationPaused ? "Pausado" : "Activo"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-amber-700">
            Use estos controles para gestionar el flujo de alertas durante la presentacion al jurado.
          </p>
          <div className="flex gap-2">
            <Button
              onClick={onToggleSimulation}
              variant={simulationPaused ? "default" : "outline"}
              className={simulationPaused 
                ? "flex-1 bg-emerald-500 hover:bg-emerald-600 text-white" 
                : "flex-1 border-amber-300 text-amber-700 hover:bg-amber-100"
              }
            >
              {simulationPaused ? (
                <>
                  <Play className="h-4 w-4 mr-2" />
                  Reanudar
                </>
              ) : (
                <>
                  <Pause className="h-4 w-4 mr-2" />
                  Pausar
                </>
              )}
            </Button>
            <Button
              onClick={onResetSimulation}
              variant="outline"
              className="border-gray-300 text-gray-600 hover:bg-gray-100"
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex items-center gap-2 p-2 rounded-lg bg-white/50 border border-amber-200">
            <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            <span className="text-[10px] text-amber-600 font-medium">
              Tip: El sistema muestra 1 alerta a la vez con 5s de pausa entre cada una
            </span>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold">
              Configuracion del Sistema
            </CardTitle>
            <Badge className="bg-primary/10 text-primary border-primary/30">
              v2.4.1
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <SettingItem
            icon={Bell}
            title="Notificaciones Push"
            description="Recibir alertas en tiempo real"
            defaultChecked
          />
          <SettingItem
            icon={Volume2}
            title="Sonido de Alertas"
            description="Reproducir sonido en alertas criticas"
            defaultChecked
          />
          <SettingItem
            icon={Smartphone}
            title="Vibracion"
            description="Vibrar al recibir alertas"
            defaultChecked
          />
        </CardContent>
      </Card>

      <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">
            Preferencias del Dron
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <SettingItem
            icon={MapPin}
            title="Seguimiento GPS"
            description="Mostrar posicion del dron en mapa"
            defaultChecked
          />
          <SettingItem
            icon={Wifi}
            title="Modo Offline"
            description="Almacenar datos sin conexion"
          />
          <SettingItem
            icon={Zap}
            title="Modo Ahorro de Bateria"
            description="Reducir frecuencia de actualizacion"
          />
        </CardContent>
      </Card>

      <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">
            Apariencia y Seguridad
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <SettingItem
            icon={Moon}
            title="Modo Oscuro"
            description="Usar tema oscuro"
            defaultChecked
          />
          <SettingItem
            icon={Shield}
            title="Autenticacion Biometrica"
            description="Requerir huella o Face ID"
          />
        </CardContent>
      </Card>

      <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">
            Informacion del Dispositivo
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">ID del Dron</span>
              <span className="font-mono text-foreground">DRN-2024-0451</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Firmware</span>
              <span className="font-mono text-foreground">3.2.1</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Ultima sincronizacion</span>
              <span className="font-mono text-foreground">Hace 2 min</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Cobertura de red</span>
              <span className="font-mono text-primary">Excelente</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
