# D·E Estudio · demostración

La versión desplegable contiene 84 ejercicios de cálculo en siete temas. Los documentos y bancos originales permanecen fuera de dist. El simulacro reproduce la distribución solicitada como ejercicio de demostración, sin validez oficial.

## GitHub Pages

En un repositorio nuevo incluye únicamente el workflow, build.mjs, los archivos de primer nivel de public, scripts/generate_icons.py, backend y este README. Revisa qué archivos publicas en el repositorio, incluso si Pages los excluye. En Settings → Pages selecciona GitHub Actions. Al subir a main se genera y publica dist. También puedes ejecutar Pages desde Actions. Todas las rutas son relativas.

Para probar en localhost ejecuta `node build.mjs` y luego `python -m http.server 8000 --directory dist`. La compilación regenera dist. Para regenerar iconos instala Pillow y resvg-py y ejecuta `python scripts/generate_icons.py`.

En Safari abre la URL HTTPS, pulsa Compartir → Añadir a pantalla de inicio. Abre la aplicación instalada con conexión y espera a que termine la primera descarga. Cierra y vuelve a abrir en modo avión para verificar. Tras una actualización cierra todas las ventanas y vuelve a abrir. iOS puede liberar almacenamiento. Exporta copias regularmente.

## Sincronización personal opcional

1. Crea una hoja privada de Google Sheets. Copia su identificador entre /d/ y /edit.
2. En Extensiones → Apps Script pega backend/Code.gs. En Configuración del proyecto añade las propiedades de secuencia de comandos SHEET_ID con ese identificador y USER_CODE con un código aleatorio privado de al menos 16 caracteres.
3. Implementar → Nueva implementación → Aplicación web. Ejecuta como propietario y permite acceso a cualquier persona si tu cuenta lo admite. Autoriza y copia la URL terminada en /exec.
4. Guarda URL y código en Ajustes en cada dispositivo. Comprueba que aparece Sincronizado y que un ejercicio contestado llega a la pestaña Progreso. No edites esa pestaña. Al cambiar el script actualiza la implementación.

Un despliegue corresponde a una persona. Quien conozca el código puede leer y añadir progreso. Se guarda localmente y se envía por HTTPS. Evita equipos compartidos. Cambiar el destino copia allí el historial local. Se aplican las cuotas de Google. Cada intercambio recupera todo el historial, por lo que está pensado para uso personal.

La cola sync_outbox reintenta al volver a estar en línea, abrir la aplicación o recuperar el primer plano. Los identificadores evitan duplicados. Mantén los relojes ajustados. La sesión en curso y las preferencias son locales. Exportar copia historial y preferencias de estudio, sin credenciales ni sesión abierta. Importar combina historiales y restaura esas preferencias.

La preparación mide preguntas dominadas sobre el total. Un primer acierto domina una pregunta nueva. Tras fallar se exige la racha configurada, recalculada sobre el historial. En simulacros las preguntas en blanco cuentan como errores. Si Safari suspende la aplicación, la entrega por tiempo se procesa al regresar.
