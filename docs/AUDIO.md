# Audio

El juego usa los 28 sonidos de `public/assets/audio/`. La asignación y los ajustes están en [`src/audio/bank.ts`](../src/audio/bank.ts); qué evento dispara cada señal, en [`src/audio/cues.ts`](../src/audio/cues.ts).

## Qué suena y cuándo

Los nombres van sin el prefijo `aud_sound_`.

| Jugador | Cuándo |
|---|---|
| `sword_light` | Al lanzar el tajo ligero |
| `sword_heavy` | Cuando baja la hoja del golpe fuerte (tras 0,32 s de preparación) |
| `parry`, `block`, `dodge`, `perfect_dodge` | Al lograrlos |
| `player_hit`, `guard_break` | Al recibir daño o romperse la guardia |

| Custodio de Cal | Cuándo |
|---|---|
| `alert` + `boss_intro` | Al detectar al jugador |
| `enemy_telegraph_slash` | Corte; el Revés, algo más agudo |
| `enemy_telegraph_thrust` | Estocada y Embestida |
| `enemy_telegraph_overhead` | Caída; la Hendidura, más rápido |
| `enemy_telegraph_sweep` | Barrido y Molinete |
| `enemy_telegraph_aoe` | Estallido; el Brote de cal, más agudo |
| `enemy_telegraph_feint` | En el momento del amago, no al empezar (delataría la finta) |
| `enemy_swing` | En cada golpe con la hoja |
| `enemy_impact_ground` | Hendidura, Caída, Estallido y Brote |
| `enemy_hit`, `poise_break` | Al recibir un golpe o romperse su Temple |
| `boss_footstep` | En cada apoyo al andar (dos por ciclo), más floja cuanto más lejos |
| `boss_phase_change` | Al pasar a la segunda fase |
| `boss_death` + `boss_victory` | Al morir; la resolución entra 2,4 s después |

| Exploración | Cuándo |
|---|---|
| `alert` | Un guardia te ve (sin la entrada del jefe) |
| `enemy_telegraph_*`, `enemy_swing`, `enemy_hit`, `poise_break` | Los guardias suenan como el jefe |
| `enemy_impact_ground` | Un guardia se desploma, se sella el umbral o se levanta la tranca |
| Vial (sintetizado) | Al tomar una reliquia |

| Música | Cuándo |
|---|---|
| `music_atrium` | Menú, Atrio antes de despertar al Custodio y, pasados 6 s, tras vencerlo |
| `music_boss_phase1` | Combate, primera fase |
| `music_boss_phase2` + `boss_phase2_ambience` | Combate, segunda fase |

Si el jugador cae, la música se apaga. Al reintentar, descansar o salir vuelve a la que corresponda.

Sin archivo todavía (sintetizados): muerte del Vigía, Tañido, Vial, Brasero y acción denegada. El golpe contra el jefe invulnerable reutiliza `block`, más grave.

## Comportamiento

- El aviso en curso se corta si el golpe ya no va a llegar: finta, Temple roto, Tañido o muerte.
- Ajustes: volumen maestro, de efectos y de música (70 % por defecto) y silenciar. En pausa la música baja.
- Nada suena antes de la primera pulsación o clic. La descarga empieza al arrancar, con los efectos por delante de la música.
- La música se repite cruzando el final con el principio, sin el silencio ni la cola del fundido de cada pista.

## Cambiar o añadir sonidos

- Sustituir un archivo con el mismo nombre (`.wav`, `.mp3` u `.ogg`); no hace falta tocar código.
- Para dar sonido propio a algo prestado o sintetizado, añadir `aud_sound_<señal>` con el nombre de la señal de `cues.ts` (por ejemplo `aud_sound_heal` o `aud_sound_enemy_telegraph_backslash`).
- Volumen, velocidad y punto de inicio de cada uno: `bank.ts`.

## Ajustes hechos sobre los archivos

No se han modificado los archivos; todo se aplica al reproducirlos.

- Se salta el silencio inicial de cada efecto.
- `alert` llega muy bajo (pico −23 dBFS): se amplifica 18 dB.
- `enemy_swing` empieza a 0,3 s para que el silbido caiga con el golpe.
- `boss_footstep` trae cuatro pisadas seguidas: se usa una cada vez.

## Medido y pendiente

- Grabando la salida del juego en una pelea completa con un bot (Chromium): pico −2,1 dBFS, sin saturar. Con el volumen por defecto los efectos quedan unos 7–13 dB por encima de la música.
- **Nadie ha escuchado la mezcla dentro del juego**: los niveles salen de medidas y conviene ajustarlos de oído.
- **Peso**: los WAV suman 70 MB (63 MB son música y ambiente) y se descargan en cada primera visita. Convertirlos a MP3 u OGG los dejaría en torno a la décima parte.
- Las pistas no se compusieron como bucle: el empalme no tiene huecos, pero se nota que la pieza vuelve a empezar.
