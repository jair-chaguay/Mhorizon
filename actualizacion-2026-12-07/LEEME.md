# Actualización de la consultoría tributaria · 7 de diciembre de 2026

Esta carpeta trae solo los archivos que cambian en la página `/consulta-tributaria` y en la sección **Consultorías** del intranet, con la misma ruta que tienen en el proyecto. No se modificó ni se borró nada fuera de esta carpeta.

## Cómo aplicarla

1. Copie las carpetas `frontend` y `backend` de aquí encima de las del proyecto. Se reemplazan 6 archivos y se agregan 6 nuevos. No hay que borrar nada.
2. En el servidor, corra la migración nueva:

   ```
   php artisan migrate
   ```

3. Compile el frontend como siempre (`npm run build`).

Se probó sobre `main` (commit 9bb4ef8): `tsc -b` y `vite build` pasan sin errores y las 7 pruebas nuevas del backend pasan.

## Qué cambia para el cliente (`/consulta-tributaria`)

- La página se presenta como **consultoría tributaria y contable**, no como consulta gratuita. La prueba aparece como promoción: **5 consultas sin costo durante 7 días**, contados desde la primera consulta.
- El asistente pide los datos **pregunta a pregunta** y todos son obligatorios: nombres, correo, celular, empresa, cargo, actividad económica, ingresos anuales (4 rangos), tipo de consulta (tributaria, contable o ambas) y la consulta (mínimo 30 caracteres). Si falta un dato, muestra "Debe ingresar … para continuar".
- **Una prueba por persona:** se reconoce a la persona por su correo **o** por su celular. Si alguien vuelve con otro correo pero con el mismo celular, no puede abrir otra prueba.
- Se puede corregir cualquier respuesta. El chat sugiere arreglos para correos mal escritos (gmial.com → gmail.com), permite arrastrar los PDF y muestra el progreso de la subida.
- Al terminar la prueba (por consultas o por fecha) invita a la Membresía y a WhatsApp.
- El navegador recuerda los datos para la siguiente consulta.
- El chat usa el isotipo de MHORIZON.

## Qué cambia en el intranet (Consultorías)

- Contadores arriba (por revisar, en cola de la IA, para especialista, enviadas), con aviso de las que llevan más de 2 días esperando.
- Buscador por cliente, empresa, correo o número, y filtro por tipo. Las consultas por revisar se ordenan de la más antigua a la más nueva y muestran hace cuánto llegaron.
- Detalle en dos columnas: el caso a la izquierda (consulta, documentos, nota de la IA, datos del cliente y vencimiento de su prueba) y la respuesta a la derecha.
- Flechas para pasar a la consulta anterior o a la siguiente.
- Barra fija con Guardar, Vista previa PDF y Enviar al cliente. Avisa si hay cambios sin guardar, y Ctrl + S guarda.
- Las confirmaciones usan una ventana propia en lugar de las del navegador.

## Archivos que se reemplazan

| Archivo | Cambio |
| --- | --- |
| `frontend/src/components/pages/ConsultaTributariaPage.tsx` | Página nueva: encabezado, chat, panel lateral y preguntas frecuentes. |
| `frontend/src/components/pages/Intranet/views/ConsultasTributarias.tsx` | Rediseño de la sección Consultorías (lista y detalle). Usa los mismos endpoints. |
| `backend/app/Models/Consultante.php` | Prueba de 5 consultas en 7 días (`LIMITE_PRUEBA`, `DIAS_PRUEBA`), celular normalizado y fechas de la prueba. |
| `backend/app/Http/Controllers/Api/ConsultaTributariaController.php` | `verificar` recibe correo y celular y responde el estado (`nuevo`, `activa`, `agotada`, `vencida`, `conflicto`). `store` exige actividad económica, ingresos y tipo; responde 409 `DATOS_REGISTRADOS` si el celular ya es de otro correo y 403 `PRUEBA_VENCIDA` o `LIMITE_ALCANZADO` si ya no le quedan consultas. |
| `backend/app/Http/Controllers/Api/ConsultaTributariaAdminController.php` | La lista del intranet incluye un extracto de la consulta (160 caracteres). |

## Archivos nuevos

- `frontend/src/components/ConsultaTributaria/ChatConsulta.tsx`: el chat.
- `frontend/src/components/ConsultaTributaria/PanelConsulta.tsx`: cómo funciona, tarjeta de la Membresía, WhatsApp y preguntas frecuentes.
- `frontend/src/components/ConsultaTributaria/datos.ts`: preguntas, validaciones y límites (deben coincidir con el backend).
- `frontend/src/components/ConsultaTributaria/Isotipo.tsx`: isotipo de MHORIZON en SVG.
- `frontend/src/components/ConsultaTributaria/consulta.css`: animación de los mensajes.
- `backend/database/migrations/2026_12_08_100000_prueba_consultas.php`: agrega `telefono_normalizado`, `prueba_inicia_at` y `prueba_vence_at` a `consultantes`, y cambia el límite por defecto a 5.
- `backend/tests/Feature/ConsultaTributariaPruebaTest.php`: 7 pruebas del límite, los 7 días y el cruce de correo y celular (`php artisan test --filter=ConsultaTributariaPrueba`).

## Notas para Jair

- **Datos que ya existen:** la migración calcula el celular normalizado de cada consultante, toma su primera consulta como inicio de la prueba (vence 7 días después) y sube a 5 el límite de quienes tenían 2. Quien empezó hace más de 7 días queda con la prueba vencida. Para dar más tiempo o más consultas a alguien, cambie `prueba_vence_at` o `limite_consultas` en `consultantes`.
- El celular se normaliza a formato local: "+593 99 123 4567", "593991234567" y "0991234567" se consideran el mismo número.
- El nombre solo no bloquea a nadie, porque dos personas distintas pueden llamarse igual.
- La prueba del backend corre solo las migraciones de consultas porque otras del proyecto usan SQL propio de MySQL (`ALTER TABLE ... MODIFY`) que no funciona en SQLite.
- Los límites están en dos lugares: `Consultante::LIMITE_PRUEBA` y `DIAS_PRUEBA` en el backend, y `LIMITE` y `DIAS_PRUEBA` en `datos.ts`. Si cambian, hay que cambiar los dos.
