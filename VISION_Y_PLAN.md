# autismo.ar — Visión y plan vivo

> Última actualización editorial: 17 de noviembre de 2026 (bases migradas y pruebas remotas de Búsquedas y Artículos aprobadas; preparación previa a [PR #10](https://github.com/prcamacho/autismo.ar/pull/10), que registra el estado resultante). Los estados operativos conservan sus fechas y deben contrastarse con la documentación de operación. Este documento orienta el producto y el trabajo de futuras personas e inteligencias artificiales. Es una propuesta evolutiva: las decisiones pueden cambiar y deben actualizarse aquí cuando cambien.

## 1. Para qué existe

Facilitar el acceso a información y recursos sobre autismo en Argentina. Un espacio para personas autistas, familias y profesionales, desde la infancia hasta la adolescencia y la vida adulta, con recursos nacionales, provinciales y locales.

La presentación pública se centra en este propósito y su utilidad, sin atribuir la creación del proyecto a familias ni a organizaciones. El tono es neutral, claro, cálido y sobrio; no presupone respaldo institucional ni autoridad clínica. Las personas autistas tienen voz propia y familias y profesionales tienen lugar como destinatarios y participantes. Las referencias a familias se mantienen cuando describen necesidades o iniciativas específicas, sin convertirlas en la identidad de todo el sitio.

La comunidad aporta información, propone correcciones y ayuda a comprobarla, con una dinámica inspirada en las contribuciones de Google Maps. El objetivo es reducir progresivamente la intervención administrativa mediante buenas herramientas y colaboradores confiables. No se presupone que una plataforma comunitaria pueda funcionar sin moderación, especialmente al comenzar.

El proyecto nace sin un directorio propio ni contenido comunitario cargado. El 17 de diciembre de 2026 se incorporaron a la Biblioteca cinco guías con fuentes oficiales para orientar las primeras consultas, la inclusión escolar, el CUD, la búsqueda de profesionales y la comunicación cotidiana. La escuela de Ian continúa como proyecto independiente. Su integración se eliminó del código de autismo.ar por decisión del responsable. Posteriormente se retiró su servicio alojado. Se conserva su repositorio y no se modificaron datos del dispositivo.

## 2. Principios que deben guiar las decisiones

- **Utilidad concreta:** encontrar ayuda cerca, entender un trámite o descubrir un recurso debe ser sencillo.
- **Participación con trazabilidad:** saber de dónde viene un dato, cuándo se revisó y qué se corrigió.
- **Todas las edades:** contemplar niños, adolescentes y adultos, así como transiciones entre etapas.
- **Voz propia:** dar participación a personas autistas, además de familiares y profesionales. No hablar siempre en su nombre.
- **Independencia partidaria:** evitar propaganda y disputas partidarias. Informar derechos, organismos y beneficios con fuentes no constituye propaganda.
- **Accesibilidad:** diseño legible y predecible, navegación con teclado, foco visible, contraste suficiente y movimiento reducido. Cada sección y función debe contemplar modo claro y oscuro, respetando la preferencia de la persona.
- **Privacidad por defecto:** no exigir publicar diagnósticos ni información íntima para participar.
- **Honestidad:** distinguir dato corroborado, experiencia personal, contenido pendiente de revisión y anuncio pago.
- **Crecimiento gradual:** habilitar funciones cuando existan condiciones técnicas y humanas para sostenerlas.

## 3. Cómo se organiza la información

### Alcance territorial

Un recurso puede tener alcance nacional, provincial o local. La selección de provincia y localidad ayuda a ordenar lo relevante, pero no debe impedir consultar recursos nacionales ni explorar otras ubicaciones.

Las provincias y localidades serán entidades con identificadores estables. La búsqueda debe admitir localidades homónimas y presentar su provincia. CABA necesita una representación coherente dentro de las jurisdicciones; los barrios u otras subdivisiones se incorporarán si aportan utilidad.

### Una ficha, varias formas de encontrarla

Decisión del 19/11/2026, implementada primero en test: un catálogo compartido normaliza los servicios de búsquedas, publicaciones y fichas profesionales. El buscador propone nombres para seleccionar y distingue «Busco apoyo» de «Soy profesional». Las opciones faltantes se solicitan y revisan; no se equiparan automáticamente a prestaciones del nomenclador. Alcance, lista inicial y estado en [CATALOGO_SERVICIOS.md](./docs/CATALOGO_SERVICIOS.md) y DEC-009. La promoción a producción fue autorizada el 21/11/2026; la [PR #14](https://github.com/prcamacho/autismo.ar/pull/14) registra el resultado operativo.

Cada entidad real tiene una ficha canónica. Un centro con varias terapias aparece en múltiples categorías sin duplicarse. Las sedes y sus horarios se modelan por separado cuando corresponda.

Un beneficio nacional tendrá una guía nacional y, si hace falta, instrucciones o contactos locales vinculados. No se copiará toda la guía en cada provincia. Antes de crear fichas se sugerirán posibles coincidencias; deberá existir una forma de proponer la unión de duplicados.

Los recuentos futuros expresarán cuántos profesionales o recursos están **registrados en el sitio** para un lugar. No se presentarán como un censo completo de los servicios disponibles.

## 4. Qué queremos que las personas encuentren

| Área                   | Contenido previsto                                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Salud y terapias       | Neurólogos, otros profesionales, centros de terapia, especialidades, sedes, contacto, horarios y modalidades de atención. |
| Educación              | Escuelas, apoyos educativos, orientación y experiencias familiares.                                                       |
| Movilidad              | Transportes, accesibilidad, servicios y orientación sobre beneficios de viaje.                                            |
| Derechos y trámites    | Subsidios, prestaciones, beneficios, viajes y otros apoyos, con fuente, alcance y fecha de revisión.                      |
| Vida cotidiana         | Actividades, apoyos para distintas edades, autonomía y recursos prácticos.                                                |
| Comunidad y contención | Grupos de ayuda, redes de familias y servicios profesionales de apoyo y atención de crisis.                               |
| Hospedaje solidario    | Posible red de alojamiento comunitario para quienes deben trasladarse; requiere un diseño específico antes de activarse.  |
| Biblioteca             | Apps, PDFs, materiales imprimibles, guías, recetas y otros recursos útiles.                                               |
| Emprendimientos        | Espacio para productos y servicios de las familias, con categorías y reglas claras.                                       |
| Historias y redes      | Contenido que las familias y personas autistas quieran compartir desde sus propias redes.                                 |

Las recetas y materiales cotidianos no se presentarán como tratamientos. No se admitirán promesas de curación ni recomendaciones clínicas sin sustento. Las páginas informativas deben usar lenguaje respetuoso y fuentes verificables.

### Ficha mínima de un servicio

- Nombre, categoría y descripción breve.
- Provincia, localidad, sede o zona de cobertura; dirección pública cuando corresponda.
- Teléfono, sitio o canal de contacto, horarios y modalidad, si se conocen.
- Edades atendidas y datos de accesibilidad, cuando estén informados.
- Fuente de cada dato relevante, fecha de última corroboración e historial de cambios.
- Acciones para sugerir correcciones, confirmar datos y reportar problemas.

Un campo desconocido debe figurar como no informado. Confirmar un teléfono o un horario no certifica la calidad del servicio ni las credenciales profesionales.

### Artículos de la comunidad

Las personas podrán crear artículos con enlace propio y lectura pública, con un resumen para compartir en redes. La presentación final de la vista previa depende de cada plataforma. La personalización se ofrecerá mediante opciones del editor, compatibles con móvil y ambos temas, sin edición libre de HTML o CSS.

El botón de Cafecito se configurará una vez en el perfil del autor, pegando el código de inserción que obtenga en su perfil de Cafecito. Cada artículo tendrá una opción para mostrarlo u ocultarlo. El código pegado servirá para extraer y validar los datos admitidos del botón; no se ejecutará como código arbitrario. El destino del apoyo deberá quedar identificado como el perfil de Cafecito del autor.

En esta etapa, el apoyo al autor se limitará al botón externo de Cafecito. No se incorporarán campos para alias bancarios, CBU o CVU ni otros medios de cobro. El aporte se realizará en Cafecito; autismo.ar no procesará transferencias ni confirmará la recepción del dinero.

La implementación incluye bloques de texto, subtítulos, listas, recuadros, enlaces y tablas, con tres colores de detalles y dos estilos de subtítulos. Las agendas distinguen solicitud de turno, atención y actividad; requieren fechas válidas y una fuente antes de enviarse. Cada publicación y sus cambios requieren revisión independiente. El borrador permanece privado mientras se muestra la última versión aprobada; el autor puede retirar la publicación y recuperar una versión anterior como borrador.

Ampliación entregada el 26/11/2026: el autor puede preparar un bloque de YouTube y elegir enlace o reproductor dentro del artículo. El reproductor se carga por acción del lector y conserva un enlace alternativo. La revisión humana incluye el video; el sitio no lo analiza ni lo almacena. Migración aplicada en ensayo y producción, integración remota y revisión visual de test aprobadas; promoción y resultado productivo en [PR #18](https://github.com/prcamacho/autismo.ar/pull/18). Ver [DEC-012](./docs/DECISIONES.md#dec-012--videos-de-youtube-con-presentación-elegible) y [la guía de Artículos](./docs/ARTICULOS.md#videos-de-youtube).

El destino de Cafecito requiere revisión y se oculta al cambiarlo, eliminarlo o modificar el nombre público del autor, hasta una nueva aprobación cuando corresponda. Se mantienen los principios de privacidad, fuentes, accesibilidad y separación entre apoyo económico y reputación. El recorrido remoto de ensayo pasó autenticación, permisos, moderación y metadatos públicos; la activación web productiva sigue su comprobación independiente. Ver [DEC-007](./docs/DECISIONES.md#dec-007--artículos-con-personalización-guiada-y-cafecito-en-el-perfil) y [estado técnico y comprobaciones](./docs/ARTICULOS.md).

### Búsquedas, disponibilidad y contacto privado

Las personas adultas y las familias podrán publicar búsquedas, y los profesionales podrán ofrecer su disponibilidad mediante un perfil con foto opcional, presentación, rol, formación y experiencia declaradas. La revisión de pertinencia y privacidad no certifica títulos, habilitación ni calidad profesional. La exposición pública del perfil requiere consentimiento; las búsquedas familiares y personales se consultan con una cuenta ingresada.

Una publicación podrá abarcar varias ubicaciones sin crear copias. La selección permite agregar localidades o barrios del catálogo oficial, primero por provincia y luego por departamento o partido. Buenos Aires admite el filtro por partido y CABA por comuna y barrio. Se evita recoger domicilios o datos identificatorios de menores.

El contacto comienza con una solicitud vinculada a un aviso. Solo la aceptación de la otra persona habilita mensajes privados, sin publicar teléfonos ni correos; incluye rechazo, bloqueo y reporte con evidencia acotada. Los avisos vencen y se pueden renovar. Los mensajes tienen un plazo de retención y aviso previo a su eliminación. La baja de cuenta también alcanza artículos y perfiles, mientras conserva recursos comunitarios verificados con referencias de identidad anonimizadas.

La implementación prioriza carga bajo demanda, límites de uso y fotografías reducidas, sin mensajería en tiempo real. Los avisos agrupados por correo mantienen presupuesto cero y la interfaz informa que no se envían; las novedades se consultan en la bandeja. El 17 de noviembre se completaron las migraciones de ensayo y se aplicaron las siete nuevas en producción, con 4.027 ubicaciones oficiales, RLS y fotos privadas verificados. Pasaron 69 pruebas locales, lint, TypeScript, compilación y las integraciones remotas de Búsquedas y Artículos, con limpieza de datos sintéticos. El mantenimiento de ensayo también eliminó una cuenta y una foto vencida de prueba y respetó la gracia de las cargas recientes. Se asignó moderación al responsable y se preparó la activación web. El estado resultante del despliegue y del mantenimiento se registra en la [PR #10](https://github.com/prcamacho/autismo.ar/pull/10); la revisión visual autenticada sigue pendiente de ampliación. El diseño aceptado está en [DEC-008](./docs/DECISIONES.md#dec-008--búsquedas-disponibilidad-y-contacto-privado); los permisos, plazos, configuración, recuperación y pruebas pendientes se detallan en [BUSQUEDAS.md](./docs/BUSQUEDAS.md).

## 5. Portada y navegación inicial

La portada combina una presentación breve con accesos por tarea. La simplificación aprobada el 24/11/2026 se registra en [DEC-011](./docs/DECISIONES.md#dec-011--navegación-por-tareas-y-contenido-sin-repeticiones):

1. Presentación breve de autismo.ar y de su propósito comunitario.
2. Buscador de servicios y ubicación para búsquedas y disponibilidad, con modos **“Busco apoyo”** y **“Soy profesional”** y destino explícito.
3. Categorías para explorar las fichas del directorio: profesionales, centros, educación, transporte, derechos y redes de apoyo.
4. Un acceso a **Por dónde empezar**, que organiza la consulta del directorio por necesidad, sin diagnosticar ni indicar tratamientos.
5. Una invitación a **Aportar información**; el procedimiento completo de revisión se explica en Comunidad.

La navegación principal ofrece **Por dónde empezar · Búsquedas · Artículos · Colaborar**, con **Mi cuenta** como acceso personal y **Aportar información** como acción. **Búsquedas** abre el Directorio de recursos y permite pasar a Avisos con el servicio y la zona elegidos. El Directorio reúne fichas comunitarias. Avisos presenta pedidos de apoyo y disponibilidad profesional. **Colaborar** explica cómo proponer, revisar y seguir aportes. El logotipo vuelve a Inicio. **Biblioteca** y **Sobre el proyecto** quedan en el pie mientras la biblioteca no tenga materiales publicados.

La franja superior de presentación se elimina en todas las rutas, sin texto, enlace ni espacio de reemplazo. Los nombres de enlaces y botones deben explicar su destino y distinguir buscar de publicar. Evitar bloques que repitan alcance, bienvenida o invitaciones a participar. Las iniciativas futuras se concentran en Proyecto y los estados vacíos se explican una sola vez, con una acción útil cuando exista. Conservar avisos de privacidad, revisión, errores y envíos no realizados allí donde sean necesarios.

Desde el 17/12/2026, la portada también ofrece acceso a [Grupos de WhatsApp por provincia](./docs/DECISIONES.md#dec-014--grupos-de-whatsapp-por-provincia) entre el buscador y las guías. Cualquier persona puede consultar las jurisdicciones. Abrir una invitación exige una cuenta con correo verificado y una acción explícita. El grupo y su administración son externos a la web.

### Identidad y páginas vacías

Aplicar el criterio de presentación neutral a portada, navegación, pie, páginas informativas, formularios, estados vacíos y metadatos. La frase de identidad es “Información que orienta. Una comunidad que conecta.” y la descripción principal es “Información y recursos sobre autismo en Argentina.” Esta pauta modifica el lenguaje, sin ampliar funciones ni cambiar los destinatarios de iniciativas específicas; ver [DEC-005](./docs/DECISIONES.md#dec-005--presentación-neutral-centrada-en-el-propósito).

La identidad inicial solicitada es una pieza de rompecabezas multicolor con predominio azul. Se usará de forma tranquila, sin animaciones insistentes ni saturación visual. Esta elección podrá revisarse con el responsable del proyecto y la comunidad.

Las páginas vacías tendrán el símbolo y una invitación útil: “Todavía no tenemos recursos en esta localidad. ¿Conocés alguno?”. Cuando todavía no se puedan enviar aportes, la interfaz lo explicará en lugar de simular un envío exitoso.

No se inventarán fichas, reseñas, cifras, testimonios ni descargas para rellenar el diseño. Los datos de demostración, si alguna vez se necesitan en desarrollo, estarán identificados y separados de los datos públicos.

## 6. Participación, validación y reputación

### Flujo previsto

1. Una persona identifica un recurso o propone un cambio.
2. El sistema comprueba campos, posibles duplicados y señales básicas de abuso.
3. El aporte conserva su autoría, fuentes y estado de revisión.
4. Colaboradores independientes corroboran datos concretos.
5. El cambio se publica según su riesgo y las reglas vigentes; queda un historial recuperable.
6. Cualquier persona puede señalar errores, y los conflictos pasan a revisión.

En el primer piloto, cada grupo de datos nuevo o modificado requiere al menos una corroboración de alguien distinto del autor. Se exige una revisión inicial de privacidad y una decisión de moderación para publicar; un desacuerdo pendiente bloquea la publicación. Nadie puede moderar su propio aporte. El número de confirmaciones podrá ajustarse con la experiencia. No basta con una mayoría de votos para establecer la veracidad. Cambios de contacto, identidad, cobro o información sensible requieren mayor cuidado.

### Niveles y reconocimientos

Premiar aportes útiles y corroborados, correcciones válidas y mantenimiento de información. Evitar recompensar simplemente cantidad de publicaciones o popularidad. Los puntos y nombres de niveles todavía no están definidos.

La reputación puede habilitar responsabilidades graduales, pero no otorga autoridad clínica. No se compran niveles, validaciones ni posiciones orgánicas con dinero o publicidad.

### Moderación y prevención del abuso

- Separar datos verificables de experiencias personales; conservar vías de reporte y respuesta.
- Evitar autovalidaciones y considerar conflictos de interés, cuentas falsas y grupos que se confirman entre sí.
- Limitar envíos repetidos, mantener registros de cambios y permitir revertir ediciones perjudiciales.
- Priorizar por riesgo las revisiones humanas; definir referentes locales conforme crezca la comunidad.
- Explicar decisiones de moderación y permitir apelaciones proporcionadas.
- Recordar periódicamente qué información necesita revisión y mostrar su antigüedad.

La automatización podrá detectar duplicados, ordenar reportes y sugerir correcciones. Las decisiones clínicas, acusaciones, conflictos graves y situaciones de crisis no se delegarán a una puntuación automática.

## 7. Privacidad, contenido sensible y confianza

Los perfiles públicos no necesitan mostrar nombre completo, domicilio particular ni documentación médica. El diseño deberá minimizar datos personales, permitir corregirlos o eliminarlos y separar la identidad de una cuenta de su presentación pública.

No se publicarán datos identificatorios de menores, estudios clínicos ni información íntima como condición para acceder a ayuda. El contenido familiar debe respetar el consentimiento y la privacidad de las personas involucradas.

Antes de activar experiencias, campañas, alojamiento o contacto entre particulares se definirán sus medidas específicas de protección, reportes y resolución de incidentes. El contacto privado aprobado para Búsquedas requiere una solicitud y aceptación explícitas, con los controles de [BUSQUEDAS.md](./docs/BUSQUEDAS.md). No se publicarán domicilios familiares.

Para contención y prevención del suicidio, comenzar con un acceso claro a servicios profesionales cuyas vías de contacto se hayan verificado. El sitio no promete atención de emergencias, disponibilidad permanente ni seguimiento clínico. No se inventarán teléfonos ni se publicará una lista sin fuente y fecha de revisión.

Los beneficios y trámites deben enlazar fuentes pertinentes y advertir su fecha y jurisdicción. Los requisitos regulatorios y de protección de datos serán revisados antes de lanzar funciones que los necesiten; este documento no sustituye esa revisión.

En biblioteca y redes se compartirán materiales propios, autorizados o con licencias compatibles. Conservar autoría y condiciones de uso; preferir enlaces al original cuando no exista permiso de redistribución. No republicar PDFs ni contenido de terceros por el solo hecho de que estén accesibles en Internet.

## 8. Sostenibilidad y oportunidades para las familias

- **Donaciones al sitio:** sostener infraestructura y operación, con destino y rendición comprensibles.
- **Ayuda económica a familias:** circuito separado, con verificación, consentimiento, trazabilidad y reglas contra el fraude antes de aceptar fondos.
- **Publicidad:** permitir anuncios de familias, profesionales, centros y empresas. Identificarlos claramente y mantenerlos separados de reputación y validación.
- **Emprendimientos:** dar visibilidad a ofertas reales; definir cómo se reportan problemas antes de considerar funciones de comercio.
- **Contenido en redes:** permitir que sus autores presenten enlaces y contenido autorizado, sin copiar automáticamente publicaciones personales.
- **Rifas:** idea pendiente. No implementar cobros, venta de números ni sorteos hasta resolver su viabilidad y requisitos por jurisdicción.

No se asume que el sitio custodiará dinero, procesará pagos para terceros ni garantizará servicios. Cada circuito económico exige una decisión expresa y un diseño específico.

## 9. Tecnología y evolución de arquitectura

### Base elegida

- **TypeScript, React y Next.js** para la aplicación web, sus rutas y la evolución hacia funciones de servidor.
- **CSS propio al comienzo**, con estilos y componentes reutilizables. Tailwind es una alternativa futura, no una dependencia obligatoria.
- **PostgreSQL y Supabase** para datos, autenticación y archivos, con proyectos separados de ensayo y producción.
- Experiencia orientada primero a celulares; listas útiles desde el inicio. Un mapa y funciones PWA pueden sumarse cuando resuelvan necesidades reales.

El repositorio incorpora el primer circuito comunitario: cuentas por código de correo, propuestas, revisión inicial, corroboración por campo, publicación moderada, historial y reportes. La conexión productiva de Supabase y el ingreso por correo se comprobaron el 11 de noviembre; posteriormente se creó una base de ensayo separada y se preparó la activación de Búsquedas y Artículos. Sin configuración se informa que los envíos no están disponibles y se pueden abrir borradores anteriores. Nunca incluir claves privadas en el navegador ni en el repositorio. La evidencia comunitaria y los límites del piloto están en [docs/COMUNIDAD.md](./docs/COMUNIDAD.md); la activación actual se registra en [operación](./docs/OPERACION.md).

### Límites entre partes

Mantener separados el diseño compartido, las páginas, el catálogo de categorías y ubicaciones, los tipos del dominio y el acceso a datos. Empezar con una sola aplicación organizada; no hacen falta microservicios para validar el producto.

Las páginas deben consumir una capa clara de datos que luego pueda conectarse al servidor. Las operaciones de escritura necesitarán validación en servidor, permisos y controles de acceso; ocultar un botón no protege los datos.

Entidades previstas: recursos, categorías, sedes, ubicaciones, cobertura, fuentes, propuestas de cambio, corroboraciones, reportes, perfiles, roles y eventos de reputación. Experiencias, campañas y anuncios se incorporarán como funciones separadas cuando corresponda.

Conservar URLs estables y filtros compartibles. Planificar búsqueda, paginación, índices, copias de seguridad y revisión de acceso al incorporar datos reales, sin construir infraestructura innecesaria antes de tener uso.

### Forma de trabajo acordada

La [guía de desarrollo](./docs/DESARROLLO.md) define alcance, organización del código, selección de modelos de IA y verificaciones. La [guía de operación](./docs/OPERACION.md) establece la separación prevista entre `test` y `main`, evaluación de consumo, monitoreo y recuperación. Las decisiones duraderas se conservan en el [registro de decisiones](./docs/DECISIONES.md).

La adopción de estas reglas es documental. La infraestructura de pruebas, protecciones, alertas y respaldos requieren inventario, configuración y comprobación antes de declararse operativos; no cambia el alcance del producto ni activa servicios.

## 10. Fases y criterios para avanzar

| Fase               | Entrega                                                                                                        | Criterio para pasar a la siguiente                                                                       |
| ------------------ | -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| 0 — Esqueleto      | Portada, navegación, directorio vacío con filtros, biblioteca, comunidad, participación y este plan.           | Se puede recorrer en móvil y teclado; no hay contenido ficticio ni acciones que aparenten guardar datos. |
| 1 — Piloto real    | Datos persistentes, cuentas, aportes, correcciones e historial; primeras fichas en una zona elegida.           | Un pequeño grupo puede aportar y corregir información, con revisión humana y recuperación de cambios.    |
| 2 — Comunidad      | Corroboraciones, reportes, niveles, recordatorios de actualización y referentes locales.                       | Hay controles contra abuso y evidencia de que los datos se mantienen útiles.                             |
| 3 — Más recursos   | Más localidades, biblioteca ampliada, emprendimientos y contenido de autores; experiencias con reglas propias. | Cada sección tiene responsables operativos, fuentes y una forma de atender problemas.                    |
| 4 — Sostenibilidad | Donaciones al sitio y publicidad identificada; evaluar campañas familiares y hospedaje por separado.           | Existen procesos de transparencia, protección y revisión adecuados a cada función.                       |

Las rifas no tienen una fase de activación comprometida. Las etapas pueden ajustarse; ninguna implica publicar automáticamente todas las funciones mencionadas.

### Señales de que el producto funciona

Observar si las personas encuentran recursos útiles, si los contactos siguen vigentes, cuánto tardan las correcciones y qué proporción de aportes necesita intervención. Medir calidad y cobertura real antes que cantidad de cuentas o puntos otorgados.

## 11. Estado inicial y próximos pasos

**Preparación del 17 de noviembre, previa a la PR #10:** fase 0 publicada, base comunitaria productiva conectada e ingreso por correo comprobado. Búsquedas y Artículos tienen esquema aplicado en ensayo y producción, recorridos remotos de ensayo aprobados y moderación asignada al responsable. Durante esa preparación se mantuvieron los módulos apagados en producción; el estado resultante de la activación y el mantenimiento, con su evidencia, se registra en la [PR #10](https://github.com/prcamacho/autismo.ar/pull/10). Orientación y directorio comparten fichas; la localidad del directorio sigue siendo texto libre, mientras Búsquedas usa IDs del catálogo oficial. La eliminación de la integración de Ian Escuela ya fue publicada y su servicio alojado fue retirado. La escuela conserva su aplicación independiente; el responsable indica que no requiere internet para usarla. No hay fichas comunitarias reales ni pagos. El esquema y los ensayos no acreditan por sí solos un circuito productivo habilitado.

**Actualización de navegación del 24 de noviembre:** la sección 5 y DEC-011 recogen la simplificación aprobada. El [mapa del README](./README.md#mapa-del-proyecto) documenta el contrato actual del catálogo: el directorio y los aportes usan IDs de servicio y ubicación, sin clasificar automáticamente las fichas históricas. Los enlaces territoriales deben conservar el ID de localidad y su provincia; la descripción de texto libre del párrafo anterior corresponde a la preparación del 17 de noviembre.

El [relevamiento operativo del 10 de noviembre de 2026](./docs/INFRAESTRUCTURA.md) conserva una observación histórica anterior a la reactivación de la web y al retiro del servicio de Ian. La separación Railway `test`/`main` se configuró después y ahora cuenta con proyectos Supabase distintos. La [guía de operación](./docs/OPERACION.md) distingue esos antecedentes del estado de activación actual; no hay un respaldo integral ni alertas completas acreditados por esos despliegues.

Próximos pasos concretos:

1. Revisar el esqueleto visual y ajustar las prioridades y el lenguaje con el responsable del proyecto.
2. Elegir una localidad o un grupo pequeño para el piloto, manteniendo la estructura nacional.
3. Preparar la biblioteca para incorporar materiales reales con fuente y autorización, sin presentar recursos que todavía no están publicados.
4. Validar con el grupo las reglas iniciales y los campos ya implementados.
5. Consultar la [PR #10](https://github.com/prcamacho/autismo.ar/pull/10) para el resultado del despliegue y del mantenimiento productivo. Completar la revisión visual autenticada y conservar los avisos opcionales por correo deshabilitados hasta probar su envío.
6. Cargar las primeras fichas con información verificable y probar corrección, reporte y actualización con familias participantes.

Pendientes de decisión: localidad inicial, cobertura humana de moderación, términos de participación, canales de contacto y presupuesto de crecimiento. Railway aloja la web y Cloudflare gestiona el dominio. Resolver lo pendiente al abrir el piloto; el rol asignado al responsable no define por sí solo horarios ni tiempos de respuesta.

## 12. Cómo mantener este documento

Registrar aquí cambios de visión, prioridades o decisiones de arquitectura que afecten al proyecto. El README explica cómo ejecutar la aplicación; este archivo explica para quién se construye, qué se busca y qué todavía está pendiente.

Toda futura IA debe distinguir entre **visión**, **funcionalidad implementada** y **servicio operativo**. Consultar el código y las comprobaciones actuales antes de afirmar que algo funciona. Si se cambia el alcance, actualizar también esta referencia para que la siguiente colaboración parta del estado real.
