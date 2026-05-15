# AgroEye: Sistema de Monitoreo Agrícola Inteligente 🛰️🐄

AgroEye es una plataforma avanzada de simulación ciber-física diseñada para el monitoreo en tiempo real de ganado y activos agrícolas mediante una flota de drones autónomos operados por IA.

![AgroEye Preview](https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&q=80&w=1200)

## 🚀 Guía de Instalación

Sigue estos pasos para poner en marcha el entorno de simulación en tu máquina local:

### Requisitos Previos
- **Node.js** (Versión 18.0 o superior)
- **npm** o **yarn**

### Pasos de Instalación
1. **Clonar el repositorio:**
   ```bash
   git clone <url-del-repositorio>
   cd agroeye-platform
   ```

2. **Instalar dependencias:**
   ```bash
   npm install
   ```

3. **Iniciar el servidor de desarrollo:**
   ```bash
   npm run dev
   ```

4. **Acceder a la plataforma:**
   Abre [http://localhost:3000](http://localhost:3000) en tu navegador.

---

## 🛠️ Tecnologías Usadas

El proyecto utiliza un stack moderno de desarrollo web enfocado en alto rendimiento y visualización de datos:

- **Core**: [Next.js 14](https://nextjs.org/) (App Router) y React.
- **Lenguaje**: TypeScript para máxima robustez y tipado estático.
- **Estilos**: Tailwind CSS con un sistema de diseño "Glassmorphism" empresarial.
- **Mapas**: [Leaflet.js](https://leafletjs.org/) para la gestión de capas geográficas y marcadores dinámicos.
- **Componentes UI**: Radix UI y Shadcn/UI.
- **Iconografía**: Lucide React.
- **Animaciones**: Framer Motion para transiciones fluidas de telemetría.

---

## ⚙️ ¿Cómo Funciona?

AgroEye opera bajo una arquitectura de **Simulación Ciber-Física** que sincroniza el estado de hardware virtualizado con una interfaz de control de ingeniería.

### 1. Motor de Simulación (Drone Engine)
Reside en el componente `DroneMap.tsx`. Utiliza un loop de animación de alta frecuencia para calcular:
- Trayectorias de patrullaje autónomo (Puntos de ruta).
- Consumo dinámico de batería basado en altitud y velocidad.
- Movimiento natural del ganado basado en algoritmos de comportamiento animal.

### 2. Dashboard de Ingeniería
Permite la configuración "Hot-Swap" de parámetros operativos:
- **Altitud de Vuelo**: Afecta el campo visual y la escala del dron.
- **Umbral de Temperatura**: Define el triaje de salud del ganado en tiempo real.
- **Modos de Emergencia**: Protocolo de regreso a base automático (RTB) al pausar el sistema.

### 3. Vista de Inspección Térmica
El componente `InspectionCameraView.tsx` simula un enlace de video satelital:
- **Seguimiento por IA**: Utiliza bounding boxes sincronizados con la posición real del activo.
- **Telemetría HUD**: Superpone datos de viento, señal, batería y GPS sobre la imagen.
- **Detección Biométrica**: Resalta anomalías térmicas (fiebre) mediante filtros visuales.

### 4. Gestión de Alertas
Un motor de reglas evalúa constantemente el estado del sistema, disparando notificaciones si:
- Un animal sale del perímetro de seguridad (Ej: V-003).
- La batería de un dron cae por debajo del 20%.
- Se detectan focos de calor o estrés hídrico en las zonas de cultivo.

---

## 📁 Estructura del Proyecto

```text
├── app/                  # Rutas y layout principal de Next.js
├── components/           # Componentes lógicos (Mapa, Cámara, Settings)
│   ├── ui/               # Componentes atómicos de diseño
│   ├── drone-map.tsx     # Motor principal de mapas
│   └── inspection-view.tsx # Vista detallada de drones
├── lib/                  # Utilidades y lógica de negocio compartida
└── public/               # Activos estáticos
```

---

## 📄 Licencia
Este proyecto es una prueba de concepto tecnológica para agricultura de precisión.
