# home-assistant-cards

Tarjetas a medida para los paneles de Home Assistant. Un solo archivo JavaScript, sin dependencias ni compilación.

## Piscina

| Día, depurando | Noche, con la luz | Con avisos |
|---|---|---|
| ![Tarjeta de día](docs/dia.png) | ![Tarjeta de noche](docs/noche.png) | ![Tarjeta con avisos](docs/avisos.png) |

Las capturas usan datos de ejemplo.

- El agua se mueve más deprisa y salen burbujas cuando el motor está en marcha.
- El cielo cambia de día a noche con `sun.sun`, y el agua se ilumina al encender la luz.
- El pH se compara con el rango ideal. Una lectura fuera de 6,4–8,4 sale como dudosa.
- Si la temperatura lleva horas sin cambiar, la tarjeta lo dice en vez de darla por buena.
- El motor pide un segundo toque para encenderse o apagarse.
- Al tocar la temperatura, el pH o las horas se abre su historial.

### Instalación con HACS / Marketplace

1. Abre el menú de los tres puntos → **Repositorios personalizados**.
2. Añade `https://github.com/dcolet5/home-assistant-cards` con el tipo **Panel de control** (Dashboard).
3. Descarga **Home Assistant Cards** y recarga el navegador.

### Instalación manual

1. Copia `dist/home-assistant-cards.js` en `/config/www/`.
2. En **Ajustes → Paneles de control → Recursos**, añade `/local/home-assistant-cards.js` como **Módulo JavaScript**.
3. Recarga el navegador.

### Configuración

Se puede configurar desde el editor visual o en YAML:

```yaml
type: custom:piscina-card
name: Piscina
pump: switch.piscina_motor
power: sensor.piscina_motor_consumo
light: light.piscina
robot: switch.piscina_robot
temperature: sensor.piscina_temperatura
ph: input_number.piscina_ph
hours: sensor.piscina_horas_hoy
target_hours: 6
```

| Opción | Por defecto | Qué es |
|---|---|---|
| `name` | `Piscina` | Título |
| `pump` | | Interruptor del motor |
| `power` | | Consumo del motor; solo se muestra en marcha |
| `light` | | Luz de la piscina |
| `robot` | | Robot limpiafondos (`switch` o `vacuum`) |
| `temperature` | | Temperatura del agua |
| `ph` | | pH del agua |
| `hours` | | Horas de depuradora de hoy |
| `ph_min` / `ph_max` | `7.2` / `7.6` | Rango ideal de pH |
| `target_hours` | `8` | Horas de depuradora que quieres al día |
| `stale_hours` | `6` | Horas sin cambios para avisar de la temperatura |
| `confirm_pump` | `true` | Pedir un segundo toque para el motor |

Hace falta al menos una de estas: `pump`, `temperature`, `ph` u `hours`. Lo que no configures no aparece.

## Pruebas

Con [Playwright](https://playwright.dev) instalado:

```bash
node test/piscina-card.test.cjs
```
