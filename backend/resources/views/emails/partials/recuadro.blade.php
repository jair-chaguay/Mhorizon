{{-- Texto citado (la pregunta del cliente, un comentario). Uso: ['titulo' => 'Su pregunta', 'texto' => $pregunta] --}}
<p style="margin: 0 0 4px;"><strong>{{ $titulo }}</strong></p>
<table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin: 0 0 18px;">
    <tr>
        <td style="border-left: 2px solid #c3c9d1; padding: 2px 0 2px 14px; font-family: Arial, sans-serif; font-size: 15px; line-height: 23px; color: #4b5563;">{!! nl2br(e(trim($texto))) !!}</td>
    </tr>
</table>
