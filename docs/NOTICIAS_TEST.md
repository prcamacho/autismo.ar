# Noticias automáticas y Reels de autismo.ar

## Alcance comprobado el 17/12/2026

El proceso se ejecuta en la PC con el modelo de voz B. La única tarea diaria activa es la de producción en el proyecto local de Codex, a las 03:00 de Argentina. Test sirve para verificar cambios, sin cron ni entregas a Meta. El sitio muestra el video correspondiente a cada nota. La comunidad conserva su revisión independiente.

- `scripts/noticias/fuentes.ts` consulta 23 portales municipales de 18 provincias mediante WordPress o la portada de Laboulaye. Usa HTTPS, orígenes fijos, tiempos de espera y un límite de respuesta. No sigue redirecciones a otros dominios. La lista es parcial y no abarca todavía todo el país.
- `editor.ts` acepta jornadas con fecha, hora, sede y propuestas, ampliaciones de la Hora Silenciosa y campañas municipales de controles por pirotecnia con línea gratuita explícita. Son reglas de extracción para esos formatos. No escribe consejos clínicos ni utiliza una API de texto paga. Contrasta datos con el detalle de la misma fuente primaria. El índice y esa página no constituyen fuentes independientes.
- Se omiten publicaciones sin localidad comprobada, de más de 45 días, vencidas, reprogramadas o sin evidencia suficiente. Antes de subir se vuelve a comprobar la página. Para agendas vigentes, `vigencia.ts` contrasta cada día la misma URL y puede retirar la versión editorial ante una cancelación o reprogramación explícita. Las fallas de red no son una cancelación. El vencimiento muestra el aviso de la web y oculta el reproductor. Una noticia externa de cancelación en otra URL puede pasar inadvertida. El retiro de la nota no borra las publicaciones de Meta.
- `ciclo.ts` cruza las claves y URLs con el historial del ambiente elegido antes del render. El día se calcula en Buenos Aires. Una clave por tema y lugar evita repetir la misma noticia en otra URL. Para jornadas incluye la fecha, la sede y el comienzo. CABA se computa por separado. El máximo es dos por jurisdicción, cuatro para la provincia de Buenos Aires. Se permite publicar cero.
- `produccion.ts` invoca `output/social/guias/edicion/noticia.py` con cuatro escenas además de la apertura. El primer cuadro, la primera frase y los subtítulos ubican la provincia antes de la localidad. Se valida voz B de Supertonic 3, guion, duración y formatos. Al confirmar cada carga se verifican las huellas del MP4, portada y WebVTT descargados del depósito privado. Los entregables y registros locales están en `output/noticias/` o `output/noticias-test/`, fuera de Git.
- `publicar-test.ts` prepara el documento con el validador del editor, el catálogo geográfico y una referencia municipal. La función transaccional de `supabase/ops/noticias-test.sql` usa una identidad editorial bloqueada para ingreso y sin moderación. Los roles anónimo y autenticado no pueden invocarla. El historial tiene RLS sin políticas para clientes. Se valida la visibilidad y la versión como lector anónimo después de publicar.
- `src/features/articles/news-media.ts` verifica origen y host del ambiente, artículo visible, versión vigente y pertenencia al registro antes de leer archivos de `noticias` o `noticias-test`. La ruta de video solo transmite tres nombres permitidos, incluidas solicitudes parciales. El lector nunca recibe la clave de almacenamiento. La web admite control manual, subtítulos, reproducción integrada en móvil y lectura del artículo aunque falle el video. Test conserva su política de no indexación.

## Ejecución

Desde la raíz con Node 22, dependencias de npm instaladas, Python 3.12, FFmpeg, FFprobe, OpenGL 3.3 y las dependencias de [edición](../output/social/guias/edicion/README.md). Mantener localmente la carpeta `supertonic-3` con la licencia, los archivos ONNX y ambos estilos F4 y F5. No incluir los pesos en Git. Ningún comando de esta sección requiere los permisos de Meta.

```powershell
node --import tsx scripts/noticias/ciclo.ts --buscar
node --import tsx scripts/noticias/ciclo.ts --preparar
node --import tsx scripts/noticias/ciclo.ts --publicar-test
```

Los tres comandos son de preparación y prueba. El último publica en test usando solo `.env.exchanges-test.local`, con presupuesto de correo cero. Las migraciones aisladas `supabase/ops/noticias-test.sql` y `noticias-test-retiro.sql` corresponden a `hmpqojhurrtujbcakzkv`. La primera ejecución real del 17/12 encontró 41 resultados y publicó tres notas en test. La repetición seleccionó cero.

