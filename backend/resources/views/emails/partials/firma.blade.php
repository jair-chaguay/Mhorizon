{{--
  Firma. Los correos de Milton Montecé llevan solo su banner de socio, que viaja dentro del correo (no depende de
  "descargar imágenes"). Los demás se firman con texto simple y los avisos internos, sin datos de contacto.
--}}
<p style="margin: 24px 0 14px;">Saludos cordiales,</p>
@if ($firma === 'milton')
<img src="{{ $message->embed(resource_path('images/firma-milton-montece.png')) }}" width="588" height="125" alt="Milton Montecé, Partner Manager" style="display: block; border: 0; width: 100%; max-width: 588px; height: auto;">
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
