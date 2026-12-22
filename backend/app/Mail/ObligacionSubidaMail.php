<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use App\Models\ObligacionTributaria;

class ObligacionSubidaMail extends Mailable
{
    use Queueable;

    public $obligacion;
    public $nombre;
    public $paraCliente;

    public function __construct(ObligacionTributaria $obligacion, ?string $nombre = null, bool $paraCliente = false)
    {
        $this->obligacion = $obligacion;
        $this->nombre = $nombre;
        $this->paraCliente = $paraCliente;
    }

    public function build()
    {
        return $this->from(config('mail.from.address'), 'MHORIZON')
                    ->subject('Obligación tributaria presentada: ' . $this->obligacion->cliente->razon_social_nombres)
                    ->view('emails.obligacion_subida');
    }
}