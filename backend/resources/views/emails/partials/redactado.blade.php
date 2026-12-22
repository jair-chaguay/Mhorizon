{{--
  Texto escrito por el especialista en la intranet (sin formato): separa los párrafos y convierte en lista
  las líneas que empiezan con guion.
--}}
@php
$bloques = [];
$anterior = null;
foreach (preg_split('/\R/u', trim($texto)) as $linea) {
    $linea = trim($linea);
    $tipo = $linea === '' ? null : (preg_match('/^[-•]\s+/u', $linea) ? 'lista' : 'parrafo');
    if ($tipo && $tipo === $anterior) {
        $bloques[array_key_last($bloques)]['lineas'][] = $linea;
    } elseif ($tipo) {
        $bloques[] = ['tipo' => $tipo, 'lineas' => [$linea]];
    }
    $anterior = $tipo;
}
@endphp
@foreach ($bloques as $bloque)
    @if ($bloque['tipo'] === 'lista')
        @include('emails.partials.lista', ['items' => preg_replace('/^[-•]\s+/u', '', $bloque['lineas'])])
    @else
        <p style="margin: 0 0 16px;">{!! preg_replace('/N\.º CTC-\d+/u', '<span style="white-space: nowrap;">$0</span>', nl2br(e(implode("\n", $bloque['lineas'])))) !!}</p>
    @endif
@endforeach
