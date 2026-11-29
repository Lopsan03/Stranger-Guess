# Stranger Guess — juego en familia

La aplicación está en español de México. Abre **Una pregunta + reflexión** para jugar con las preguntas de la reunión. **Juego clásico** conserva las rondas de preguntas variadas, también en español.

## Preguntas predeterminadas

1. **Para responder:** ¿Qué es algo que te da ilusión aprender, hacer o volver a vivir?
2. **Para conversar:** ¿Quieres compartir el porqué y cómo planeas hacerlo en 2027, y cómo podemos apoyarte?

Estas preguntas aparecen al crear cada sala. Puedes editarlas para una ocasión particular o usar **Restaurar preguntas de la familia**. El tiempo inicial es de **3 minutos**, como en el dibujo; puedes elegir 1, 3 o 5 minutos. La conversación no tiene cronómetro.

## Cómo jugar

1. Abre https://stranger-guess.vercel.app en la computadora conectada a la televisión.
2. Elige **Una pregunta + reflexión**, revisa las dos preguntas y pulsa **Crear sala familiar**.
3. Cada jugador escanea el QR con su celular, elige **Buscar sala**, escribe su nombre y entra al juego.
4. Cuando estén todos, el anfitrión pulsa **Comenzar pregunta**. Se necesitan al menos dos jugadores.
5. Todos escriben una respuesta. El juego avanza cuando todos respondan o se agote el tiempo. Después se adivinan **todas** las respuestas, una por una; cada votación termina cuando todos los demás voten o venza el contador.
6. Solo después de adivinar todas se revela el autor y una gráfica de barras verticales de colores. Los resultados no tienen cronómetro: el anfitrión pulsa **Continuar a la reflexión**. Con más de seis personas, **Más jugadores** permite recorrer la gráfica sin reducir los nombres.
7. Aparece la pregunta para conversar. La persona comparte su experiencia en voz alta; no escribe otra respuesta en el celular.
8. Cuando termine de hablar, el anfitrión pulsa **Siguiente persona** para ver el resultado y la reflexión de esa persona. Al terminar la última participación, pulsa **Terminar conversación**. El repaso final muestra una sola respuesta por página.

Consulta [TESTING.md](TESTING.md) para probar todo el recorrido.

Para reuniones de hasta **24 jugadores**, usa **Una pregunta + reflexión**. Espera a que entren todos antes de comenzar. La televisión aprovecha el ancho disponible, también en 4K. Usa pantalla completa y zoom al 100 %. En el celular, desplázate para encontrar todos los nombres. Firebase debe tener cuota disponible para recibir respuestas y votos.

## Ejecutar en tu computadora

Requiere Node.js 22 o posterior. En PowerShell:

```powershell
cd C:\Users\david\Stranger-Guess
npm.cmd ci
npm.cmd run dev
```

Para conectar celulares en la misma red wifi, abre en la computadora la dirección **Network** que imprime Vite antes de crear la sala. Un QR generado desde localhost no funciona en otro dispositivo. Usa la dirección pública para jugar por internet.

La configuración de Firebase está en `firebase-applet-config.json`. Producción utiliza el proyecto **Family** (`family-4428b`), con plan Spark, autenticación anónima y Firestore. Después del cambio de proyecto, recarga todos los dispositivos y crea una sala nueva; los códigos del proyecto anterior no se transfieren. No hace falta una clave de Gemini. Mantén abierta y activa la pantalla del anfitrión.

## Verificación automática

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run build
```

Las pruebas de navegador usan Chrome. Inicia los emuladores y el servidor de pruebas según [TESTING.md](TESTING.md), para no consumir la cuota de producción:

```powershell
$env:LIVE_GAME_TEST='1'
$env:TEST_BASE_URL='http://127.0.0.1:3001'
npm.cmd run test:browser
```

Las capturas se guardan en `test-results/`. Algunas pruebas adelantan el vencimiento de las etapas para ahorrar tiempo; otra espera un minuto real con esa opción seleccionada.

## Publicación y límites actuales

Vercel producción sigue la rama `main`, compila con `npm run build` y publica `dist`. `vercel.json` permite abrir directamente las rutas de sala y jugador.

- Los cambios de etapa requieren que el navegador del anfitrión siga abierto. Al recargar, se recupera la etapa guardada. Los dispositivos deben tener la hora automática.
- Las reglas actuales de Firestore permiten leer y escribir datos a usuarios con autenticación anónima. Los controles de la interfaz evitan errores normales, pero no impiden que un cliente modificado manipule el juego. Se necesitan reglas de servidor más estrictas para partidas públicas con desconocidos.
- El modo clásico conserva su motor original; las transacciones del nuevo modo se aplican a las salas de reflexión.
