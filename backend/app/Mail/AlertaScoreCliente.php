<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;
use App\Models\Cliente;

class AlertaScoreCliente extends Mailable
{
    use Queueable, SerializesModels;

    public $cliente;
    public $scoreTotal;
    public $detalleRespuestas;
    public $comentario;

    /**
     * Create a new message instance.
     */
    public function __construct(Cliente $cliente, $scoreTotal, $detalleRespuesta, $comentario = null)
    {
        $this->cliente = $cliente;
        $this->scoreTotal = $scoreTotal;
        $this->detalleRespuestas = $detalleRespuesta;
        $this->comentario = $comentario;
    }

    /**
     * Get the message envelope.
     */
    public function build()
    {
        return $this->from(config('mail.from.address'), 'MHORIZON')
                    -> subject('Nueva calificación del servicio: ' . $this->cliente->razon_social_nombres)
                    -> view('emails.score_alerta');
    }

    
}
