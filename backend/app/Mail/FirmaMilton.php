<?php

namespace App\Mail;

use Illuminate\Mail\Mailables\Address;

// Correos que salen a nombre de Milton Montecé: respuesta a la consulta, falta información y respuesta a una aclaración.
// Se envían con App\Services\CorreoMilton.
trait FirmaMilton
{
    // true: sale desde la cuenta principal porque el servidor no aceptó la de Milton
    public bool $desdeCuentaPrincipal = false;

    protected function remitente(): Address
    {
        return new Address(
            $this->desdeCuentaPrincipal ? config('mail.from.address') : config('mail.milton.address'),
            config('mail.milton.name'),
        );
    }
}
