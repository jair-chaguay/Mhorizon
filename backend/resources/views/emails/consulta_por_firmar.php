@extends('emails.plantilla')

@section('contenido')
    <p style="margin: 0 0 16px;">Estimado Milton:</p>
    <p style="margin: 0 0 16px;">
        {{ $revisor }} revisó la consulta <span style="white-space: nowrap;">N.º CTC-{{ $consulta->id }}</span> y la dejó lista para su firma.
        Adjuntamos el borrador del informe para que lo lea antes de firmar.
    </p>
    @include('emails.partials.datos', ['datos' => [
        'Cliente' => trim($cliente->titulo . ' ' . $cliente->nombres) . ($cliente->cargo ? ' (' . $cliente->cargo . ')' : ''),
        'Empresa' => $cliente->empresa,
        'RUC' => $consulta->membresia?->ruc,
        'Actividad económica' => $cliente->actividad_economica,
        'Ciudad' => $cliente->ciudad,
        'Correo' => $cliente->correo,
        'Celular' => $cliente->telefono,
    ]])
    @include('emails.partials.datos', ['datos' => [
        'Asunto' => $consulta->asunto,
        'Recibida' => $consulta->created_at?->locale('es')->translatedFormat('j \d\e F \d\e Y, H:i'),
        'Documentos del cliente' => count($consulta->archivos ?? []) ?: null,
        'Revisada por' => $revisor . ' (' . $revisorCorreo . ')',
        'Atención' => $consulta->requiere_especialista ? 'La IA sugirió que un especialista revise este caso con más cuidado.' : null,
    ]])
    @include('emails.partials.recuadro', ['titulo' => 'Consulta del cliente', 'texto' => $texto])
    @include('emails.partials.boton', ['url' => $url, 'texto' => 'Revisar y firmar'])
    <p style="margin: 0;">
        También la encontrará en la intranet, sección Consultorías, filtro “Por firmar”. El cliente no recibe nada hasta que se envíe el informe.
        Si necesita un cambio, responda este correo y le llegará a {{ $revisor }}.
    </p>
@endsection