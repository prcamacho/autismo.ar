# Prueba funcional y de usabilidad de autismo.ar

**16 de diciembre de 2026 · Versión local `1c35323` · Chrome 159 · Supabase de ensayo**

**El recorrido principal se pudo completar.** Una persona publicó una búsqueda, otra ofreció disponibilidad y una tercera revisó ambas publicaciones. Después de aceptar el contacto, las dos primeras pudieron conversar. También se publicó, leyó y retiró un artículo. Corregiría primero los problemas que impiden terminar una tarea o dejan dudas sobre si se completó. Los cambios sugeridos siguen pendientes.

## Qué resulta fácil y dónde se pierde el hilo

- **Buscar apoyo** es la tarea más directa. La portada muestra la búsqueda en la primera pantalla del celular. Escribir «fono» alcanza para encontrar Fonoaudiología. Cambiar entre Directorio y Avisos conserva servicio y zona.
- **Publicar por primera vez** exige más orientación. Hay que distinguir la cuenta, la habilitación para participar, el perfil y el aviso. En el formulario largo, un mensaje genérico al pie puede obligar a revisar todos los campos.
- **Contactar** tiene una regla clara al abrir la conversación. La bandeja dificulta saber cuál abrir. En el ensayo, las dos conversaciones tenían el mismo título con fecha y hora al minuto, sin identificar el aviso.
- **Escribir un artículo** resulta directo. Se puede empezar por el título y el texto, previsualizar, guardar y retomar. El estado del borrador distingue el guardado del envío a revisión.

Es una evaluación de los recorridos observados. Faltan pruebas con personas que usen el sitio por primera vez para medir comprensión, tiempos y abandono.

## Problemas reproducidos

### Prioridad alta

1. **Una aclaración breve impide publicar.** En una búsqueda de Fonoaudiología en Rosario, completar los campos obligatorios y escribir «Solo lunes» en Aclaraciones. [El error al pie](./breve.png) conserva el texto y recibe el foco, pero no identifica el campo. Con una frase larga se publicó y con el campo vacío se guardó una edición. La [validación web](../../src/features/exchanges/validation.ts) admite de 0 a 1.500 caracteres. La [regla de base](../../supabase/migrations/202611170002_exchanges.sql) exige al menos 20 y la [adaptación posterior](../../supabase/migrations/20261119224728_normalized_service_catalog.sql) contempla el vacío. Alinear las reglas y probar 0, 1, 19 y 20 caracteres.
2. **Eliminar un aviso parece un error de permisos.** Se repitió con una búsqueda devuelta para corregir y con una oferta cerrada. Al confirmar, [la pantalla pide entrar con la cuenta creadora](./eliminada.png). La sesión seguía abierta y ambos avisos habían desaparecido. Volver a Mis publicaciones con confirmación explícita. Revisar la actualización del [formulario](../../src/features/exchanges/components/mutation-form.tsx) y el [estado sin publicación](../../src/app/busquedas/[id]/editar/page.tsx).
3. **La baja global es difícil de encontrar y queda sin confirmación visible.** Mi cuenta no la ofrece. En [Mis búsquedas y disponibilidad](../../src/app/busquedas/mis-publicaciones/page.tsx) solo aparece tras habilitar la participación. Al confirmar la baja de una cuenta de ensayo, la base registró una solicitud pero [la pantalla volvió a ofrecer habilitar la participación](./baja.png). Ofrecer la baja desde Mi cuenta y mantener visible el estado pendiente hasta que termine el proceso.
4. **El menú móvil se saltea con el teclado.** A 390 px, enfocar Abrir menú, pulsar Enter y después Tab. [El foco salta a Por dónde empezar dentro de la portada](./menu.png). Escape deja el menú abierto. Con clic se pudo navegar. Revisar el orden en la [cabecera](../../src/components/site-header.tsx), permitir recorrer los enlaces desde el botón y devolverle el foco al cerrar.

### Prioridad media

