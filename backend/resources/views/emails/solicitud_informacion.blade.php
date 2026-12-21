{{-- Sin diseño a propósito: debe verse como un correo escrito por una persona --}}
<div style="font-family: Arial, sans-serif; font-size: 14px; line-height: 1.5;">
<p>{!! nl2br(e($mensaje)) !!}</p>

<p>Puede enviarnos esta información, y los documentos que la respalden, en este enlace:</p>
@include('emails.partials.boton', ['url' => $url, 'texto' => 'Enviar información', 'enlace' => true])

<p>Con esa información reestructuraremos su consulta. Tenga en cuenta que este proceso se contabiliza como una de sus consultas: luego de enviarla le quedarán {{ $quedarian }} de {{ $limite }}.</p>

<p>Quedamos atentos.</p>

<p>Saludos,<br>
Milton Montecé<br>
Socio | MHORIZON<br>
www.mhorizon.com.ec</p>
</div>
