{{--
  Firma: los correos de Milton Montecé llevan su banner de socio y todos los demás, el banner "Equipo MHORIZON" (mismo
  diseño). La imagen viaja dentro del correo, no depende de "descargar imágenes".
--}}
@php
    [$archivo, $descripcion] = [
        'milton' => ['firma-milton-montece.png', 'Milton Montecé, Partner Manager'],
        'equipo' => ['firma-equipo-mhorizon.png', 'Equipo MHORIZON, consultoría tributaria, financiera y empresarial'],
    ][$firma];
@endphp
<p style="margin: 24px 0 14px;">Saludos cordiales,</p>
<img src="{{ $message->embed(resource_path('images/' . $archivo)) }}" width="610" height="125" alt="{{ $descripcion }}" style="display: block; border: 0; width: 100%; max-width: 610px; height: auto;">
