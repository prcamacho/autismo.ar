# Edición de las noticias de autismo.ar

El perfil aprobado es voz B. Usar Supertonic 3 con F4 y F5, español con voseo y subtítulos en español. El modelo y su licencia se conservan en supertonic-3/ fuera de Git. Restaurar onnx/, voice_styles/F4.json y voice_styles/F5.json desde el modelo original para usarlo en otra computadora. La [guía de operación](../../../../docs/NOTICIAS_TEST.md) enumera los requisitos.

## Noticias con ubicación

El CLI `noticia.py` recibe una noticia que ya pasó los controles editoriales. La comprobación de la fuente y la correspondencia geográfica son responsabilidad del proceso que arma el guion. Esta etapa funciona localmente con las mismas dependencias de las guías, el modelo de voz B y `ffprobe`. No lee credenciales ni publica contenido.

Ejecutar desde la raíz del repositorio con las dependencias instaladas. Cada edición usa su propio destino.

```powershell
python output/social/guias/edicion/noticia.py --entrada noticia.json --destino salida
python output/social/guias/edicion/test_noticia.py
```

El archivo de entrada es un JSON UTF-8 de hasta 64 KiB. Requiere `key` como identificador estable, `province` y `locality` con sus nombres sin prefijo, `title` de hasta 220 caracteres y `theme` con uno de los valores `agenda`, `educacion`, `comunidad` o `servicios`. En `scenes` van cuatro escenas, incluido el cierre. Cada una contiene `text` de hasta 88 caracteres y `voice` de hasta 140. Escribir siglas y números como deben pronunciarse y usar «autismo punto ar» en la locución.

El programa agrega la apertura antes de esas cuatro escenas. El primer cuadro, la locución y los subtítulos identifican la provincia y después la localidad. CABA se presenta como jurisdicción. `escena_noticia.py` combina el tema con la semilla derivada de `key` para elegir los objetos, el entorno, el personaje y la paleta. La misma noticia conserva su aspecto en los reintentos. Distintas claves pueden repetir una variante. `make.py` comparte la mezcla y codificación con las guías. `partitura.py` sintetiza la música, que puede repetirse en noticias de más de 30 segundos.

Se entregan `reel.mp4`, `portada.jpg`, `reel.srt` y al final `render.json`, que registra la ubicación, características de la pieza, tiempos, voz y huellas SHA-256 de las tomas y el video. Antes de entregar se valida el formato y se decodifica todo el MP4. Si hay archivos previos, un dato obligatorio ausente, texto que no cabe o una falla de voz o codificación, se detiene la edición. Ante una interrupción, comprobar la presencia del manifiesto y la huella del MP4 antes de usar un resultado. En caso de duda elegir una carpeta nueva.

El 17/12/2026 se comprobaron tres ejemplos locales de edición con voz B, incluidas ubicaciones largas y CABA, y ocho pruebas unitarias. Estas verificaciones del generador no implican un envío a las redes.
