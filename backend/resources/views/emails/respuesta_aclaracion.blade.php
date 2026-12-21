{{-- Sin diseño a propósito: debe verse como una respuesta escrita por una persona --}}
<div style="font-family: Arial, sans-serif; font-size: 14px; line-height: 1.5;">
<p>{!! nl2br(e($aclaracion->respuesta)) !!}</p>

@if ($restantes > 0)
<p>Si tiene otra duda puntual sobre esta respuesta, puede escribirnos aquí:</p>
@include('emails.partials.boton', ['url' => $url, 'texto' => 'Hacer otra pregunta', 'enlace' => true])
@endif

<p>Saludos,<br>
Milton Montecé<br>
Socio | MHORIZON<br>
www.mhorizon.com.ec</p>

<p style="color: #777777;">-----<br>
Su pregunta sobre la consulta CTC-{{ $consulta->id }}:<br>
{!! nl2br(e($aclaracion->pregunta)) !!}</p>
</div>
