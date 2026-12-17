# Guías y primer uso

Ver el [mapa del proyecto](../README.md#mapa-del-proyecto) y [DEC-013](./DECISIONES.md#dec-013--guías-públicas-y-ayuda-cuando-faltan-resultados). Esta revisión del 17/12/2026 cubre el acceso a información, la búsqueda, el aporte de recursos y la recuperación de formularios.

## Qué debería poder hacer una persona que llega por primera vez

- Entrar a Guías desde el menú, la portada u Orientación sin tener cuenta. En `/recursos`, elegir entre primeros pasos, escuela, CUD, turnos y cobertura, o comunicación cotidiana. Cada guía ofrece pasos, un ejemplo y enlaces para comprobar la información.
- Explorar el Directorio sin conocer el nombre de una especialidad. Si escribe un servicio, debe elegirlo entre las sugerencias o borrar el texto para ver todos. Si faltan resultados, puede ampliar la zona conservando el servicio o leer una guía relacionada. Una lista vacía solo describe los registros de este portal.
- Entender qué se necesita para aportar antes de identificarse. La vista previa es opcional. Una vez dentro, comprobar posibles duplicados y completar los datos en tres grupos. Los campos secundarios se despliegan si tienen datos o requieren corrección. Una propuesta queda sujeta a revisión.

## Si cambia la versión mientras se completa un formulario

Next.js usa el identificador del despliegue de Railway para detectar versiones distintas al navegar. En formularios que usan `useRecoverableAction`, si Next.js rechaza una acción desconocida, se bloquea el reenvío y se lleva el foco al aviso. Se conservan los campos en el documento abierto. No se guarda una copia en el dispositivo ni se repite la escritura.

1. Dejar abierta la pestaña con el aviso. En búsquedas, abrir «Mis publicaciones» para comprobar el estado actual.
2. Si hace falta, abrir la versión actual en otra pestaña y pasar los datos manualmente. Revisar los campos antes de enviar.
3. Cerrar la primera pestaña después de comprobar el resultado.

El mecanismo requiere que la página ya contenga la corrección y se haya cargado JavaScript. No recupera una pestaña cerrada, una recarga ni un formulario ya desmontado por una pantalla de error. Las redirecciones y otros errores siguen su tratamiento habitual.

## Cómo mantener y comprobar las guías

- Revisar los textos y enlaces en `src/features/guides/guides.ts`. Confirmar que cada fuente respalda ese paso y su jurisdicción, en especial al cambiar turnos, requisitos y canales de Salta. Distinguir ejemplos de requisitos. Actualizar la fecha de consulta después del cotejo. Una respuesta HTTP correcta por sí sola no acredita vigencia.
- Mantener las rutas y su relación con las categorías en `src/features/guides/topics.ts`. Verificar enlaces desde portada, Orientación y resultados, además de `tests/guides.test.ts` y `tests/indexing.test.ts`. Solo producción admite indexar estas páginas.
- Repetir la prueba de recuperación con dos compilaciones distintas en el entorno aislado. Dejar un aviso completo sin enviar entre versiones y comprobar que ante una acción desconocida persisten los campos, se deshabilita el envío y se puede abrir la versión actual sin perder la anterior.

## Alcance del ensayo del 17/12/2026

Se revisaron 19 enlaces oficiales. Pasaron 107 pruebas automatizadas, tipos, lint y compilación aislada. En navegador se comprobaron 13 rutas o variantes públicas en cuatro tamaños, 320 y 1440 px en oscuro, 390 y 1366 px en claro. Se controlaron el ancho horizontal, el encabezado principal y los enlaces de lectura, con inspección visual de pantallas seleccionadas.

Con tres cuentas de ensayo y una visita anónima se probaron el ingreso, los avisos de búsqueda y disponibilidad, la moderación, el contacto privado, los mensajes y la publicación y retirada de un artículo. Se comprobó el formulario de aporte con validación y rechazo de versión sin agregar una ficha ficticia al Directorio. Se reprodujo el rechazo de un aviso entre dos compilaciones independientes con una respuesta 409. El contenido seguía en la pestaña original y la nueva abrió el formulario actualizado.

Es una evaluación técnica y de recorrido. Queda pendiente observar a personas que usan el portal por primera vez y medir si encuentran una respuesta o completan un aporte sin ayuda.
