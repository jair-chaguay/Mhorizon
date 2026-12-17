# Línea gráfica de la web pública de MHORIZON

Reglas comunes a todas las páginas públicas (home, soluciones, sectores, consultoría, membresía, informativos, nosotros). La intranet y el portal cliente tienen su propio estilo y no entran aquí. Vigente desde diciembre de 2026.

## Colores

| Uso | Clase | Valor |
| --- | --- | --- |
| Azul marino de marca (secciones oscuras, títulos sobre claro) | `bg-blue-200` / `text-blue-200` | #171E27 |
| Naranja de marca (etiquetas, botones principales, acentos) | `bg-orange-500` / `text-orange-500` | #D4681C |
| Gris claro de secciones | `bg-gray-800` | #F4F5F7 |
| Blanco | `bg-white` | #FFFFFF |

Las secciones alternan azul marino, blanco y gris claro. El naranja nunca es fondo de una sección completa, salvo la franja del eslogan.

## Tipografía

- Una sola familia: Plus Jakarta Sans (en la web pública se carga como "Inter", ver `index.css`).
- Títulos de sección (`h2`) y de portada (`h1`): en mayúsculas, `font-bold` o `font-extrabold`, `tracking-tight`, **de un solo color** (blanco sobre azul, azul marino sobre claro). Nunca una palabra en naranja dentro del título.
- Texto de apoyo: `font-light`, con la clase `texto-desc` en párrafos largos.

## Etiqueta

La etiqueta naranja que va encima de un título es una sola en toda la web: la utilidad `etiqueta` (0.78 rem, negrita, mayúsculas, espaciado 0.2 em, naranja). Sin cajas, píldoras, puntos, íconos ni línea vertical al lado.

```tsx
<span className="etiqueta mb-2">Portafolio de clientes actuales e históricos</span>
<h2 className="... uppercase">Empresas que han confiado en nuestro criterio</h2>
```

## Fondos

- `fondo-puntos`: retícula de puntos blancos tenues. Va en toda sección azul marino.
- `fondo-puntos-claro`: la misma retícula en azul tenue. Va en secciones blancas o grises.
- Se pone en la clase de la sección o en un `div aria-hidden absolute inset-0` detrás del contenido (no en ambos).
- Sin destellos, luces ni degradados de color de adorno. Las fotos de portada mantienen su capa oscura.

## Tarjetas y botones

- Tarjetas: esquina de 12 px (`rounded-xl`; `rounded-2xl` y `rounded-3xl` quedan iguales), borde gris tenue y sombra suave. Sobre azul marino, tarjeta blanca o `bg-white/5` con borde `white/10`.
- Botones principales: mayúsculas, negrita, `rounded-sm`, naranja con texto blanco. Secundarios: borde, mismo tamaño.
- Logos de clientes: la tarjeta `TarjetaLogo` (Home/LogosClientes.tsx), con los logos a color de `public/marcas/*.webp`. El home los muestra en dos filas que se desplazan; cada sector usa `PortafolioSector` solo con sus clientes.

## Elementos fijos

- Sesión: con sesión iniciada, el botón "Portal Cliente" del menú se reemplaza por el menú de cuenta (`Hero/MenuCuenta.tsx`): iniciales, nombre o empresa y "En línea".
- Contacto: botón "Hable con un asesor" abajo a la derecha (`WhatsAppFlot.tsx`), con reunión, WhatsApp, llamada y correo.
- Cookies: tarjeta abajo a la izquierda con "Rechazar" y "Aceptar" del mismo tamaño.

## Textos que no caducan

No escribir meses ni años concretos en textos de venta ("Diciembre 2026", "su 2027"). El año del pie de página se calcula solo.
