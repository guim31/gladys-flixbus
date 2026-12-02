# FlixBus

Los próximos autobuses FlixBus de sus estaciones en Gladys: hora de salida, cuenta atrás, autobuses
en la próxima hora y plazas libres, con un widget del panel, disparadores y una acción de escena.
Todo procede de la API pública del sitio de FlixBus: sin cuenta ni clave.

> **API no oficial.** Esta integración lee la misma API pública que el sitio de FlixBus. No está
> documentada ni soportada por FlixBus y puede cambiar sin previo aviso. Esta integración no está
> afiliada a FlixBus ni a Flix SE.

> **Horarios previstos, no tiempo real.** Sin clave, FlixBus publica los horarios y las plazas
> libres, pero **ni los retrasos ni las cancelaciones**: la integración muestra las horas previstas.
> Un autobús cancelado simplemente desaparece de los horarios.

## Qué obtiene

- Un dispositivo por estación de autobuses seguida, con una a cinco ciudades de destino: minutos
  hasta el próximo autobús y hasta el siguiente, el próximo autobús y su estación de llegada, los
  autobuses que salen en la próxima hora y las plazas libres del próximo.
- Un widget del panel con los próximos autobuses, coloreados según las plazas libres.
- Dos disparadores de escena: «Hora de salir» (un autobús sale en 5 a 60 minutos) y «Autobús
  completo».
- Una acción de escena que da los próximos autobuses como números y como frase para un mensaje o un
  altavoz.

## Requisitos

- Gladys Assistant 5.3.0 o posterior.
- Acceso a Internet desde Gladys (la API es `global.api.flixbus.com`).

## Instalación

En Gladys, abra **Integraciones → Instalar desde GitHub** y pegue la dirección del repositorio:
`https://github.com/guim31/gladys-flixbus`.

## Configuración

### Ajustes

- **Idioma de los textos**: idioma de los nombres de las funciones (fijados al crear un dispositivo)
  y de los textos enviados a sus escenas. Francés por defecto.
- **Intervalo de actualización**: frecuencia de lectura de FlixBus, 10 minutos por defecto (5, 10, 15
  o 30). Las cuentas atrás avanzan cada minuto entre lecturas, sin ninguna petición.

### Seguir una estación

FlixBus solo muestra los autobuses de un trayecto (de una ciudad a otra), no todo el panel de una
estación: cada estación se sigue **hacia una o varias ciudades de destino**.

1. Ejecute **Buscar una estación** con el nombre de una ciudad (`Toulouse`): muestra sus estaciones.
2. Ejecute **Seguir una estación** con el nombre completo de la estación (`Paris (Bercy Seine)`) y
   una ciudad de destino (`Lyon`). Una ciudad con una sola estación puede escribirse por su nombre.
3. Vuelva a ejecutar **Seguir una estación** con la misma estación y otra ciudad para añadir un
   destino (cinco como máximo). El dispositivo sigue siendo el mismo.
4. Cree el dispositivo en la pestaña **Descubrir** de la integración.

### Eliminar, consultar el estado

- **Dejar de seguir una estación** con un destino elimina ese destino; sin destino, elimina toda la
  estación. Su dispositivo permanece en Gladys hasta que lo elimine.
- **Estado** muestra las estaciones seguidas, sus destinos y la última lectura de FlixBus.

## Dispositivos

Cada estación seguida da un dispositivo llamado `FlixBus · <estación>`:

| Función                           | Valor                                                |
| --------------------------------- | ---------------------------------------------------- |
| Próximo autobús                   | minutos de espera (1440 si no hay autobús previsto)  |
| Autobús siguiente                 | minutos hasta el autobús posterior                   |
| Próximo autobús y destino         | `18:15 → Lyon (Gerland)`, en la hora de la estación  |
| Autobuses en la próxima hora      | número de autobuses que salen en los próximos 60 min |
| Plazas libres del próximo autobús | plazas que FlixBus aún vende, 0 si está completo     |

Cuentan todos los autobuses de los destinos elegidos, conexiones incluidas. Un autobús que sirve a
dos de sus destinos cuenta una vez.

## Widgets del panel

**Próximos FlixBus**: los próximos autobuses de una estación, una fila por autobús con su hora,
estación de llegada, cuenta atrás, plazas libres y transbordos. Verde con plazas, naranja por debajo
de 5 plazas, rojo si está completo. El número de filas, la leyenda y los autobuses completos se
ajustan en los ajustes del widget.

## Disparadores de escena

- **Hora de salir**: un autobús sale de una estación seguida en el número de minutos elegido (5 a
  60), una vez por autobús y por umbral.
- **Autobús completo**: un autobús que aún tenía plazas pasa a estar completo, una vez por autobús.

Ambos dan como variables la estación, el destino, la estación de llegada, la hora de salida, los
minutos de espera, las plazas libres y los transbordos. Nada se dispara en la primera lectura tras
un arranque.

## Acciones de escena

**Obtener los próximos autobuses** da, para una estación seguida: una frase («Próximo FlixBus desde
Paris (Bercy Seine): 18:15 hacia Lyon (Gerland), en 12 min, 40 plazas libres, luego 21:15 hacia Lyon
(Gerland).»), el destino, la estación de llegada y la hora del próximo autobús, los minutos hasta él
y hasta el siguiente, sus plazas libres, `sold_out` (1 o 0) y los autobuses en la próxima hora.

## Ejemplos de escenas

- A las 7:45 entre semana, **Obtener los próximos autobuses** y enviar la frase a su teléfono.
- **Hora de salir** a 30 minutos: anunciarlo en un altavoz y encender la luz de la entrada.
- **Autobús completo** en la estación de la que sale: un mensaje para comprar otro billete a tiempo.

## Datos, actualización y cuotas

- Una búsqueda de trayectos por destino en cada actualización (una segunda para el día siguiente
  cuando quedan menos de tres autobuses hoy), compartida por las estaciones de una misma ciudad. Con
  el intervalo por defecto y dos destinos: unas 12 peticiones por hora.
- FlixBus no publica ninguna cuota para esta API: se lee con moderación. El intervalo no baja de 5
  minutos.
- Guardado en `/data`: solo las estaciones seguidas y sus destinos. Ningún dato personal, ninguna
  cuenta.

## Solución de problemas

- **«Varias estaciones coinciden»**: escriba el nombre completo de la estación tal como lo muestra
  **Buscar una estación**.
- **«Ningún autobús previsto»**: no hay autobús hacia sus destinos desde esta estación hoy ni
  mañana, o el trayecto no existe desde esta estación.
- **«No se puede leer FlixBus»**: la API no responde o responde con un error. Las cuentas atrás
  siguen con los últimos horarios y la integración lo reintenta en cada actualización.

## Límites

- Ni retrasos ni cancelaciones: FlixBus solo los publica con una clave de API.
- Solo FlixBus: BlaBlaCar Bus no tiene API pública propia.
- Desarrollada sin acceso a una API oficial ni cuenta FlixBus: sus comentarios son bienvenidos.

**Frente a la integración Transitous (salidas)**: Transitous lee los horarios abiertos (GTFS) de
muchos operadores, FlixBus y BlaBlaCar Bus incluidos, y muestra todo el panel de una parada con
tiempo real cuando el operador lo proporciona. Esta integración solo cubre FlixBus, por trayecto, y
añade lo que Transitous no tiene: las plazas libres, los autobuses completos y su disparador.

## Créditos

Datos © FlixBus (Flix SE), leídos de la API pública de su sitio. Esta integración no está afiliada a
FlixBus.
