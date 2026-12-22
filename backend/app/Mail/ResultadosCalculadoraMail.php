<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class ResultadosCalculadoraMail extends Mailable
{
    public $registro;
    public $resultados;

    public function __construct($registro, $resultados)
    {
        $this->registro = $registro;
        $this->resultados = $resultados;
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            from: new Address(config('mail.from.address'), 'MHORIZON'),
            replyTo: [new Address('consultores@mhorizon.com.ec', 'MHORIZON')],
            subject: 'Resultado de su cálculo tributario',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.resultados.calculadora',
            with: [
                'registro' => $this->registro,
                'resultados' => $this->resultados
            ],
        );
    }
}