{{-- Texto destacado (la pregunta del cliente, un comentario). Uso: ['titulo' => 'Su pregunta', 'texto' => $pregunta] --}}
<table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="margin: 0 0 22px;">
    <tr>
        <td bgcolor="#f4f6f8" style="background-color: #f4f6f8; padding: 16px 20px; font-family: Arial, sans-serif; font-size: 14px; line-height: 22px; color: #27303c;">
            <strong style="color: #171e27;">{{ $titulo }}</strong><br>{!! nl2br(e(trim($texto))) !!}
        </td>
    </tr>
</table>
