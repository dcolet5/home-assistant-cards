# home-assistant-cards

Tarjetas a medida para los paneles de Home Assistant. Un solo archivo JavaScript, sin dependencias ni compilación.

- [Piscina](#piscina): temperatura, pH, horas de depuradora y mandos.
- [Energía solar](#energía-solar): placas, casa y red en directo, y cómo va el día.
- [El tiempo](#el-tiempo): ahora, viento, próximas 24 horas y previsión por días.
- [Cámaras](#cámaras): una en grande, las demás en pequeño y las detecciones del día.
- [Climatización](#climatización): calefacción y aire acondicionado, con el objetivo, los modos y el día.
- [Ambiente](#ambiente): temperatura y humedad de una habitación, con su curva del día.
- [Luces](#luces): todas por zonas, con intensidad y un botón para apagarlas.
- [Día a día](#día-a-día): qué basura toca, la lista de la compra y quién está en casa.
- [Alarma](#alarma): si está puesta, activarla y desactivarla, puertas y sensores, y las últimas 24 horas.
- [Salud de la casa](#salud-de-la-casa): aparatos sin conexión, sensores parados, pilas bajas y actualizaciones.
- [Internet y wifi](#internet-y-wifi): si hay Internet, qué zonas de wifi responden y un QR para las visitas.
- [Calendario](#calendario): lo próximo, el mes de un vistazo y las citas que vienen.
- [Panel móvil](#panel-móvil): la casa en una pantalla, con un recuadro por tarjeta que la abre al tocarlo.

## Instalación

### Instalación con HACS / Marketplace

1. Abre el menú de los tres puntos → **Repositorios personalizados**.
2. Añade `https://github.com/dcolet5/home-assistant-cards` con el tipo **Panel de control** (Dashboard).
3. Descarga **Home Assistant Cards** y recarga el navegador.

### Instalación manual

1. Copia `dist/home-assistant-cards.js` en `/config/www/`.
2. En **Ajustes → Paneles de control → Recursos**, añade `/local/home-assistant-cards.js` como **Módulo JavaScript**.
3. Recarga el navegador.

## Colores

Todas las tarjetas, menos el panel móvil, traen su fondo azul noche. Con `theme_colors: true` usan los colores del tema de Home Assistant, claro u oscuro:

```yaml
type: custom:clima-card
theme_colors: true
entity: climate.salon
```

## Piscina

| En marcha | Todo encendido | Sobra sol | Con avisos |
|---|---|---|---|
| ![Tarjeta con el motor en marcha](docs/marcha.png) | ![Tarjeta con motor, luz y robot encendidos](docs/oscura.png) | ![Tarjeta con excedente solar](docs/excedente.png) | ![Tarjeta con avisos](docs/avisos.png) |

Las capturas usan datos de ejemplo.

- El arco muestra las horas depuradas hoy frente al objetivo, con la temperatura del agua en el centro.
- Solo hay movimiento con el motor en marcha: un destello recorre el arco y el icono del motor gira.
- Consumo actual, gasto del día y nivel de pH-minus, cada uno con su color.
- El pH se compara con el rango ideal: correcto, bajo o alto. Una lectura fuera de 6,4–8,4 sale como dudosa.
- Con `schedule` pinta el horario del motor sobre las 24 horas del día y avisa si está parado cuando debería funcionar. Es solo informativo: no lo enciende ni lo apaga.
- Siempre usa fondo oscuro, sea cual sea el tema.
- Avisa cuando sobra energía solar y el motor está parado.
- Si la temperatura lleva horas sin cambiar, la tarjeta lo dice en vez de darla por buena.
- El motor pide un segundo toque para encenderse o apagarse.
- Al tocar la temperatura, el pH o las horas se abre su historial.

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

## Energía solar

| Sobra sol | Sol y red | De noche |
|---|---|---|
| ![Tarjeta de energía con excedente solar](docs/energia-sobra.png) | ![Tarjeta de energía con sol y red a la vez](docs/energia-mixto.png) | ![Tarjeta de energía de noche](docs/energia-noche.png) |

Las capturas usan datos de ejemplo.

- Los puntos van de donde sale la energía a donde llega, más deprisa cuanta más pasa.
- El anillo de la casa muestra qué parte del consumo cubre el sol (ámbar) y cuál la red (azul). Cada línea entra en el tramo de su color.
- Curva del día de placas y casa, con las estadísticas de Home Assistant. Si no las hay, no aparece.
- Una barra por panel. Avisa si uno no da datos o ha producido menos de la mitad que los demás.
- Dinero compensado, pagado y balance, con la fecha desde la que cuentan.
- Al tocar un dato se abre su historial.

### Configuración

```yaml
type: custom:energia-card
name: Energía
solar: sensor.placas_potencia
house: sensor.casa_potencia
grid_import: sensor.red_compra_potencia
grid_export: sensor.red_venta_potencia
panels:
  - sensor.panel_1_energia_hoy
  - sensor.panel_2_energia_hoy
yesterday: sensor.placas_energia_ayer
week: sensor.placas_energia_semana
earned: sensor.red_venta_compensacion
paid: sensor.red_compra_coste
devices:
  - entity: sensor.piscina_motor_consumo
    name: Piscina
    icon: mdi:pool
    switch: switch.piscina_motor
    bubble: pool
```

| Opción | Qué es |
|---|---|
| `solar` | Potencia de las placas. Es la única obligatoria |
| `house` | Consumo de la casa |
| `grid_import` / `grid_export` | Potencia comprada y enviada a la red. Si faltan, se deducen de `solar` y `house` |
| `panels` | Energía de hoy de cada panel o microinversor. Su suma es lo producido hoy |
| `today` | Energía producida hoy, si no usas `panels` o prefieres otro sensor |
| `yesterday` / `week` | Energía de ayer y de la semana. Con sensores de Enphase llamados `…today_s_energy_production` se calculan solas |
| `earned` / `paid` | Dinero compensado y pagado, en euros |
| `fossil` | Porcentaje fósil de la red, por ejemplo de Electricity Maps |
| `devices` | Aparatos con su consumo: `entity`, `name`, `icon` y `switch`. Con `switch`, el aparato solo sale si está encendido. Con `bubble: true`, uno de ellos tiene su propia bola unida a la casa, siempre a la vista; con `bubble: pool`, el dibujo es una piscina con agua que se mueve cuando funciona. Se añade en YAML |

Acepta sensores en W o kW y en Wh o kWh.

## El tiempo

| Normal | Helada | Tormenta |
|---|---|---|
| ![Tarjeta del tiempo con nubes y claros](docs/tiempo-normal.png) | ![Tarjeta del tiempo con aviso de helada](docs/tiempo-frio.png) | ![Tarjeta del tiempo con tormenta y viento](docs/tiempo-tormenta.png) |

Las capturas usan datos de ejemplo.

- La flecha de la brújula entra por donde viene el viento; las rayas corren más cuanto más sopla.
- Curva de temperatura de las próximas 24 horas, con la lluvia en barras y la hora a la que empieza.
- Previsión por días con la mínima y la máxima en la misma escala.
- El color de las temperaturas va del azul (frío) al ámbar (calor).
- Avisa de posible helada, de viento de 50 km/h o más y de que la estación lleva horas sin cambios.
- La presión dice si sube o baja respecto a hace 3 horas, con las estadísticas de Home Assistant.
- Al tocar un dato se abre su historial.

### Configuración

Basta con una entidad `weather`. Si tienes una estación propia, añade sus sensores:

```yaml
type: custom:tiempo-card
name: Mi pueblo
weather: weather.mi_estacion
forecast: weather.forecast_casa
temperature: sensor.estacion_temperatura
temperature_min: sensor.estacion_minima_hoy
temperature_max: sensor.estacion_maxima_hoy
humidity: sensor.estacion_humedad
pressure: sensor.estacion_presion
wind_speed: sensor.estacion_viento
wind_bearing: sensor.estacion_direccion_viento
wind_gust: sensor.estacion_racha_hoy
rain: sensor.estacion_lluvia_hoy
```

| Opción | Por defecto | Qué es |
|---|---|---|
| `weather` | | Tiempo actual. Hace falta esta o `temperature` |
| `forecast` | la de `weather` | Entidad `weather` de la que sale la previsión |
| `temperature`, `humidity`, `pressure`, `wind_speed`, `wind_bearing` | los de `weather` | Sensores de la estación |
| `temperature_min` / `temperature_max` | los de la previsión | Mínima y máxima de hoy |
| `wind_gust` / `rain` | | Racha máxima y lluvia de hoy |
| `days` | `5` | Días de previsión; `0` la oculta |
| `stale_hours` | `4` | Horas sin cambios para avisar de la estación |

## Cámaras

| Todo tranquilo | Llaman al timbre | Cámara con luz |
|---|---|---|
| ![Tarjeta de cámaras sin detecciones ahora](docs/camaras-tranquilo.png) | ![Tarjeta de cámaras cuando llaman al timbre](docs/camaras-timbre.png) | ![Tarjeta de cámaras con el botón de la luz encendido](docs/camaras-jardin.png) |

Las capturas usan escenas dibujadas y datos de ejemplo.

- Vídeo en directo en la imagen grande; las pequeñas son fotos que se renuevan cada pocos segundos.
- Toca una pequeña para ponerla en grande, y la grande para ampliarla.
- Si llaman al timbre o aparece una persona, pasa sola a esa cámara, salvo que hayas elegido otra en el último minuto.
- Franja con las detecciones de las últimas 24 horas de cada cámara.
- Fuera de la pantalla no pide vídeo ni imágenes.

### Configuración

```yaml
type: custom:camaras-card
name: Cámaras
cameras:
  - entity: camera.entrada
    name: Entrada
    aspect_ratio: "4:3"
    visitor: binary_sensor.entrada_visita
    person: binary_sensor.entrada_persona
    vehicle: binary_sensor.entrada_vehiculo
    motion: binary_sensor.entrada_movimiento
  - entity: camera.jardin
    name: Jardín
    person: binary_sensor.jardin_persona
    light: light.foco_jardin
  - entity: camera.garaje
```

| Opción | Por defecto | Qué es |
|---|---|---|
| `cameras` | | Lista de cámaras. Obligatoria |
| `live` | `true` | Vídeo en directo en la imagen grande; con `false`, solo fotos |
| `follow` | `true` | Pasar sola a la cámara donde llaman o aparece alguien |
| `refresh` | `10` | Segundos entre fotos |

De cada cámara solo hace falta `entity`:

| Opción | Qué es |
|---|---|
| `name` | Nombre que se muestra |
| `aspect_ratio` | Proporción de la imagen grande; `16:9` si no se indica |
| `light` | Luz o interruptor para el botón de la bombilla |
| `visitor`, `person`, `package`, `vehicle`, `animal`, `motion` | Sensores `binary_sensor` de detección |
| `snapshot_action` | Acción que hace una foto nueva al ver la tarjeta, para cámaras que solo guardan la última captura. Con Arlo: `aarlo.camera_request_snapshot`. Como mucho una cada 2 minutos; en cámaras con batería, gasta |

## Climatización

| Calentando | Frío | En espera |
|---|---|---|
| ![Tarjeta de climatización con la calefacción en marcha](docs/clima-calentando.png) | ![Tarjeta de climatización con el aire en frío](docs/clima-frio.png) | ![Tarjeta de climatización en espera](docs/clima-espera.png) |

Las capturas usan datos de ejemplo.

- Varios termostatos en una tarjeta: toca uno para verlo y manejarlo.
- El punto blanco es la temperatura de ahora y el anillo, el objetivo. El arco late mientras el equipo trabaja.
- Las pulsaciones seguidas de `+` y `−` se envían como una sola orden, para no gastar el límite diario de algunos equipos.
- Solo salen los modos, el ventilador y los usos que admite cada termostato.
- Últimas 24 horas: temperatura, objetivo, cuándo ha funcionado y cuánto tiempo. Si el termostato no dice cuándo trabaja, cuenta el tiempo encendido.
- Cuántas veces ha arrancado. Con `heating: true`, si el termostato no lo dice, se deduce (≈): cada subida de un grado o más cuenta como un arranque.

### Configuración

```yaml
type: custom:clima-card
name: Climatización
outdoor: sensor.temperatura_exterior
zones:
  - entity: climate.calefaccion
    name: Calefacción
  - entity: climate.aire_salon
    name: Salón
```

| Opción | Por defecto | Qué es |
|---|---|---|
| `zones` | | Lista de termostatos (`climate`). Obligatoria; con uno solo vale `entity` |
| `name` | `Climatización` | Título de la tarjeta |
| `outdoor` | | Sensor de temperatura exterior |

Si un termostato manda los grados en otra escala, corrígelo en su zona:

```yaml
zones:
  - entity: climate.termostato
    name: Calefacción
    current_factor: 0.5
    target_factor: 5
    step: 0.5
    heating: true
```

| Opción de cada zona | Qué es |
|---|---|
| `current_factor` | Por cuánto se multiplica la temperatura actual: con `0.5`, 41 pasa a 20,5° |
| `target_factor` | Por cuánto se multiplica el objetivo: con `5`, 4 pasa a 20°. Al cambiarlo se envía en la escala del termostato |
| `step` | Grados que sube o baja cada pulsación, ya corregidos |
| `heating` | Con `true`, el modo automático se muestra como «Calor»: para calefacciones que no enfrían |

## Ambiente

![Tarjeta de ambiente con la temperatura y la humedad de una habitación](docs/ambiente.png)

La captura usa datos de ejemplo.

- La temperatura y la humedad de ahora, y si suben o bajan respecto a hace una hora.
- Cada una tiene su curva de las últimas 24 horas. En la temperatura se marcan la máxima y la mínima.
- Pasa el dedo o el ratón por la curva para ver qué había a cada hora.

```yaml
type: custom:ambiente-card
name: Habitación
temperature: sensor.habitacion_temperatura
humidity: sensor.habitacion_humedad
```

| Opción | Por defecto | Qué es |
|---|---|---|
| `temperature` | | Sensor de temperatura. Obligatorio |
| `humidity` | | Sensor de humedad |
| `name` | `Habitación` | Título de la tarjeta |

## Luces

| Encendidas | Todo apagado |
|---|---|
| ![Tarjeta de luces con cuatro encendidas](docs/luces-encendidas.png) | ![Tarjeta de luces con todo apagado](docs/luces-apagadas.png) |

Las capturas usan datos de ejemplo.

- Un toque enciende o apaga; una pulsación larga abre la ficha de la luz.
- Las luces regulables llevan una barra de intensidad. Al llevarla a cero se apagan.
- Dice cuánto lleva encendida cada una y lo marca en naranja si son muchas horas.
- El botón **Apagar todas** solo manda la orden a las que están encendidas.
- Las luces de color se pintan con su color.

### Configuración

```yaml
type: custom:luces-card
name: Luces
lights:
  - entity: light.salon
    name: Salón
    group: Casa
    icon: mdi:ceiling-light
  - entity: switch.lampara_despacho
    name: Despacho
    group: Casa
  - entity: light.foco_jardin
    name: Foco jardín
    group: Fuera
```

| Opción | Por defecto | Qué es |
|---|---|---|
| `lights` | | Lista de luces: `light`, `switch` o `input_boolean`. Obligatoria |
| `all_off` | `true` | Mostrar el botón de apagar todas |
| `long_hours` | `8` | Horas encendida para marcarla en naranja; `0` para no avisar |

De cada luz solo hace falta `entity`. `name` cambia el nombre, `group` la pone en una zona e `icon` cambia el icono.

## Día a día

| Esta noche | Mañana, dos cubos |
|---|---|
| ![Tarjeta del día a día con el cubo de esta noche](docs/dia-esta-noche.png) | ![Tarjeta del día a día con dos cubos para mañana](docs/dia-dos-cubos.png) |

Las capturas usan datos de ejemplo.

- **Basura:** qué cubo toca y a qué hora, y los próximos siete días. Los cubos se mueven el día que toca.
- **Personas:** quién está en casa y quién fuera.
- **Lista:** un toque tacha o recupera una cosa. Se puede añadir y borrar lo tachado.

### Configuración

```yaml
type: custom:dia-card
name: Día a día
bins: calendar.basuras
list: todo.lista_de_la_compra
people:
  - entity: person.ana
    name: Ana
  - person.luis
```

Hace falta al menos una de estas tres: `bins`, `list` o `people`.

| Opción | Por defecto | Qué es |
|---|---|---|
| `bins` | | Calendario con los días de recogida |
| `list` | | Lista de tareas o de la compra (`todo`) |
| `list_name` | el de la lista | Título de la lista |
| `max_items` | `6` | Cosas a la vista antes de «Ver más» |
| `people` | | Personas o dispositivos (`person` o `device_tracker`) |

El título de cada evento del calendario dice qué cubo toca. Para dos a la vez, sepáralos con una barra: `Envases / orgánica`. Los colores salen solos: envases en amarillo, orgánica en marrón, papel en azul, vidrio en verde y lo demás en gris.

## Alarma

| Desactivada | Activada | Ha saltado |
|---|---|---|
| ![Tarjeta de alarma desactivada con una ventana abierta](docs/alarma-desactivada.png) | ![Tarjeta de alarma activada](docs/alarma-activada.png) | ![Tarjeta de alarma que ha saltado](docs/alarma-saltada.png) |

Las capturas usan datos de ejemplo.

- Solo salen los modos que admite tu alarma: fuera, en casa, noche o vacaciones.
- Si la alarma pide código, aparece un teclado. Si no lo pide, desactivar necesita dos toques seguidos.
- El código no se guarda ni se enseña.
- Si la alarma no cambia después de pedírselo, lo dice.
- Con [Alarmo](https://github.com/nielsfaber/alarmo), dice qué está abierto, qué sensor la ha hecho saltar, cuánto falta para que se active y qué sensores no puede vigilar porque están sin conexión.

### Configuración

```yaml
type: custom:alarma-card
entity: alarm_control_panel.alarmo
sensors:
  - entity: binary_sensor.puerta_principal
    name: Puerta principal
  - binary_sensor.ventana_cocina
events:
  - entity: binary_sensor.camara_entrada_persona
    name: Persona en la entrada
```

| Opción | Por defecto | Qué es |
|---|---|---|
| `entity` | | La alarma. Obligatoria |
| `sensors` | | Puertas, ventanas, cerraduras y movimiento, siempre a la vista |
| `events` | | Sensores que solo salen en las últimas 24 horas, como los de las cámaras |
| `log` | `true` | Mostrar las últimas 24 horas |

La tarjeta enseña y maneja una alarma que ya tengas. No vigila por su cuenta.

## Salud de la casa

| Con averías | Sensores parados | Todo bien |
|---|---|---|
| ![Tarjeta de salud con ocho cosas que mirar](docs/salud-averias.png) | ![Tarjeta de salud con dos sensores parados](docs/salud-parados.png) | ![Tarjeta de salud con todo en orden](docs/salud-bien.png) |

Las capturas usan datos de ejemplo.

- **Caídos:** aparatos sin conexión, agrupados por servicio. Si han caído todos los de un servicio, lo dice: suele ser la cuenta o la red.
- **Parados:** sensores que siguen conectados pero dan siempre el mismo dato.
- **Pilas:** las que están bajas.
- **Rutinas:** automatizaciones y scripts que no cargan. Solo sale si hay alguno.
- **Actualizar:** versiones nuevas. No cuentan como avería.

Un toque en cada cuadro enseña su lista. No hace falta configurar nada, salvo los sensores que quieras vigilar por si se paran.

### Configuración

```yaml
type: custom:salud-card
name: Salud de la casa
watch:
  - entity: sensor.piscina_temperatura
    name: Temperatura piscina
    hours: 24
ignore:
  - media_player.televisor
ignore_integrations:
  - cast
```

| Opción | Por defecto | Qué es |
|---|---|---|
| `watch` | | Sensores que deberían cambiar. `hours` son las horas sin cambiar para avisar, de 1 a 240 (24 si no se pone) |
| `battery` | `20` | Avisar con la pila en este tanto por ciento o menos |
| `phones` | `false` | Contar también la batería de los móviles |
| `updates` | `true` | Mostrar las actualizaciones |
| `ignore` | | Entidades que no se cuentan, con el resto de su aparato |
| `ignore_integrations` | | Servicios que no se cuentan, como `cast` o `tuya` |

Un aparato cuenta como caído cuando le falta el 80 % de sus datos o más.

## Internet y wifi

| Todo bien | Zonas caídas | Sin Internet |
|---|---|---|
| ![Tarjeta de wifi con todo conectado](docs/wifi-bien.png) | ![Tarjeta de wifi con dos zonas que no responden](docs/wifi-zonas.png) | ![Tarjeta de wifi sin Internet](docs/wifi-sin-internet.png) |

Las capturas usan datos de ejemplo.

- El camino de Internet al router y al wifi, con puntos que corren mientras hay conexión.
- Cada zona dice si responde y en cuánto tiempo, con sus cortes de las últimas 24 horas.
- **Compartir el wifi** enseña un código QR. Lleva la clave, así que solo sale al pedirlo y se esconde al minuto.
- Un sensor sin datos se dice; no se da por conectado.

### Configuración

```yaml
type: custom:wifi-card
internet: binary_sensor.conexion_a_internet
router: binary_sensor.router
zones:
  - entity: binary_sensor.wifi_salon
    name: Salón
  - entity: binary_sensor.wifi_jardin
    name: Jardín
devices:
  - binary_sensor.antena_zigbee
qr: image.wifi
```

| Opción | Qué es |
|---|---|
| `internet` | Sensor que dice si hay Internet |
| `router` | Sensor de conexión del router |
| `zones` | Puntos de wifi. Hace falta `router` o al menos una zona |
| `devices` | Otros aparatos de la red |
| `qr` | Entidad `image` con el código QR del wifi |
| `name` | Título de la tarjeta |

Sirven los sensores de conexión de integraciones como Uptime Kuma o Ping.

## Calendario

| El mes | Un día | Añadir una cita |
|---|---|---|
| ![Tarjeta de calendario con el mes](docs/calendario-mes.png) | ![Tarjeta de calendario con las citas de un día](docs/calendario-dia.png) | ![Tarjeta de calendario añadiendo una cita](docs/calendario-nueva.png) |

Las capturas usan datos de ejemplo.

- Arriba, lo próximo y cuánto falta. Si es hoy, la hoja del calendario se mueve; mientras dura, late y se llena una barra.
- Cada cita lleva color y dibujo según su título: médico, cumpleaños, viaje, pagos, colegio, comidas y deporte.
- Tocar un día enseña sus citas; tocar una cita, su lugar y sus notas.
- **Añadir** sale solo si el calendario permite crear citas. Para cambiarlas o borrarlas, usa el panel Calendario de Home Assistant.

### Configuración

```yaml
type: custom:calendario-card
calendars:
  - entity: calendar.familia
    name: Familia
  - entity: calendar.trabajo
    name: Trabajo
    color: "#38bdf8"
```

| Opción | Por defecto | Qué es |
|---|---|---|
| `calendars` | | Calendarios que se juntan. Obligatorio |
| `name` | `Calendario` | Título |
| `max_items` | `4` | Citas a la vista en «Después» |
| `days` | `60` | Días por delante que se miran |
| `add` | `true` | Botón **Añadir** |
| `end_time` | `true` | Con `false`, solo la hora de inicio |
| `notes` | `false` | Lugar y notas siempre a la vista, sin tocar la cita |
| `theme_colors` | `false` | Con `true`, usa los colores del tema de Home Assistant en vez del azul noche |

`color` pinta todas las citas de ese calendario del mismo color, en lugar de según su título.

## Panel móvil

| De un vistazo | Con una tarjeta abierta |
|---|---|
| ![Panel móvil con un recuadro por tarjeta](docs/movil-cerrada.png) | ![Panel móvil con la calefacción abierta](docs/movil-abierta.png) |

Las capturas usan datos de ejemplo.

Cada recuadro resume una tarjeta. Un toque la abre completa debajo, con sus mandos; otro toque la cierra. Solo hay una abierta a la vez.

### Configuración

`cards` lleva las mismas tarjetas de esta colección, con su configuración de siempre:

```yaml
type: custom:movil-card
cards:
  - type: custom:camaras-card
    cameras:
      - entity: camera.entrada
        name: Entrada
  - type: custom:alarma-card
    entity: alarm_control_panel.casa
  - type: custom:clima-card
    entity: climate.salon
```

La cámara ocupa todo el ancho y renueva su imagen cada 15 segundos. Se configura en YAML.

## Pruebas

Con [Playwright](https://playwright.dev) instalado:

```bash
node test/piscina-card.test.cjs
node test/energia-card.test.cjs
node test/tiempo-card.test.cjs
node test/camaras-card.test.cjs
node test/clima-card.test.cjs
node test/ambiente-card.test.cjs
node test/luces-card.test.cjs
node test/dia-card.test.cjs
node test/alarma-card.test.cjs
node test/salud-card.test.cjs
node test/wifi-card.test.cjs
node test/calendario-card.test.cjs
node test/movil-card.test.cjs
```

## Licencia

[MIT](LICENSE)
