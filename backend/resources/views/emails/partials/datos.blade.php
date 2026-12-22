{{-- Tabla de datos. Uso: @include('emails.partials.datos', ['datos' => ['Empresa' => $m->empresa, 'RUC' => $m->ruc]]). Lo vacío no se muestra. --}}
<table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="margin: 0 0 22px; border-top: 1px solid #dfe3e8;">
    @foreach (array_filter($datos, fn ($v) => filled($v)) as $nombre => $valor)
    <tr>
        <td class="dato dato-nombre" width="190" valign="top" style="width: 190px; padding: 10px 14px 10px 0; border-bottom: 1px solid #dfe3e8; font-family: Arial, sans-serif; font-size: 14px; line-height: 20px; color: #5b6573;">{{ $nombre }}</td>
        <td class="dato dato-valor" valign="top" style="padding: 10px 0; border-bottom: 1px solid #dfe3e8; font-family: Arial, sans-serif; font-size: 14px; line-height: 20px; font-weight: bold; color: #171e27;">{!! nl2br(e($valor)) !!}</td>
    </tr>
    @endforeach
</table>