## Producción

El único comando que habilita las escrituras públicas es `node --import tsx scripts/noticias/ciclo.ts --publicar-produccion`. La PC debe estar conectada y la aplicación de escritorio abierta para la tarea programada. Las credenciales son locales y no se envían al chat. El programa valida el proyecto de producción `godvlfhhnyzgoklbnwqs` y el dominio `https://autismo.ar`. Lee la configuración pública de `.env.local` y la autorización del servidor desde `.env.exchanges-production.local`. Solo corresponde aplicar una vez `supabase/ops/noticias-produccion.sql` a esa base. La firma dedicada es «autismo.ar · Noticias». La base de test usa otras funciones, registro, depósito y autor.

Cada ambiente conserva sus propios archivos en `output/noticias/` o `output/noticias-test/`. Si el guion y las huellas coinciden se pueden aprovechar los medios ya generados en el ensayo. La publicación y los enlaces se generan nuevamente con el origen correspondiente. La entrega a Instagram y Facebook consulta la visibilidad del artículo y el video antes de publicar, y registra el resultado por red en `redes.json`. Reutiliza `scripts/redes.ps1` con autorización de página protegida por Windows. Nunca usar el perfil personal. No hay automatización de WhatsApp.

## Control de publicación y autorización

El 17/12/2026 las tres notas de Córdoba, Salta y Mendoza quedaron públicas con sus videos, portadas y subtítulos. La comprobación del dominio devolvió los archivos por separado y, en la segunda lectura de los videos, los fragmentos exactos solicitados. El índice de artículos admite indexación. Las notas individuales mantienen la regla general de exclusión de buscadores. El control de duplicación de producción encontró las tres publicaciones entre 74 resultados de 23 fuentes y seleccionó cero. En la primera edición, Meta informó una autorización vencida antes de publicar. Comprobar por separado los enlaces sociales.

La tarea local del proyecto usa la carpeta de edición original y requiere la sesión de Windows con las credenciales. Ante envíos pendientes, se consulta la autorización una vez por ciclo. El código 190 detiene ambas redes y conserva las notas de la web. Los demás errores se aíslan por destino cuando es posible. Las agendas solo se entregan a las redes antes de la fecha del evento y con verificación en el ciclo actual. El primer despliegue no confirma futuras ejecuciones programadas.

Para reautorizar, extender el permiso de usuario en la herramienta de la app de Meta y usar `node --import tsx scripts/conectar-meta.ts --larga-duracion`. Solo la persona administradora debe pegar ese permiso en el formulario privado de un uso de esta PC. La verificación de la app, el tipo de acceso, la página y los vencimientos se hace contra Graph. El token de usuario no se persiste. Solo el de página sin fecha de vencimiento fija llega al control de ambas cuentas y al cifrado de Windows. La revocación o un cambio de permisos puede invalidarlo. Referencia de [Meta](https://developers.facebook.com/documentation/facebook-login/guides/access-tokens/get-long-lived).

## Operación y recuperación

Para pausar crear un archivo vacío `pausa` en la raíz de salida del ambiente correspondiente. Renombrarlo para reanudar. Revisar el registro JSON por ejecución, sus fallas y las carpetas por clave. Si se interrumpe la conexión después de registrar una nota, `recuperar.ts` reconstruye su entrega local a partir del historial y del guion. Ante un estado pendiente en Meta conservar las marcas y verificar la publicación por red antes de actuar. Un ciclo sin candidatas válidas no crea artículos. Un intento simultáneo no debe retirar el bloqueo `en-curso`. Si la PC se reinicia, comprobar primero que el proceso identificado en ese archivo terminó.

Si falla la red, repetir el ciclo tras restablecerla. La carga no sobrescribe objetos. Se verifica su contenido antes de reutilizarlos. Un artículo retirado o una clave con contenido diferente no se republican automáticamente. Si la publicación se interrumpe antes de confirmar, los medios pueden quedar privados sin artículo. Comparar siempre historial y archivos antes de decidir una limpieza. Una falla en una página remota se comprueba también sobre la web, además del registro del proceso.

```powershell
node --import tsx --test tests/noticias-editor.test.ts tests/noticias-publicar.test.ts
python output/social/guias/edicion/test_noticia.py
```
