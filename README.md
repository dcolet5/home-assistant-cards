# home-assistant-cards

Tarjetas a medida para los paneles de Home Assistant. Un solo archivo JavaScript, sin dependencias ni compilación.

## Piscina

| En marcha | Todo encendido | Sobra sol | Con avisos |
|---|---|---|---|
| ![Tarjeta con el motor en marcha](docs/marcha.png) | ![Tarjeta con motor, luz y robot encendidos](docs/oscura.png) | ![Tarjeta con excedente solar](docs/excedente.png) | ![Tarjeta con avisos](docs/avisos.png) |

Las capturas usan datos de ejemplo.

- El arco muestra las horas depuradas hoy frente al objetivo, con la temperatura del agua en el centro.
- Solo hay movimiento con el motor en marcha: un destello recorre el arco y el fondo cambia despacio.
- Consumo actual, gasto del día y nivel de pH-minus, cada uno con su color.
- El pH se compara con el rango ideal: correcto, bajo o alto. Una lectura fuera de 6,4–8,4 sale como dudosa.
- Con `schedule` pinta el horario del motor sobre las 24 horas del día y avisa si está parado cuando debería funcionar. Es solo informativo: no lo enciende ni lo apaga.
- Siempre usa fondo oscuro, sea cual sea el tema.
- Avisa cuando sobra energía solar y el motor está parado.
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
schedule: "11:30-17:30"
energy: sensor.piscina_motor_energia_hoy
surplus: sensor.excedente_solar
dose: sensor.piscina_ph_minus
```

| Opción | Por defecto | Qué es |
|---|---|---|
| `name` | `Piscina` | Título |
| `pump` | | Interruptor del motor |
| `power` | | Consumo del motor; con el motor parado muestra 0 W |
| `light` | | Luz de la piscina |
| `robot` | | Robot limpiafondos (`switch` o `vacuum`) |
| `temperature` | | Temperatura del agua |
| `ph` | | pH del agua |
| `hours` | | Horas de depuradora de hoy |
| `energy` | | Consumo del motor hoy, en kWh |
| `schedule` | | Horario del motor: `"11:30-13:30"`, o varios tramos separados por comas |
| `dose` | | Nivel de pH-minus, con la unidad del sensor |
| `surplus` | | Potencia solar sobrante, en W |
| `surplus_min` | `1500` | Excedente a partir del cual avisa |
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

## Licencia

[MIT](LICENSE)