5. **El ingreso interrumpe la búsqueda.** En Soy profesional, buscar Fonoaudiología en Rosario y entrar desde el aviso de acceso. Al validar el código se llega a Mi cuenta. Retomar la consulta con sus filtros tras el [ingreso](../../src/features/auth/actions.ts).
6. **Se pierden filtros en dos recorridos.** En la portada, «Ver solicitudes de apoyo» conserva la zona y omite el servicio seleccionado. «Buscar» sí lo incluye. En el Directorio, seleccionar servicio, provincia y localidad y pulsar Profesionales antes de Buscar descarta los tres. Conservar la selección en los [atajos de portada](../../src/features/services/home-search-location.tsx) y [enlaces de categoría](../../src/app/directorio/page.tsx).
7. **La bandeja confunde los estados.** Una solicitud pendiente figura «En revisión», una [rechazada dice «Requiere cambios»](./rechazo.png) y una aceptada y después bloqueada sigue como «Aceptada». Al abrirla se aclara lo ocurrido y el bloqueo impide escribir. Distinguir los estados de contacto de los de moderación en la [bandeja](../../src/app/mensajes/page.tsx) y mostrar una referencia al aviso.
8. **Se ofrece cerrar un aviso pendiente.** En Editar publicación aparece «Cerrar publicación». [El servidor rechaza la acción](./cerrar.png) hasta que se revise. Mostrar solo las acciones permitidas en ese estado y explicar cómo retirar el aviso.
9. **La moderación del catálogo tiene un requisito oculto.** Con una cuenta moderadora nueva se pudieron aprobar perfiles y avisos. Al resolver una opción del catálogo, [se exige habilitar la participación](./catalogo.png) sin ofrecer dónde hacerlo. Funcionó después de ir a Mis búsquedas y disponibilidad y volver. Mostrar el paso previo en [Revisión del catálogo](../../src/app/catalogo/moderar/page.tsx).
10. **Dos localidades parecen idénticas.** En Por dónde empezar, elegir Salta y escribir Salta. [Aparecen dos opciones «Salta · Capital»](./salta.png). Es el hallazgo territorial ya registrado en el [mapa](../../README.md#mapa-del-proyecto). Verificar las entidades antes de cambiar los datos.

### Detalles de presentación

En un artículo de un párrafo sin resumen personalizado, [el texto se lee dos veces](./articulo.png). Conviene reservar el resumen automático para las tarjetas y para compartir cuando coincide con el cuerpo. La página 404 permite volver al inicio, pero carece de encabezado de nivel 1.

## Cobertura y evidencia

| Área              | Comprobación                                                                                                                                                                                                                                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cuenta            | Tres sesiones independientes con direcciones temporales de `example.invalid`. Formato de correo y código, ingreso, persistencia, cierre de las tres sesiones y acceso a mensajes tras salir.                                                                                                                             |
| Navegación        | Atajo al contenido, menú móvil, selección por teclado, temas al navegar y recargar, orientación con edad y zona, filtros avanzados, falta de coincidencias, biblioteca, proyecto y 404.                                                                                                                                  |
| Directorio        | Validación del formulario, importación de JSON anterior sin reutilizar el consentimiento y comprobación de duplicados. En PGlite se ejercitaron envío, corroboración, moderación, correcciones, conflictos, recuperación y reportes.                                                                                     |
| Avisos y perfiles | Participación, foto inválida y PNG sintético válido, aprobación y lectura del perfil, selección duplicada deshabilitada, reintento tras interrumpir la carga de localidades, publicación, edición, devolución, pausa, renovación, cierre y eliminación. La lectura anónima mostró la oferta y ocultó el pedido personal. |
| Contacto          | Solicitud, aceptación, mensajes en ambos sentidos, rechazo de otra solicitud, reporte, evidencia acotada, resolución, bloqueo y comprobación de que desaparece el envío.                                                                                                                                                 |
| Catálogo          | Pedido privado, rechazo con motivo, resolución con servicio existente y recuperación del aviso incompleto con su texto. Altas y sinónimos en pruebas locales.                                                                                                                                                            |
| Artículos         | Perfil de autor, vista previa, borrador recuperado tras navegar, revisión independiente, publicación, autor público, retiro y recuperación como borrador. Importación válida e inválida, deshacer, bloques, reordenamiento y agenda con fecha y fuente.                                                                  |
| Integraciones     | Los guiones de [Búsquedas](../../scripts/test-exchanges-integration.ts) y [Artículos](../../scripts/test-articles-integration.ts) pasaron contra la base aislada. Incluyeron permisos, fotos privadas, concurrencia, baja, versiones, agenda, metadatos, Cafecito y persistencia de la presentación de YouTube.          |

Pasaron **84 de 84 pruebas**, ESLint, TypeScript y la compilación con el [lanzador de ensayo](../../scripts/run-isolated-test.mjs). Turbopack necesitó crear el enlace local de Sharp fuera del sandbox de Windows.

Se midieron **136 combinaciones** de presentación en 34 casos de ruta y sesión, con dos temas y tamaños de 390 × 812 y 1366 × 855. Se comprobaron 17 casos anónimos, 13 de participante y 4 de moderación. Se conservó `noindex` y no hubo desborde horizontal. También se midieron portada y Directorio a 320 px. Son mediciones automáticas con inspección visual selectiva. Los errores de carga registrados corresponden a la ruta inexistente, al artículo retirado y al fallo territorial provocado. Chrome también advirtió sobre una hoja de estilos precargada sin uso inmediato.

## Datos y límites

Se reactivó únicamente `autismo-ar-test`. Las [cuentas de interfaz](../../scripts/test-ui-fixtures.ts) se crearon en ensayo y se usaron códigos generados sin envío de correo. La base tenía 0 usuarios y 33 servicios al inicio. Tras la limpieza se verificaron 33 servicios y 0 usuarios, miembros, perfiles, avisos, conversaciones, mensajes, bloqueos, reportes de contacto, solicitudes de catálogo, bajas pendientes, fotos, autores, artículos, versiones y borradores. Se eliminó el archivo local con códigos. La limpieza manual de las cuentas de prueba impide atribuir la baja final al proceso programado.

Quedan fuera de esta comprobación la entrega real del correo y el alta desde una casilla, la web desplegada, los dispositivos físicos, otros motores de navegador, lectores de pantalla, reproducción externa, pagos, portapapeles, envío de notificaciones y ejecución programada del mantenimiento. Las fichas comunitarias se conservan tras eliminar la cuenta. Por eso se evitó completar ese envío en la base compartida de ensayo. No se modificó producción.
