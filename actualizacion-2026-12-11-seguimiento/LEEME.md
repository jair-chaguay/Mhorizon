# Actualización 11-dic-2026: aclaraciones y solicitud de información

Todos son archivos completos. Cópielos con la misma ruta sobre su proyecto, reemplazando los que ya existen.

## Qué hace

**A) Aclaraciones**
- El correo con la respuesta trae un enlace privado a la página de seguimiento: `/consulta-tributaria/seguimiento/<código>`.
- Ahí el cliente puede hacer hasta **2 preguntas puntuales** durante **15 días**. No se descuentan de sus consultas.
- La IA prepara la respuesta con base en la consulta y en la respuesta que se envió. Si la pregunta es un tema nuevo, la IA lo marca.
- La respuesta aparece en la intranet (Consultorías → la consulta → "Aclaraciones del cliente"). Se revisa y se envía por correo, en texto simple.

**B) Pedir información**
- En la intranet, en una consulta "Por revisar", use el botón **Pedir información**.
- El mensaje viene listo con lo que la IA anotó que faltaba. Puede editarlo.
- Se envía como un correo normal, sin diseño, firmado por Milton Montecé. El correo dice que con esa información se reestructura la consultoría y que eso usa una de sus consultas.
- El cliente responde desde el enlace del correo, con texto y PDF opcionales. Con eso se crea una consulta nueva enlazada, que descuenta 1, y la IA la procesa de nuevo.
- Se permite aunque la prueba haya vencido, siempre que le quede al menos 1 consulta.
- La consulta original queda como "Reestructurada", con un enlace a la nueva.

## Pasos

### 1. Backend (Laravel)
1. Copie `backend/` sobre su `backend/`.
2. Ejecute:
   ```
   php artisan migrate
   php artisan route:clear
   php artisan config:clear
   ```
   La migración agrega a cada consulta su código privado, también a las que ya existen. Además crea la tabla `consulta_aclaraciones`.
3. Opcional: `php artisan test --filter Consulta` (son 18 pruebas y pasan).

### 2. Frontend
1. Copie `frontend/src/` sobre su `frontend/src/`.
2. Ejecute `npm run build` y suba el resultado como siempre.

### 3. MhorizonIA (servidor `~/MhorizonIA`)
1. Suba los 4 archivos:
   - `worker_consultas.py`
   - `modules/consultas_agent.py`
   - `Instrucciones_Agente_Consultas_Tributarias.md`
   - `Instrucciones_Aclaraciones_Consultas.md` (nuevo). Va en la misma carpeta que el otro `.md`.
2. Reinicie el worker de consultas.

Haga los pasos en este orden: primero la migración y después el worker. Si el worker arranca antes, no encuentra la tabla nueva.

## Correcciones incluidas
- `Consultante.php`: en `$fillable` decía `'cidudad'`, por eso la ciudad nunca se guardaba. Ya dice `'ciudad'`.
- `consultas_agent.py`:
  - `quitar_enlaces` se llamaba con dos argumentos y daba error.
  - Además, el limpiado estaba dentro de dos bucles repetidos.
- Las pruebas `ConsultaTributariaPruebaTest` y `ConsultaTributariaClienteTest` ahora envían título y ciudad e incluyen las migraciones nuevas. Antes fallaban.

## Pendiente (seguridad, no incluido aquí)
En `routes/api.php`, el segundo grupo `Route::middleware('auth:sanctum')` (tracking, leads y campañas) no tiene `rol:1,2,3`. Cualquier usuario con sesión, incluidos los miembros (rol 4), puede usar esas rutas.
