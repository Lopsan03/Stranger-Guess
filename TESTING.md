# Guía de pruebas

## Recorrido para la reunión familiar

Usa una computadora conectada a la televisión y al menos dos celulares. Para simular personas en una computadora, usa perfiles distintos del navegador; las pestañas normales comparten identidad.

1. Abre **Una pregunta + reflexión**. Confirma las preguntas:
   - ¿Qué es algo que te da ilusión aprender, hacer o volver a vivir?
   - ¿Quieres compartir el porqué y cómo planeas hacerlo en 2027, y cómo podemos apoyarte?
2. Verifica que el tiempo inicial sea **3 minutos**. Cambia una pregunta y pulsa **Restaurar preguntas de la familia**: debe volver al texto original. Al cerrar y crear otra sala también se recuperan los valores predeterminados.
3. Crea la sala. Comprueba el código y QR. En cada celular busca la sala, escribe un nombre y entra. El botón para comenzar debe estar desactivado hasta que haya dos jugadores.
4. Pulsa **Comenzar pregunta**. El contador debe empezar cerca de **3:00**, y la pregunta debe aparecer en televisión y celulares. La prueba rápida puede usar la opción de 1 minuto.
5. Envía respuestas distintas. Debe aparecer **Enviando…** mientras se guarda y una confirmación cuando termine. Si falla, debe conservar el texto y permitir reintentar. Recarga un celular: debe conservar su respuesta. Recarga la televisión: el contador no debe reiniciarse. Cuando todos respondan, debe avanzar sin esperar el resto del contador.
6. Comprueba que una respuesta aparezca sin nombre. Todos menos su autor votan una sola vez. Cuando todos voten (o termine el tiempo), aparece la siguiente respuesta. No debe aparecer ninguna gráfica hasta terminar todas las votaciones.
7. Al terminar las votaciones, comprueba que se muestre el autor y la gráfica vertical de colores sin cronómetro. Recarga la televisión: debe permanecer en resultados. Solo el anfitrión puede pulsar **Continuar a la reflexión**. Con 24 jugadores, recorre los cuatro grupos de seis barras; los ceros no deben mostrar altura. Los números representan votos recibidos, no aciertos ni puntuación.
8. Después aparece la pregunta para conversar. Confirma que no haya contador ni formulario para escribir otra respuesta. El autor habla con la familia en persona.
9. Espera más de un minuto y recarga: debe seguir en la misma conversación. Solo el anfitrión puede pulsar **Siguiente persona** para continuar.
10. **Siguiente persona** muestra el resultado y la reflexión de la siguiente persona. Pulsa **Terminar conversación** al final. Usa **Anterior** y **Siguiente** para repasar una respuesta por página.

## Casos adicionales

- Deja una respuesta en blanco: se omite, pero esa persona todavía puede votar.
- No envíes ninguna respuesta: debe aparecer un resultado vacío, sin bloquearse.
- Una persona nueva intenta entrar después de comenzar: se rechaza. Quienes ya estaban pueden volver a entrar.
- Abre la dirección de televisión en otro perfil: funciona como espectador y no puede avanzar la conversación.
- Prueba una imagen válida, una imagen demasiado grande y un tipo no permitido. Comprueba los mensajes en español.
- Para una familia de 24 personas, espera a que aparezca **Jugadores · 24** antes de comenzar. En cada votación habrá hasta **23 votos**: el autor no vota por su propia respuesta.
- En televisión usa **Pantalla completa** y zoom del navegador al 100 %. Revisa textos y botones en 1920 × 1080 y 1280 × 720. En celular puedes desplazarte hacia abajo para ver todos los nombres y las gráficas.
- En **Juego clásico**, crea una sala, conecta dos celulares, comienza y envía una respuesta. Las categorías, preguntas y controles también deben aparecer en español.

## Cobertura automatizada

Las pruebas verifican los valores predeterminados, la recuperación al recargar, votos duplicados, gráficas, conversación manual, ausencia de respuestas, rechazo de incorporaciones tardías y el recorrido básico del modo clásico. Una prueba espera un minuto real; las demás adelantan los vencimientos. Los registros de prueba se eliminan al terminar.

`tests/browser/large-group.spec.ts` abre 24 sesiones independientes de celular y una televisión. Prueba incorporaciones y respuestas simultáneas, avance anticipado, las 24 votaciones con 23 votos cada una (552 votos), resultados al finalizar todas las votaciones, conversaciones manuales y una respuesta por página. Verifica televisión en 4K, 1080p y 720p, ocupando más del 90 % del ancho, y celulares de 360 px sin desbordamiento horizontal. Esta cobertura corresponde al modo **Una pregunta + reflexión**.

### Pruebas aisladas, sin consumir la cuota real

Requiere Java 21 o posterior. En tres terminales, dentro del repositorio:

```powershell
# Terminal 1: Firebase local, proyecto ficticio
npx.cmd firebase-tools@15.37.0 emulators:start --only firestore,auth --project demo-stranger-guess --config firebase.test.json

# Terminal 2: aplicación conectada a los emuladores
$env:VITE_FIREBASE_EMULATOR='1'
$env:DISABLE_HMR='true'
npx.cmd vite --port 3001 --host 127.0.0.1

# Terminal 3: pruebas
$env:LIVE_GAME_TEST='1'
$env:TEST_BASE_URL='http://127.0.0.1:3001'
npx.cmd playwright test
```

El modo emulador solo funciona en desarrollo: la compilación de producción siempre utiliza Firebase real. No repetir pruebas masivas contra producción; consumen lecturas de todos los participantes. Si Firebase responde `resource-exhausted` / `Quota exceeded`, revisar la cuota en su consola. Una publicación en Vercel no restablece esa cuota.

La compilación puede mostrar un aviso por el tamaño del archivo JavaScript. La auditoría previa detectó dependencias pendientes de actualizar en las cadenas de Firebase para Node y Express; no se realizó una actualización incompatible forzada.
