{{--
  Firma. Los correos de Milton Montecé llevan solo su banner de socio y los de la membresía, el banner "Membresía
  Tributaria" (mismo diseño). Las imágenes viajan dentro del correo, no dependen de "descargar imágenes". Los demás se
  firman con texto simple y los avisos internos, sin datos de contacto.
--}}
@php
    $banner = [
        'milton' => ['firma-milton-montece.png', 'Milton Montecé, Partner Manager'],
        'membresia' => ['firma-membresia-tributaria.png', 'MHORIZON, Membresía Tributaria, consulta tributaria y contable'],
    ][$firma] ?? null;
@endphp
<p style="margin: 24px 0 14px;">Saludos cordiales,</p>
@if ($banner)
<img src="{{ $message->embed(resource_path('images/' . $banner[0])) }}" width="610" height="125" alt="{{ $banner[1] }}" style="display: block; border: 0; width: 100%; max-width: 610px; height: auto;">
@else
<p style="margin: 0;">
    <strong>MHORIZON</strong><br>
    @if ($firma === 'aviso')
    Aviso automático del sistema
    @else
    Consulta tributaria y contable<br>
    098 364 3310<br>
    <a href="https://mhorizon.com.ec" target="_blank" style="color: #1f2933; text-decoration: none;">www.mhorizon.com.ec</a>
    @endif
</p>
@endif
