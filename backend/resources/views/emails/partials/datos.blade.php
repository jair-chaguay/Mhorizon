{{-- Datos, uno por línea. Uso: @include('emails.partials.datos', ['datos' => ['Empresa' => $m->empresa, 'RUC' => $m->ruc]]). Lo vacío no se muestra. --}}
<p style="margin: 0 0 16px;">
    @foreach (array_filter($datos, fn ($v) => filled($v)) as $nombre => $valor)
    <strong>{{ $nombre }}:</strong> {!! nl2br(e($valor)) !!}@unless ($loop->last)<br>@endunless

    @endforeach
</p>
